/**
 * Documento livre: quando nenhum modelo serve, o assistente monta uma folha do zero com blocos de alto nível
 * (timbre, título, parágrafos, formulário, tabela, assinatura, foto, separador, rodapé com código, ilustração).
 * Os blocos são empilhados de cima para baixo, com a altura de cada um vinda da diagramação real do texto
 * (`medir` é a medida do canvas no navegador; sem ela, uma aproximação). Se o conteúdo passa do fim da página,
 * ela cresce até um limite e, passando dele, a letra diminui. Puro e determinístico.
 */
import { layoutText } from '../handout-text-layout.js';
import { HANDOUT_LIMITS, createHandout, imageLayer, shapeLayer, textLayer } from '../handouts.js';
import { acharElemento } from './elementos.js';
import { papeisDaCasa } from './aplicar.js';
import { medidaAproximada } from './texto-na-pagina.js';

export const MAXIMO_DE_BLOCOS = 40;
export const TIPOS_DE_BLOCO = ['timbre', 'titulo', 'paragrafos', 'formulario', 'tabela', 'assinatura', 'foto', 'separador', 'rodape-codigo', 'ilustracao'];
export const SEPARADORES = ['linha', 'dupla', 'pontilhada', 'ornamento', 'espaco'];
export const ALINHAMENTOS = ['esquerda', 'centro', 'direita'];

/** Formatos: largura × altura em px (a mesma base de 1240 px da A4 dos modelos). */
export const FORMATOS = Object.freeze({
  A4: { largura: 1240, altura: 1754, papel: 'oficio-creme' },
  carta: { largura: 1275, altura: 1650, papel: 'oficio-creme' },
  bilhete: { largura: 900, altura: 700, papel: 'carta-pautada' },
  cartao: { largura: 1050, altura: 600, papel: 'cartolina' },
  recibo: { largura: 720, altura: 1200, papel: 'papel-maquina' },
  quadrado: { largura: 1200, altura: 1200, papel: 'oficio-creme' },
  tira: { largura: 1500, altura: 520, papel: 'oficio-creme' },
});

/** Fontes da casa por apelido: família, ids (regular e negrito), tinta e corpo relativo. */
export const FONTES = Object.freeze({
  maquina: { family: 'Courier Prime', library: 'casa-font-courierprime-regular', bold: 'casa-font-courierprime-bold', ink: 'typewriter', wear: 0.12, escala: 1 },
  'maquina-antiga': { family: 'Special Elite', library: 'casa-font-specialelite-regular', ink: 'typewriter', wear: 0.18, escala: 0.95 },
  mono: { family: 'Cutive Mono', library: 'casa-font-cutivemono-regular', ink: 'typewriter', wear: 0.12, escala: 1 },
  manuscrita: { family: 'Kalam', library: 'casa-font-kalam-regular', bold: 'casa-font-kalam-bold', ink: 'handwriting', wear: 0.2, escala: 1.05 },
  caligrafia: { family: 'Pinyon Script', library: 'casa-font-pinyonscript-regular', ink: 'handwriting', wear: 0.15, escala: 1.3 },
  'impressa-antiga': { family: 'IM Fell English', library: 'casa-font-im-fell-english-roman', ink: 'typewriter', wear: 0.1, escala: 1.08 },
  jornal: { family: 'Old Standard TT', library: 'casa-font-oldstandardtt-regular', bold: 'casa-font-oldstandardtt-bold', ink: 'typewriter', wear: 0.1, escala: 1 },
  serifada: { family: 'Libre Baskerville', library: 'casa-font-librebaskerville-regular', ink: 'clean', wear: 0, escala: 0.92 },
  gotica: { family: 'UnifrakturMaguntia', library: 'casa-font-unifrakturmaguntia', ink: 'typewriter', wear: 0.1, escala: 1.1 },
  estencil: { family: 'Stardos Stencil', library: 'casa-font-stardosstencil-regular', bold: 'casa-font-stardosstencil-bold', ink: 'stamp', wear: 0.2, escala: 1 },
  cartaz: { family: 'Oswald', library: 'casa-font-oswald-regular', ink: 'typewriter', wear: 0.08, escala: 1 },
  tela: { family: 'VT323', library: 'casa-font-vt323-regular', ink: 'clean', wear: 0, escala: 1.2 },
  moderna: { family: 'Inter', library: 'casa-font-inter-regular', ink: 'clean', wear: 0, escala: 0.95 },
  'codigo-de-barras': { family: 'Libre Barcode 39 Text', library: 'casa-font-librebarcode39text-regular', ink: 'clean', wear: 0, escala: 2.4 },
});

const TAMANHOS = { pequeno: 0.8, medio: 1, grande: 1.35 };
const LARGURAS = { pequeno: 0.28, medio: 0.42, grande: 0.62, total: 1 };
const ESCALA_MINIMA = 0.55;
const CRESCIMENTO_MAXIMO = 1.6;
const LIMITE_DA_PAGINA = HANDOUT_LIMITS.size[1];

const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const lista = itens => itens.map(i => `"${i}"`).join(', ');
const alinha = a => ({ esquerda: 'left', centro: 'center', direita: 'right' })[a] ?? 'left';

function fonteDe(nome, padrao) {
  const chave = norm(nome ?? padrao);
  const f = FONTES[chave] ?? Object.entries(FONTES).find(([k, v]) => norm(v.family) === chave)?.[1];
  if (!f) throw new Error(`Fonte "${nome}" não existe. Use: ${Object.keys(FONTES).join(', ')}.`);
  return f;
}

/** Pede um valor de lista com mensagem de erro que mostra as opções. */
function escolher(valor, opcoes, rotulo, padrao) {
  if (valor === undefined || valor === null) return padrao;
  const achado = opcoes.find(o => norm(o) === norm(valor));
  if (!achado) throw new Error(`${rotulo} "${valor}" não existe. Use: ${opcoes.join(', ')}.`);
  return achado;
}

function exigirTexto(valor, rotulo, { vazio = false } = {}) {
  if (typeof valor !== 'string' || (!vazio && !valor.trim())) throw new Error(`${rotulo} deve ser um texto${vazio ? '' : ' não vazio'}.`);
  if (valor.length > HANDOUT_LIMITS.text) throw new Error(`${rotulo} passa de ${HANDOUT_LIMITS.text} caracteres: divida em dois blocos.`);
  return valor;
}

/** Contexto de uma passada de diagramação: a página, a escala de letra, a medida e as camadas acumuladas. */
function criarPassada({ pagina, escala, medir, tinta, fontePadrao, catalogo }) {
  const u = Math.min(1.1, Math.max(0.8, pagina.width / 1240)) * escala;
  const margem = Math.round(pagina.width * 0.08);
  const largura = pagina.width - margem * 2;
  const camadas = [];
  const campos = [];
  const avisos = [];
  const usados = new Set();
  let y = Math.round(Math.max(margem * 0.9, pagina.height * 0.05));
  let reservado = 0;

  const rotulo = base => {
    let r = base;
    for (let n = 2; usados.has(norm(r)); n++) r = `${base} ${n}`;
    usados.add(norm(r));
    return r;
  };

  const contar = (texto, { fonte, tamanho, largura: w, lh = 1.28 }) => layoutText(texto, {
    measure: (t, px) => medir(fonte, px, t), width: w, height: 99999, size: tamanho, lineHeight: lh, letterSpacing: 0,
    align: 'left', valign: 'top', box: 'area', fit: 'overflow', minSize: tamanho,
  }).lines.length;
  const altura = (texto, o) => Math.ceil(contar(texto, o) * o.tamanho * (o.lh ?? 1.28) + o.tamanho * 0.25);

  /** Uma camada de texto na posição dada; devolve a altura que ocupa. `campo` marca o rótulo do campo. */
  const texto = (nome, conteudo, { x = margem, yy = y, w = largura, fonte: apelido, tamanho = 26, cor = tinta, alinhamento = 'esquerda', negrito = false, lh = 1.28, campo, opacidade }) => {
    const f = fonteDe(apelido, fontePadrao);
    const px = Math.max(10, Math.round(tamanho * f.escala * u));
    const usaNegrito = negrito && f.bold;
    const fontRef = { family: f.family, library: usaNegrito ? f.bold : f.library, weight: usaNegrito ? 700 : 400, italic: false };
    const h = altura(conteudo, { fonte: fontRef, tamanho: px, largura: w, lh });
    const camada = textLayer({
      name: nome, x: Math.round(x), y: Math.round(yy), width: Math.round(w), height: h, ...(opacidade != null ? { opacity: opacidade } : {}),
      text: {
        content: conteudo, font: fontRef, size: px, color: cor, align: alinha(alinhamento), valign: 'top', lineHeight: lh, letterSpacing: 0,
        box: 'area', fit: 'overflow', ink: { style: f.ink, wear: f.wear, seed: 11 + camadas.length * 7 },
      },
    });
    camadas.push(camada);
    if (campo && campos.length < HANDOUT_LIMITS.fields) campos.push({ layerId: camada.id, label: rotulo(campo) });
    return h;
  };

  const linha = (xx, yy, w, { cor = tinta, peso = 2, traco = [], nome = 'Linha' } = {}) => {
    camadas.push(shapeLayer({ name: nome, x: Math.round(xx), y: Math.round(yy), width: Math.round(w), height: 1, shape: { type: 'line', fill: null, stroke: cor, strokeWidth: Math.max(1, Math.round(peso * u)), dash: traco } }));
  };

  const imagem = (nome, id, { x, yy, w, h, encaixe = 'cover', campo }) => {
    const camada = imageLayer({ name: nome, x: Math.round(x), y: Math.round(yy), width: Math.round(w), height: Math.round(h), image: { src: { library: id }, fit: encaixe } });
    camadas.push(camada);
    if (campo && campos.length < HANDOUT_LIMITS.fields) campos.push({ layerId: camada.id, label: rotulo(campo) });
  };

  const peca = (pedido, rot) => {
    try { return acharElemento(catalogo ?? [], pedido); } catch (e) {
      if (!catalogo) return { id: String(pedido), width: 4, height: 5 };
      throw new Error(`${rot}: ${e.message}`);
    }
  };

  return {
    u, margem, largura, fontePadrao, camadas, campos, avisos, rotulo, altura, contar, texto, linha, imagem, peca,
    get y() { return y; }, set y(v) { y = v; },
    get reservado() { return reservado; }, set reservado(v) { reservado = v; },
  };
}

const desvio = (u, v) => Math.round(v * u);

const BLOCOS = {
  timbre(p, b) {
    const nome = exigirTexto(b.texto ?? b.instituicao, 'timbre.texto');
    const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', b.emblema ? 'esquerda' : 'centro');
    const emblema = b.emblema ? p.peca(b.emblema, 'timbre.emblema') : null;
    const lado = emblema ? desvio(p.u, 118) : 0;
    const x = p.margem + (emblema ? lado + 22 : 0);
    const w = p.largura - (emblema ? lado + 22 : 0);
    const y0 = p.y;
    let h = p.texto('Timbre', nome, { x, w, fonte: b.fonte, tamanho: 32, negrito: true, alinhamento, campo: 'Timbre', cor: b.cor });
    if (b.subtitulo) h += 6 + p.texto('Subtítulo do timbre', exigirTexto(b.subtitulo, 'timbre.subtitulo'), { x, yy: y0 + h + 6, w, fonte: b.fonte, tamanho: 20, alinhamento, campo: 'Subtítulo do timbre', cor: b.cor });
    if (emblema) {
      const prop = emblema.width > 0 && emblema.height > 0 ? emblema.width / emblema.height : 1;
      const eh = prop >= 1 ? lado / prop : lado;
      const ew = prop >= 1 ? lado : lado * prop;
      p.imagem('Emblema', emblema.id, { x: p.margem, yy: y0, w: ew, h: eh, encaixe: 'contain' });
      h = Math.max(h, eh);
    }
    p.linha(p.margem, y0 + h + 14, p.largura, { peso: 3, nome: 'Linha do timbre' });
    p.y = y0 + h + 14 + desvio(p.u, 30);
  },

  titulo(p, b) {
    const tam = TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'grande')];
    const h = p.texto('Título', exigirTexto(b.texto, 'titulo.texto'), { fonte: b.fonte, tamanho: 38 * tam, negrito: true, alinhamento: escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'centro'), campo: 'Título', cor: b.cor, lh: 1.2 });
    p.y += h + desvio(p.u, 22);
  },

  paragrafos(p, b) {
    const itens = Array.isArray(b.textos) ? b.textos : [b.texto ?? b.textos];
    const partes = itens.map((t, i) => exigirTexto(t, `paragrafos.textos[${i}]`));
    exigirTexto(partes.join('\n\n'), 'paragrafos (soma dos textos)');
    const tam = TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')];
    const h = p.texto('Texto', partes.join('\n\n'), { fonte: b.fonte, tamanho: 26 * tam, alinhamento: escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'esquerda'), campo: b.campo ?? 'Texto', cor: b.cor, lh: b.entrelinha ?? 1.32 });
    p.y += h + desvio(p.u, 20);
  },

  formulario(p, b) {
    const pares = Array.isArray(b.pares)
      ? b.pares.map((x, i) => ({ rotulo: exigirTexto(x?.rotulo, `formulario.pares[${i}].rotulo`), valor: String(x?.valor ?? '') }))
      : Object.entries(b.pares ?? {}).map(([rotulo, valor]) => ({ rotulo, valor: String(valor ?? '') }));
    if (!pares.length) throw new Error('formulario.pares deve ter ao menos um par { rotulo, valor }.');
    const colunas = b.colunas === 2 ? 2 : 1;
    const folga = desvio(p.u, 36);
    const w = (p.largura - folga * (colunas - 1)) / colunas;
    const fonte = b.fonte;
    for (let i = 0; i < pares.length; i += colunas) {
      const linhaDePares = pares.slice(i, i + colunas);
      const y0 = p.y;
      const alturas = linhaDePares.map((par, c) => {
        const x = p.margem + c * (w + folga);
        const hr = p.texto(`${par.rotulo} (rótulo)`, par.rotulo.toUpperCase(), { x, w, fonte, tamanho: 17, cor: b.corDoRotulo ?? '#5d574c', negrito: true });
        const hv = p.texto(par.rotulo, par.valor || ' ', { x, yy: y0 + hr + 2, w, fonte, tamanho: 25, campo: par.rotulo, cor: b.cor });
        return hr + 2 + hv;
      });
      const h = Math.max(...alturas);
      linhaDePares.forEach((_, c) => p.linha(p.margem + c * (w + folga), y0 + h + 4, w, { cor: '#7a7466', peso: 1.4, nome: 'Linha do campo' }));
      p.y = y0 + h + desvio(p.u, 22);
    }
    p.y += desvio(p.u, 6);
  },

  tabela(p, b) {
    const colunas = Array.isArray(b.colunas) ? b.colunas : [];
    if (!colunas.length || colunas.length > 8) throw new Error('tabela.colunas deve ter de 1 a 8 colunas { titulo, largura?, alinhar? }.');
    const titulos = colunas.map((c, i) => exigirTexto(typeof c === 'string' ? c : c?.titulo, `tabela.colunas[${i}].titulo`));
    const linhas = Array.isArray(b.linhas) ? b.linhas : [];
    if (!linhas.length) throw new Error('tabela.linhas deve ter ao menos uma linha (lista de células ou objeto por título).');
    const celula = (linha, i) => String(Array.isArray(linha) ? (linha[i] ?? '') : (linha?.[titulos[i]] ?? linha?.[norm(titulos[i])] ?? ''));
    const pesos = colunas.map(c => (typeof c === 'object' && Number.isFinite(c.largura) && c.largura > 0 ? c.largura : 1));
    const soma = pesos.reduce((a, n) => a + n, 0);
    const larguras = pesos.map(n => (n / soma) * p.largura);
    const alinhar = colunas.map(c => escolher(typeof c === 'object' ? c.alinhar : undefined, ALINHAMENTOS, 'Alinhamento', 'esquerda'));
    const tam = 23 * TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')] * p.u;
    const f = fonteDe(b.fonte, p.fontePadrao);
    const fonteRef = { family: f.family, library: f.library };
    const px = Math.max(10, Math.round(tam * f.escala));
    const lh = 1.4;
    const nLinhas = linhas.map(l => Math.max(1, ...titulos.map((_, i) => p.contar(celula(l, i) || ' ', { fonte: fonteRef, tamanho: px, largura: larguras[i] - 12, lh }))));
    const cabeca = Math.round(px * 1.7);
    const y0 = p.y;
    p.camadas.push(shapeLayer({ name: 'Cabeçalho da tabela', x: p.margem - 8, y: y0 - 6, width: p.largura + 16, height: cabeca + 8, opacity: 0.6, blend: 'multiply', shape: { type: 'rect', fill: b.faixa ?? '#d8d2c0', stroke: null, strokeWidth: 0, radius: 0, dash: [] } }));
    let x = p.margem;
    titulos.forEach((titulo, i) => {
      p.texto(`${titulo} (coluna)`, titulo.toUpperCase(), { x, yy: y0, w: larguras[i] - 12, fonte: b.fonte, tamanho: 18, negrito: true, alinhamento: alinhar[i], cor: b.cor });
      const conteudo = linhas.map((l, r) => {
        const partes = celula(l, i).split('\n');
        return [...partes, ...Array(Math.max(0, nLinhas[r] - partes.length)).fill('')].join('\n');
      }).join('\n');
      p.texto(titulo, conteudo, { x, yy: y0 + cabeca + 10, w: larguras[i] - 12, fonte: b.fonte, tamanho: 23 * TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')], alinhamento: alinhar[i], campo: titulo, lh, cor: b.cor });
      x += larguras[i];
    });
    const linhaH = px * lh;
    let yy = y0 + cabeca + 10;
    p.linha(p.margem - 8, yy, p.largura + 16, { cor: '#7a7466', peso: 1.6, nome: 'Linha do topo da tabela' });
    nLinhas.forEach((n, r) => { yy += n * linhaH; p.linha(p.margem - 8, yy + 3, p.largura + 16, { cor: '#9a927e', peso: 1.2, nome: `Linha ${r + 1} da tabela` }); });
    if (b.total) p.texto('Total da tabela', exigirTexto(b.total, 'tabela.total'), { x: p.margem, yy: yy + 14, fonte: b.fonte, tamanho: 25, negrito: true, alinhamento: 'direita', cor: b.cor, campo: 'Total' });
    p.y = yy + 14 + (b.total ? Math.round(px * 1.6) : 0) + desvio(p.u, 26);
  },

  assinatura(p, b) {
    const nome = exigirTexto(b.nome, 'assinatura.nome');
    const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'direita');
    const w = Math.round(p.largura * 0.46);
    const x = alinhamento === 'esquerda' ? p.margem : alinhamento === 'centro' ? p.margem + (p.largura - w) / 2 : p.margem + p.largura - w;
    const y0 = p.y + desvio(p.u, 20);
    const h = p.texto('Assinatura', b.assinado ?? nome, { x, yy: y0, w, fonte: b.fonte ?? 'caligrafia', tamanho: 42, cor: b.cor ?? '#1c2a5a', alinhamento: 'centro', campo: 'Assinatura', lh: 1.1 });
    p.linha(x, y0 + h + 4, w, { cor: b.cor ?? '#33323a', peso: 1.6, nome: 'Linha da assinatura' });
    const legenda = [nome, b.cargo, b.data].filter(Boolean).join('\n');
    const hl = p.texto('Nome do signatário', legenda, { x, yy: y0 + h + 10, w, fonte: b.fonteDoNome ?? b.fonte, tamanho: 20, alinhamento: 'centro', cor: '#4a463d' });
    p.y = y0 + h + 10 + hl + desvio(p.u, 24);
  },

  foto(p, b) { return figura(p, b, { nome: 'Foto', encaixe: 'cover', larguraPadrao: 'medio' }); },
  ilustracao(p, b) { return figura(p, b, { nome: 'Ilustração', encaixe: 'contain', larguraPadrao: 'grande' }); },

  separador(p, b) {
    const estilo = escolher(b.estilo, SEPARADORES, 'Estilo de separador', 'linha');
    if (estilo === 'espaco') { p.y += desvio(p.u, 40); return; }
    if (estilo === 'ornamento') {
      const h = p.texto('Ornamento', b.texto ?? '✦  ✦  ✦', { fonte: b.fonte ?? 'impressa-antiga', tamanho: 28, alinhamento: 'centro', cor: b.cor });
      p.y += h + desvio(p.u, 16);
      return;
    }
    if (estilo === 'dupla') { p.linha(p.margem, p.y, p.largura, { peso: 2.4, nome: 'Separador' }); p.linha(p.margem, p.y + desvio(p.u, 7), p.largura, { peso: 1.2, nome: 'Separador (fio)' }); p.y += desvio(p.u, 30); return; }
    p.linha(p.margem, p.y, p.largura, { peso: 2, traco: estilo === 'pontilhada' ? [3, 7] : [], cor: b.cor ?? '#4a463d', nome: 'Separador' });
    p.y += desvio(p.u, 26);
  },

  'rodape-codigo'(p, b) {
    // Fora do fluxo: ancorado no fim da página; o fluxo reserva o espaço antes.
    const partes = [];
    if (b.codigo) partes.push({ conteudo: exigirTexto(b.codigo, 'rodape-codigo.codigo'), fonte: 'codigo-de-barras', tamanho: 22, nome: 'Código de barras' });
    if (b.texto) partes.push({ conteudo: exigirTexto(b.texto, 'rodape-codigo.texto'), fonte: b.fonte, tamanho: 16, nome: 'Rodapé' });
    if (!partes.length) throw new Error('rodape-codigo precisa de "texto" e/ou "codigo".');
    p.rodape = partes;
  },
};

function figura(p, b, { nome, encaixe, larguraPadrao }) {
  if (!b.imagem) throw new Error(`${nome.toLowerCase()}.imagem é obrigatória: use o id de uma imagem de atelie_elementos_listar (ex.: categoria "Fotografias").`);
  const item = p.peca(b.imagem, `${nome.toLowerCase()}.imagem`);
  const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'centro');
  const fracao = LARGURAS[escolher(b.largura ?? b.tamanho, Object.keys(LARGURAS), 'Largura', larguraPadrao)];
  const prop = item.width > 0 && item.height > 0 ? item.width / item.height : 4 / 5;
  let w = p.largura * fracao;
  let h = w / prop;
  const teto = p.paginaAltura * 0.42;
  if (h > teto) { h = teto; w = h * prop; }
  const x = alinhamento === 'esquerda' ? p.margem : alinhamento === 'centro' ? p.margem + (p.largura - w) / 2 : p.margem + p.largura - w;
  const y0 = p.y;
  p.imagem(nome, item.id, { x, yy: y0, w, h, encaixe, campo: b.legenda ?? nome });
  let total = h;
  if (b.legenda) total += 8 + p.texto('Legenda', exigirTexto(b.legenda, `${nome.toLowerCase()}.legenda`), { x: p.margem, yy: y0 + h + 8, fonte: b.fonteDaLegenda ?? 'manuscrita', tamanho: 22, alinhamento: 'centro', cor: b.cor ?? '#33323a' });
  p.y = y0 + total + desvio(p.u, 24);
}

/** Uma passada de diagramação com a escala de letra dada: devolve as camadas, o fim do fluxo e o espaço reservado. */
function passada(spec, pagina, escala, medir, catalogo) {
  const p = criarPassada({ pagina, escala, medir, tinta: spec.tinta ?? '#1d1b24', fontePadrao: spec.fonte ?? 'maquina', catalogo });
  p.paginaAltura = pagina.height;
  for (const [i, b] of spec.blocos.entries()) {
    if (typeof b !== 'object' || b === null || Array.isArray(b)) throw new Error(`blocos[${i}] deve ser um objeto com "tipo".`);
    const tipo = escolher(b.tipo, TIPOS_DE_BLOCO, `Tipo de bloco (blocos[${i}])`);
    try { BLOCOS[tipo](p, b); } catch (e) { throw new Error(`blocos[${i}] (${tipo}): ${e.message}`); }
  }
  let reservado = 0;
  if (p.rodape) {
    let yy = pagina.height - p.margem * 0.7;
    for (const parte of [...p.rodape].reverse()) {
      const h = p.altura(parte.conteudo, { fonte: { family: fonteDe(parte.fonte, spec.fonte ?? 'maquina').family, library: fonteDe(parte.fonte, spec.fonte ?? 'maquina').library }, tamanho: Math.round(parte.tamanho * fonteDe(parte.fonte, 'maquina').escala * p.u), largura: p.largura });
      yy -= h + 4;
      p.texto(parte.nome, parte.conteudo, { yy, fonte: parte.fonte, tamanho: parte.tamanho, alinhamento: 'centro', cor: parte.fonte === 'codigo-de-barras' ? '#1a1a1a' : '#555555' });
    }
    reservado = pagina.height - yy;
  }
  return { p, fim: p.y, reservado };
}

/**
 * `compor(spec, { catalogo, medir, semente })` → `{ handout, resumo }`.
 * spec: `{ nome, formato, papel, idade, fonte, tinta, categoria, tags, blocos: [...] }`.
 * Lança com mensagem útil se um bloco for inválido ou o conteúdo não couber nem com a letra reduzida.
 */
export function compor(spec = {}, { catalogo = null, medir = medidaAproximada } = {}) {
  if (typeof spec !== 'object' || spec === null) throw new Error('O pedido deve ser um objeto.');
  const nome = exigirTexto(spec.nome, 'nome');
  if (!Array.isArray(spec.blocos) || !spec.blocos.length) throw new Error(`"blocos" deve ser uma lista com ao menos um bloco. Tipos: ${TIPOS_DE_BLOCO.join(', ')}.`);
  if (spec.blocos.length > MAXIMO_DE_BLOCOS) throw new Error(`No máximo ${MAXIMO_DE_BLOCOS} blocos por documento.`);
  const formato = escolher(spec.formato, Object.keys(FORMATOS), 'Formato', 'A4');
  const base = FORMATOS[formato];
  fonteDe(spec.fonte, 'maquina');

  // Papel da casa (e idade), validados contra o catálogo quando há um.
  const papelSlug = norm(spec.papel ?? base.papel);
  const idade = escolher(spec.idade, ['novo', 'usado', 'antigo'], 'Idade', 'usado');
  const papelId = `casa-papel-${papelSlug}-${idade}`;
  if (catalogo) {
    const papeis = papeisDaCasa(catalogo);
    if (!papeis.some(x => x.id === papelId)) throw new Error(`Não há o papel "${spec.papel ?? base.papel}" na idade "${idade}". Papéis: ${[...new Set(papeis.map(x => x.papel))].join(', ')}.`);
  }

  const margem = Math.round(base.largura * 0.08);
  const alturaMaxima = Math.min(LIMITE_DA_PAGINA, Math.round(base.altura * CRESCIMENTO_MAXIMO));
  const cabe = r => r.fim <= (r.p.paginaAltura - margem * 0.9 - r.reservado);
  let pagina = { width: base.largura, height: base.altura };
  let escala = 1;
  let r = passada(spec, pagina, escala, medir, catalogo);
  let cresceu = false;
  if (!cabe(r)) {
    // 1) a folha cresce, até o limite;
    const preciso = Math.ceil(r.fim + r.reservado + margem * 0.9);
    if (preciso <= alturaMaxima) {
      pagina = { ...pagina, height: preciso };
      cresceu = true;
      r = passada(spec, pagina, escala, medir, catalogo);
    } else {
      // 2) passando do limite, a letra diminui.
      pagina = { ...pagina, height: alturaMaxima };
      cresceu = alturaMaxima > base.altura;
      for (escala = 0.94; escala >= ESCALA_MINIMA - 1e-9; escala *= 0.94) {
        r = passada(spec, pagina, escala, medir, catalogo);
        if (cabe(r)) break;
      }
      if (!cabe(r)) throw new Error('O conteúdo não cabe nem com a letra reduzida a ' + Math.round(ESCALA_MINIMA * 100) + '%. Corte texto ou divida em dois documentos.');
    }
    if (!cabe(r)) {
      // a diagramação final (com a folha maior) pode ter mudado um pouco: dá a folga que faltar.
      pagina = { ...pagina, height: Math.min(alturaMaxima, Math.ceil(r.fim + r.reservado + margem * 0.9)) };
      r = passada(spec, pagina, escala, medir, catalogo);
      if (!cabe(r)) throw new Error('O conteúdo não coube na folha. Corte texto ou divida em dois documentos.');
    }
  }

  const doc = createHandout({ name: nome.trim().slice(0, HANDOUT_LIMITS.name), preset: 'a4' });
  doc.page = { ...doc.page, width: pagina.width, height: pagina.height };
  if (typeof spec.categoria === 'string') doc.category = spec.categoria.slice(0, HANDOUT_LIMITS.category);
  if (Array.isArray(spec.tags)) doc.tags = spec.tags.map(String).map(t => t.trim().slice(0, HANDOUT_LIMITS.tag)).filter(Boolean).slice(0, HANDOUT_LIMITS.tags);
  doc.layers = [
    imageLayer({ name: 'Papel', x: 0, y: 0, width: pagina.width, height: pagina.height, image: { src: { library: papelId }, fit: 'stretch' } }),
    ...r.p.camadas,
  ];
  doc.fields = r.p.campos;
  doc.source = { kind: 'blank' };

  return {
    handout: doc,
    resumo: {
      formato, pagina: { largura: pagina.width, altura: pagina.height }, papel: papelId,
      ...(cresceu ? { folhaCresceu: true } : {}), ...(escala < 1 ? { letra: `${Math.round(escala * 100)}%` } : {}),
      camadas: doc.layers.length, campos: r.p.campos.map(c => c.label),
      ...(r.p.avisos.length ? { avisos: r.p.avisos } : {}),
    },
  };
}
