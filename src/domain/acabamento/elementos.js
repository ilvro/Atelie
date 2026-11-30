/**
 * Elementos pela ponte: o assistente pede peças em alto nível (elemento da biblioteca, carimbo de texto,
 * foto presa, mancha) e `acrescentarCamadas` as monta como camadas do handout, sem coordenadas em pixels.
 * Puro e determinístico pela `semente`.
 */
import { imageLayer, isPaperLayer, newLayerId, shapeLayer, textLayer } from '../handouts.js';
import { normalizeStroke } from '../brush.js';
import { mulberry32 } from '../noise.js';
import { defaultsFor } from '../../editor/library-defaults.js';
import { caixaDe, fracaoDoTamanho, posicionar } from './posicionar.js';
import { caixaDoTrecho, linhasDaPagina, medidaAproximada } from './texto-na-pagina.js';

export const MAXIMO_DE_ELEMENTOS = 40;
export const TIPOS_DE_PEDIDO = ['elemento', 'carimbo', 'foto', 'mancha'];
export const FORMAS_DE_CARIMBO = ['retangulo', 'oval', 'circulo', 'data'];
export const FIXACOES = ['fita', 'clipe', 'cantoneiras', 'alfinete', 'nenhuma'];
export const MOLDURAS = ['polaroide', 'serrilhada', 'nenhuma'];
export const MANCHAS = { cafe: 'casa-manchas-cafe-', sangue: 'casa-sangue-', agua: 'casa-agua-umidade-', digital: 'casa-digitais-', queimado: 'casa-queimado-' };

export const CORES = Object.freeze({
  vermelho: '#a3202a', azul: '#1f2f6b', preto: '#1a1a1a', roxo: '#4b2a6b', verde: '#2b580c', marrom: '#5b3a1e',
});

/** Peças que ficam por baixo do texto (sujam o papel, não o que está escrito por cima). */
const CATEGORIAS_DE_BAIXO = /^(manchas|agua|água|sujeira|queimado|digitais|sangue|impressoes digitais|impressões digitais)$/i;
const ROTACAO_LIVRE = /^(manchas|sangue|agua|água|sujeira|queimado)$/i;
const INCLINADAS = /carimbo|selo|lacre|postal|etiqueta/i;

/** Janela da foto dentro de cada moldura (frações da moldura), medida nos SVG da casa. */
const MOLDURA = {
  polaroide: { id: 'casa-moldura-polaroide', proporcao: 500 / 600, janela: { x: 42 / 500, y: 42 / 600, w: 410 / 500, h: 410 / 600 } },
  serrilhada: { id: 'casa-moldura-foto-antiga-serrilhada', proporcao: 600 / 460, janela: { x: 52 / 600, y: 52 / 460, w: 496 / 600, h: 356 / 460 } },
};

const FIXACAO = {
  fita: 'casa-fita-crepe-curta',
  clipe: 'casa-prendedor-clipe-prata-1',
  cantoneiras: 'casa-etiqueta-cantoneira-preta',
  alfinete: 'casa-investigacao-alfinete-vermelho',
};

const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const origemDe = i => (typeof i.source === 'string' && i.source) || 'casa';
const lista = itens => itens.map(i => `"${i}"`).join(', ');
const arred = (v, casas = 1) => Math.round(v * 10 ** casas) / 10 ** casas;
const giro = g => arred(((g % 360) + 360) % 360);
const ehElemento = i => i && i.id && i.kind !== 'template' && i.kind !== 'font' && i.kind !== 'layer' && i.kind !== 'set';
const proporcaoDe = i => (i?.width > 0 && i?.height > 0 ? i.width / i.height : 1);

/** Elementos do catálogo para o assistente: filtra, pagina e resume. */
export function listarElementos(catalogo = [], { busca, categoria, origem, pagina } = {}) {
  const palavras = norm(busca).split(/\s+/).filter(Boolean);
  const o = origem ? norm(origem) : null;
  const achados = catalogo.filter(ehElemento).filter(i => {
    const de = origemDe(i);
    if (o && (o === 'expansao' ? de === 'casa' : norm(de) !== o)) return false;
    if (categoria && norm(i.category) !== norm(categoria)) return false;
    if (!palavras.length) return true;
    const palheiro = norm([i.id, i.name, i.category, i.subcategory, (i.tags || []).join(' ')].filter(Boolean).join(' '));
    return palavras.every(p => palheiro.includes(p));
  });
  const categorias = {};
  for (const i of achados) categorias[i.category ?? ''] = (categorias[i.category ?? ''] ?? 0) + 1;
  const paginas = Math.max(1, Math.ceil(achados.length / MAXIMO_DE_ELEMENTOS));
  const p = Math.min(Math.max(1, Math.floor(Number(pagina)) || 1), paginas);
  return {
    total: achados.length, pagina: p, paginas, categorias,
    elementos: achados.slice((p - 1) * MAXIMO_DE_ELEMENTOS, p * MAXIMO_DE_ELEMENTOS).map(i => ({
      id: i.id, nome: i.name, categoria: i.category ?? '', tags: i.tags ?? [], origem: origemDe(i), proporcao: arred(proporcaoDe(i), 2),
    })),
  };
}

/** Acha o elemento pelo id ou pelo nome; sem achar, lança um erro com até 6 sugestões. */
export function acharElemento(catalogo = [], pedido) {
  const elementos = catalogo.filter(ehElemento);
  const alvo = String(pedido ?? '').trim();
  const achado = elementos.find(i => i.id === alvo) ?? elementos.find(i => norm(i.id) === norm(alvo)) ?? elementos.find(i => norm(i.name) === norm(alvo));
  if (achado) return achado;
  const palavras = norm(alvo).split(/[\s\-_·]+/).filter(p => p.length > 2 && p !== 'casa');
  const pontos = elementos
    .map(i => {
      const palheiro = norm([i.id, i.name, i.category, (i.tags || []).join(' ')].join(' '));
      return { i, n: palavras.filter(p => palheiro.includes(p)).length };
    })
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const sugestoes = pontos.slice(0, 6).map(x => x.i.id);
  throw new Error(`Não há o elemento "${alvo}". ${sugestoes.length ? `Parecidos: ${lista(sugestoes)}.` : ''} Use atelie_elementos_listar.`.replace(/\s+/g, ' ').trim());
}

/** Cor por nome ("vermelho") ou hex. */
export function corDe(cor, padrao) {
  if (cor === undefined || cor === null || cor === '') return padrao;
  if (/^#[0-9a-f]{6}$/i.test(cor)) return cor.toLowerCase();
  const c = CORES[norm(cor)];
  if (!c) throw new Error(`Cor "${cor}" não existe. Use ${lista(Object.keys(CORES))} ou #rrggbb.`);
  return c;
}

/** Caixas dos campos do documento, para `onde: 'sobre:<rótulo>'`. */
export function caixasDosCampos(handout) {
  return (handout.fields || []).map(f => {
    const l = (handout.layers || []).find(x => x.id === f.layerId);
    return l ? { rotulo: f.label, layerId: l.id, kind: l.kind, x: l.x, y: l.y, width: l.width, height: l.height, rotation: l.rotation || 0 } : null;
  }).filter(Boolean);
}

/** Gira o ponto (x, y) em torno de (cx, cy) por `graus`. */
function girarPonto(x, y, cx, cy, graus) {
  const r = (graus * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)];
}

/** Camada de imagem da biblioteca centrada em (cx, cy). */
function peca(id, nome, cx, cy, w, h, rotation, extra = {}) {
  return imageLayer({
    name: nome, x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)),
    rotation: giro(rotation), ...extra, image: { src: { library: id }, fit: 'contain', ...(extra.image || {}) },
  });
}

/** Contorno à mão: retângulo (dois traços, o de dentro mais fino) ou elipse, em coordenadas da página. */
function contornoDeCarimbo(forma, caixa, rand, espessura) {
  const { x, y, width: w, height: h } = caixa;
  const tremor = () => (rand() * 2 - 1) * Math.min(w, h) * 0.012;
  const pts = [];
  const ret = (inset, pressao) => {
    const cantos = [[x + inset, y + inset], [x + w - inset, y + inset], [x + w - inset, y + h - inset], [x + inset, y + h - inset], [x + inset, y + inset]];
    for (let c = 0; c < 4; c++) {
      const [ax, ay] = cantos[c];
      const [bx, by] = cantos[c + 1];
      for (let k = 0; k < 8; k++) pts.push([ax + ((bx - ax) * k) / 8 + tremor(), ay + ((by - ay) * k) / 8 + tremor(), pressao + rand() * 0.15]);
    }
    pts.push([cantos[4][0] + tremor() + espessura * 0.6, cantos[4][1] + tremor(), pressao]);
  };
  const eli = (inset, pressao) => {
    const rx = w / 2 - inset;
    const ry = h / 2 - inset;
    const inicio = rand() * Math.PI * 2;
    for (let k = 0; k <= 48; k++) {
      const a = inicio + (k / 44) * Math.PI * 2; // passa um pouco do começo, como o carimbo de borracha gasto
      pts.push([x + w / 2 + Math.cos(a) * rx + tremor(), y + h / 2 + Math.sin(a) * ry + tremor(), pressao + rand() * 0.15]);
    }
  };
  const dentro = espessura * 2.2;
  if (forma === 'oval' || forma === 'circulo') { eli(espessura, 0.75); pts.push(null); eli(dentro, 0.3); } else if (forma === 'data') { ret(espessura, 0.55); } else { ret(espessura, 0.75); pts.push(null); ret(dentro, 0.3); }
  return pts;
}

function carimboDeTexto(doc, pedido, rand, lugar) {
  const texto = String(pedido.texto ?? '').trim();
  if (!texto) throw new Error('Carimbo: "texto" é obrigatório (ex.: "ARQUIVADO\\n12 MAR 1958").');
  const forma = pedido.forma ?? 'retangulo';
  if (!FORMAS_DE_CARIMBO.includes(forma)) throw new Error(`Forma de carimbo "${forma}" não existe. Use ${lista(FORMAS_DE_CARIMBO)}.`);
  const vermelho = /negad|urgent|cancelad|confidencial|secret|proibid|recusad|indeferid/i.test(norm(texto));
  const cor = corDe(pedido.cor, vermelho ? CORES.vermelho : CORES.azul);
  const linhas = texto.split('\n');
  const maior = Math.max(...linhas.map(l => l.length), 1);
  const page = doc.page;
  const menor = Math.min(page.width, page.height);
  const lado = menor * fracaoDoTamanho(pedido.tamanho ?? 'medio');

  // Proporção pela forma e pelo texto: o retângulo cresce em altura com as linhas.
  const proporcao = forma === 'circulo' ? 1 : forma === 'oval' ? 1.7 : Math.max(1.6, Math.min(6, (maior * 0.62) / (linhas.length * 1.25 + 0.9)));
  const caixa = posicionar(page, pedido.onde ?? 'canto-sup-dir', lado / menor, proporcao, rand, lugar);
  const espessura = Math.max(3, Math.round(Math.min(caixa.width, caixa.height) * (forma === 'data' ? 0.03 : 0.045)));
  const rotacao = pedido.rotacao ?? (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 5);
  const opacidade = pedido.opacidade ?? 0.85;

  const traco = normalizeStroke(contornoDeCarimbo(forma, caixa, rand, espessura), espessura);
  const borda = shapeLayer({
    name: 'Carimbo (borda)', ...traco.box, rotation: giro(rotacao), opacity: opacidade, blend: 'multiply',
    shape: { type: 'path', points: traco.points, fill: null, stroke: cor, strokeWidth: espessura, radius: 0, dash: [], brush: { kind: 'drybrush', grain: 0.45, seed: 1 + Math.floor(rand() * 99998) } },
  });
  // Recuo do texto: no retângulo, fica dentro do traço de dentro; no círculo e na oval, dentro da elipse inscrita.
  const fx = forma === 'circulo' ? 0.7 : forma === 'oval' ? 0.76 : 0.84;
  const fy = forma === 'circulo' || forma === 'oval' ? 0.6 : 0.66;
  const tw = caixa.width * fx;
  const th = caixa.height * fy;
  // Largura média da letra em caixa alta (≈ 0,72 do corpo) e o espaçamento: a linha mais longa nunca quebra.
  const espaco = forma === 'data' ? 0 : 2;
  const tamanhoDaLetra = Math.max(8, Math.min(th / (linhas.length * 1.2), (tw - espaco * maior) / (maior * 0.72)));
  const letras = textLayer({
    name: `Carimbo: ${linhas[0].slice(0, 30)}`,
    x: Math.round(caixa.x + (caixa.width - tw) / 2), y: Math.round(caixa.y + (caixa.height - th) / 2), width: Math.round(tw), height: Math.round(th),
    rotation: giro(rotacao), opacity: opacidade, blend: 'multiply',
    text: {
      content: texto,
      font: forma === 'data' ? { family: 'Courier Prime', library: 'casa-font-courierprime-bold', weight: 700, italic: false } : { family: 'Stardos Stencil', library: 'casa-font-stardosstencil-bold', weight: 700, italic: false },
      size: Math.round(tamanhoDaLetra), color: cor, align: 'center', valign: 'middle', lineHeight: 1.05, letterSpacing: espaco,
      box: 'area', fit: 'shrink', ink: { style: 'stamp', wear: 0.45, seed: 1 + Math.floor(rand() * 99998) },
    },
  });
  // A borda e o texto giram em torno do mesmo centro: o centro do traço é o da caixa.
  return { camadas: [borda, letras], resumo: `carimbo "${linhas.join(' / ')}" (${forma}) em ${pedido.onde ?? 'canto-sup-dir'}` };
}

/** Peças que prendem a foto, em volta da caixa `c` (girada por `rot`). */
function fixacoes(presa, c, rot, rand, catalogo) {
  if (!presa || presa === 'nenhuma') return [];
  if (!FIXACOES.includes(presa)) throw new Error(`Fixação "${presa}" não existe. Use ${lista(FIXACOES)}.`);
  const id = FIXACAO[presa];
  const item = catalogo.find(i => i.id === id);
  const prop = proporcaoDe(item);
  const cx = c.x + c.width / 2;
  const cy = c.y + c.height / 2;
  const em = (fx, fy) => girarPonto(c.x + c.width * fx, c.y + c.height * fy, cx, cy, rot);
  const menor = Math.min(c.width, c.height);
  const nome = `Foto presa (${presa})`;
  if (presa === 'fita') {
    const { w, h } = caixaDe(Math.max(c.width * 0.42, 60), prop);
    return [[0, -38], [1, 38]].map(([fx, ang]) => {
      const [px, py] = em(fx, 0);
      return peca(id, nome, px, py, w, h, rot + ang + (rand() * 2 - 1) * 6, { opacity: 0.92 });
    });
  }
  if (presa === 'clipe') {
    const { w, h } = caixaDe(Math.max(c.height * 0.38, 80), prop);
    const [px, py] = em(0.22 + rand() * 0.12, 0.06);
    return [peca(id, nome, px, py, w, h, rot + (rand() * 2 - 1) * 4)];
  }
  if (presa === 'alfinete') {
    const { w, h } = caixaDe(Math.max(menor * 0.32, 60), prop);
    const [px, py] = em(0.5 + (rand() * 2 - 1) * 0.08, 0.04);
    // A ponta (embaixo da imagem) crava perto da borda de cima.
    return [peca(id, nome, px, py - h * 0.4, w, h, (rand() * 2 - 1) * 10)];
  }
  // Cantoneiras: a peça da casa é o canto superior esquerdo; as outras giram 90°, 180° e 270°.
  const lado = Math.max(menor * 0.2, 36);
  return [[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]].map(([fx, fy, ang]) => {
    // O canto da peça encosta no canto da foto, um pouco para fora.
    const dentro = lado * 0.4;
    const [px, py] = girarPonto(fx ? c.x + c.width - dentro : c.x + dentro, fy ? c.y + c.height - dentro : c.y + dentro, cx, cy, rot);
    return peca(id, nome, px, py, lado, lado, rot + ang);
  });
}

function fotoPresa(doc, pedido, rand, catalogo, lugar) {
  const camadas = [];
  const presa = pedido.presa ?? 'nenhuma';
  if (!FIXACOES.includes(presa)) throw new Error(`Fixação "${presa}" não existe. Use ${lista(FIXACOES)}.`);
  const moldura = pedido.moldura ?? 'nenhuma';
  if (!MOLDURAS.includes(moldura)) throw new Error(`Moldura "${moldura}" não existe. Use ${lista(MOLDURAS)}.`);
  const imagem = pedido.imagem ? acharElemento(catalogo, pedido.imagem) : null;
  const alteracoes = [];

  if (pedido.campo !== undefined) {
    // Foto no campo de imagem do próprio documento: troca a imagem e prende por cima.
    const deImagem = lugar.campos.filter(c => c.kind === 'image');
    const campo = deImagem.find(c => c.rotulo === pedido.campo || c.layerId === pedido.campo) ?? deImagem.find(c => norm(c.rotulo) === norm(pedido.campo));
    if (!campo) throw new Error(`O documento não tem o campo de imagem "${pedido.campo}". Campos de imagem: ${deImagem.length ? lista(deImagem.map(c => c.rotulo)) : '(nenhum)'}.`);
    if (imagem) alteracoes.push({ layerId: campo.layerId, library: imagem.id });
    camadas.push(...fixacoes(presa, campo, campo.rotation, rand, catalogo));
    return { camadas, alteracoes, resumo: `foto no campo "${campo.rotulo}"${presa !== 'nenhuma' ? ` presa com ${presa}` : ''}` };
  }

  if (!imagem) throw new Error('Foto: passe "imagem" (id de uma foto da biblioteca, ex.: de atelie_elementos_listar { categoria: "Fotografias" }) ou "campo".');
  const m = MOLDURA[moldura];
  const proporcao = m ? m.proporcao : proporcaoDe(imagem);
  const caixa = posicionar(doc.page, pedido.onde ?? 'canto-sup-dir', pedido.tamanho ?? 'medio', proporcao, rand, lugar);
  const rot = pedido.rotacao ?? (rand() * 2 - 1) * 5;
  if (m) {
    camadas.push(peca(m.id, `Moldura (${moldura})`, caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, caixa.width, caixa.height, rot));
    // A foto cobre a janela da moldura; o centro da janela gira com a moldura.
    const jw = caixa.width * m.janela.w;
    const jh = caixa.height * m.janela.h;
    const [jx, jy] = girarPonto(caixa.x + caixa.width * (m.janela.x + m.janela.w / 2), caixa.y + caixa.height * (m.janela.y + m.janela.h / 2), caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, rot);
    camadas.push(peca(imagem.id, imagem.name || 'Foto', jx, jy, jw, jh, rot, { image: { fit: 'cover' } }));
  } else {
    camadas.push(peca(imagem.id, imagem.name || 'Foto', caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, caixa.width, caixa.height, rot, { image: { fit: 'cover' } }));
  }
  camadas.push(...fixacoes(presa, caixa, rot, rand, catalogo));
  return { camadas, alteracoes, resumo: `foto ${imagem.id}${m ? ` em moldura ${moldura}` : ''}${presa !== 'nenhuma' ? ` presa com ${presa}` : ''} em ${pedido.onde ?? 'canto-sup-dir'}` };
}

function elementoDaBiblioteca(doc, pedido, rand, catalogo, lugar) {
  if (!pedido.elemento) throw new Error('Elemento: passe "elemento" (id de atelie_elementos_listar).');
  const item = acharElemento(catalogo, pedido.elemento);
  const cat = item.category ?? '';
  const d = defaultsFor(item);
  const opacidade = pedido.opacidade ?? d.opacity ?? 1;
  if (!(opacidade >= 0.05 && opacidade <= 1)) throw new Error('"opacidade" deve estar entre 0,05 e 1.');
  const cor = pedido.cor !== undefined ? corDe(pedido.cor) : null;
  const tint = cor ? { color: cor, amount: 1 } : d.tint ? { color: d.tint.color, amount: d.tint.amount ?? 1 } : null;

  let caixa;
  let rotacao;
  if (d.cover) {
    caixa = { x: 0, y: 0, width: doc.page.width, height: doc.page.height };
    rotacao = 0;
  } else {
    const onde = pedido.onde ?? 'centro';
    caixa = posicionar(doc.page, onde, pedido.tamanho ?? 'medio', proporcaoDe(item), rand, lugar);
    const canto = /^canto-/.test(onde) ? onde : null;
    if (pedido.rotacao !== undefined) rotacao = pedido.rotacao;
    else if (ROTACAO_LIVRE.test(cat)) rotacao = rand() * 360;
    else if (/fita/i.test(cat) && canto && !/diagonal/.test(item.id)) rotacao = (canto === 'canto-sup-esq' || canto === 'canto-inf-dir' ? -1 : 1) * (32 + rand() * 10);
    else if (INCLINADAS.test(cat)) rotacao = (rand() * 2 - 1) * 4;
    else rotacao = (rand() * 2 - 1) * 2;
  }
  const camada = imageLayer({
    name: item.name || 'Elemento', ...caixa, rotation: giro(rotacao), opacity: opacidade, blend: d.blend || 'normal',
    image: { src: { library: item.id }, fit: d.cover ? 'cover' : 'contain', tint },
  });
  const papel = cat === 'Papéis' || d.position === 'bottom' || (d.cover && d.blend === 'normal');
  if (papel) camada.role = 'paper';
  const pilha = papel ? 'papel' : CATEGORIAS_DE_BAIXO.test(cat) ? 'baixo' : 'cima';
  return { camadas: [camada], lugar: pilha, resumo: `${item.id} em ${d.cover ? 'página inteira' : pedido.onde ?? 'centro'}` };
}

function mancha(doc, pedido, rand, catalogo, lugar) {
  const de = norm(pedido.de ?? 'cafe');
  const prefixo = MANCHAS[de];
  if (!prefixo) throw new Error(`Mancha de "${pedido.de}" não existe. Use ${lista(Object.keys(MANCHAS))}.`);
  const opcoes = catalogo.filter(i => i.id?.startsWith(prefixo));
  if (!opcoes.length) throw new Error(`A biblioteca não tem manchas de ${de}.`);
  const item = opcoes[Math.floor(rand() * opcoes.length)];
  const caixa = posicionar(doc.page, pedido.onde ?? 'canto-inf-dir', pedido.tamanho ?? (de === 'digital' ? 'pequeno' : 'medio'), proporcaoDe(item), rand, { ...lugar, obstaculos: [] });
  const rotacao = pedido.rotacao ?? (de === 'digital' ? (rand() * 2 - 1) * 25 : rand() * 360);
  const camada = imageLayer({
    name: item.name || `Mancha (${de})`, ...caixa, rotation: giro(rotacao), opacity: pedido.opacidade ?? 0.85 + rand() * 0.1, blend: 'multiply',
    image: { src: { library: item.id }, fit: 'contain', ...(pedido.cor ? { tint: { color: corDe(pedido.cor), amount: 1 } } : {}) },
  });
  return { camadas: [camada], lugar: 'baixo', resumo: `mancha de ${de} (${item.id}) em ${pedido.onde ?? 'canto-inf-dir'}` };
}

const SUJEIRA = /mancha|sangue|sujeira|digita|agua|água|umidade|queimad|poeira|fuligem|amassad|dobra|stain|dirt|blood|dust/i;

/** Peças que o documento já tem (carimbos, fotos, emblemas): as novas também não as cobrem. Manchas, papéis e o acabamento não contam. */
export function pecasDoDocumento(doc) {
  const area = doc.page.width * doc.page.height;
  return (doc.layers || [])
    .filter(l => l.kind === 'image' && l.visible !== false && l.light !== 'uv' && !isPaperLayer(l) && l.meta?.acabamento !== true)
    .filter(l => l.width * l.height < area * 0.2 && !SUJEIRA.test(`${l.image?.src?.library ?? ''} ${l.name ?? ''}`))
    .map(l => ({ x: l.x, y: l.y, width: l.width, height: l.height }));
}

/** Índice logo acima do último papel e abaixo do primeiro texto que venha depois dele. */
function indiceDeBaixo(layers) {
  let papel = -1;
  layers.forEach((l, i) => { if (isPaperLayer(l)) papel = i; });
  const texto = layers.findIndex((l, i) => i > papel && l.kind === 'text');
  return texto >= 0 ? texto : papel + 1;
}

/** Índice do topo, abaixo da pilha de acabamento e do corte (que ficam sempre por último). */
export function indiceDeCima(layers) {
  let i = layers.length;
  while (i > 0 && (layers[i - 1].meta?.acabamento === true || (layers[i - 1].kind === 'effect' && layers[i - 1].effect?.type === 'cut'))) i--;
  return i;
}

function indiceDePapel(layers) {
  let papel = -1;
  layers.forEach((l, i) => { if (isPaperLayer(l)) papel = i; });
  return papel + 1;
}

/**
 * `acrescentarCamadas(handout, pedidos, { catalogo, semente })` → `{ handout, acrescentadas, ids }`.
 * Cada pedido: `{ tipo: 'elemento' | 'carimbo' | 'foto' | 'mancha', … }` (veja a ferramenta `atelie_camadas_acrescentar`).
 * Carimbos, fitas, fotos e o resto vão para cima do texto; manchas, para baixo. Um erro em qualquer pedido cancela todos.
 */
export function acrescentarCamadas(handout, pedidos, { catalogo = [], semente = 1, medir = medidaAproximada } = {}) {
  if (!Array.isArray(pedidos) || !pedidos.length) throw new Error('"camadas" deve ser uma lista com ao menos um pedido.');
  const rand = mulberry32(semente);
  const doc = structuredClone(handout);
  const campos = caixasDosCampos(doc);
  // O texto da página (linhas diagramadas) e as peças já postas nesta chamada: o que as peças novas evitam cobrir.
  const textoNaPagina = [...linhasDaPagina(doc, medir), ...pecasDoDocumento(doc)];
  const postas = [];
  const acrescentadas = [];
  const ids = [];
  pedidos.forEach((pedido, n) => {
    if (!pedido || typeof pedido !== 'object') throw new Error(`Pedido ${n + 1}: deve ser um objeto.`);
    let r;
    try {
      const onde = String(pedido.onde ?? '');
      const perto = onde.startsWith('perto:') ? caixaDoTrecho(doc, onde.slice(6).trim(), { medir }) : null;
      const espaco = { campos, perto, obstaculos: pedido.sobreTexto === true ? postas : [...textoNaPagina, ...postas] };
      if (pedido.tipo === 'elemento') r = elementoDaBiblioteca(doc, pedido, rand, catalogo, espaco);
      else if (pedido.tipo === 'carimbo') r = carimboDeTexto(doc, pedido, rand, espaco);
      else if (pedido.tipo === 'foto') r = fotoPresa(doc, pedido, rand, catalogo, espaco);
      else if (pedido.tipo === 'mancha') r = mancha(doc, pedido, rand, catalogo, espaco);
      else throw new Error(`"tipo" deve ser ${lista(TIPOS_DE_PEDIDO)}.`);
    } catch (erro) {
      throw new Error(`Pedido ${n + 1} (${pedido.tipo ?? 'sem tipo'}): ${erro.message}`);
    }
    for (const a of r.alteracoes ?? []) {
      const l = doc.layers.find(x => x.id === a.layerId);
      l.image = { ...l.image, src: { library: a.library } };
    }
    const lugar = r.lugar ?? 'cima';
    const indice = lugar === 'papel' ? indiceDePapel(doc.layers) : lugar === 'baixo' ? indiceDeBaixo(doc.layers) : indiceDeCima(doc.layers);
    const novas = r.camadas.map(l => ({ ...l, id: newLayerId() }));
    doc.layers.splice(indice, 0, ...novas);
    ids.push(...novas.map(l => l.id));
    if (lugar !== 'baixo') for (const l of novas) if (l.width < doc.page.width * 0.9) postas.push({ x: l.x, y: l.y, width: l.width, height: l.height });
    acrescentadas.push(r.resumo);
  });
  return { handout: doc, acrescentadas, ids };
}
