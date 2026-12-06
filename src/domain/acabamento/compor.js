/**
 * Documento livre: quando nenhum modelo serve, o assistente monta uma folha do zero com blocos de alto nível
 * (timbre, título, título circulado, parágrafos, formulário, tabela, assinatura, grade de assinaturas,
 * lado-a-lado, foto, separador, rodapé com código, ilustração), página dupla de diário/livro (`pagina-dupla`
 * com `esquerda`/`direita`), ou colagem livre (`itens` + `setas` em coordenadas 0..1).
 * Os blocos são empilhados de cima para baixo, com a altura de cada um vinda da diagramação real do texto
 * (`medir` é a medida do canvas no navegador; sem ela, uma aproximação). Se o conteúdo passa do fim da página,
 * ela cresce até um limite e, passando dele, a letra diminui. Puro e determinístico.
 */
import { layoutText } from '../handout-text-layout.js';
import { HANDOUT_LIMITS, createHandout, imageLayer, shapeLayer, textLayer } from '../handouts.js';
import { normalizeStroke } from '../brush.js';
import { mulberry32 } from '../noise.js';
import { makeMark } from '../text-marks.js';
import { MAOS, tracoDeSeta } from './anotacoes.js';
import { CORES, FIXACOES, FORMAS_DE_CARIMBO, MOLDURAS, acharElemento, corDe } from './elementos.js';
import { papeisDaCasa } from './aplicar.js';
import { medidaAproximada } from './texto-na-pagina.js';
import { parseTextoRico } from './texto-rico.js';

export const MAXIMO_DE_BLOCOS = 40;
export const TIPOS_DE_BLOCO = [
  'timbre', 'titulo', 'titulo-circulado', 'paragrafos', 'formulario', 'tabela',
  'assinatura', 'assinaturas', 'lado-a-lado', 'foto', 'ilustracao', 'separador', 'rodape-codigo',
];
export const TIPOS_DE_ITEM = ['texto', 'foto', 'ilustracao', 'elemento', 'carimbo', 'nota'];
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
  'pagina-dupla': { largura: 2200, altura: 1560, papel: 'caderno' },
});

/** Apelidos amigáveis de molduras de página inteira da coleção da casa. */
export const MOLDURAS_DE_PAGINA = Object.freeze({
  vitoriana: 'casa-moldura-vitoriana-1',
  'vitoriana-1': 'casa-moldura-vitoriana-1',
  'vitoriana-2': 'casa-moldura-vitoriana-2',
  'vitoriana-3': 'casa-moldura-vitoriana-3',
  medieval: 'casa-moldura-medieval-1',
  'medieval-1': 'casa-moldura-medieval-1',
  'medieval-2': 'casa-moldura-medieval-2',
  diploma: 'casa-moldura-diploma-1',
  'diploma-1': 'casa-moldura-diploma-1',
  'diploma-2': 'casa-moldura-diploma-2',
  'art-deco': 'casa-moldura-art-deco-1',
  'art-deco-1': 'casa-moldura-art-deco-1',
  'art-deco-2': 'casa-moldura-art-deco-2',
  'fio-duplo': 'casa-moldura-fio-duplo-retangular',
  'cantos-cortados': 'casa-moldura-fio-duplo-cantos-cortados',
});

/** Fontes da casa por apelido: família, ids (regular e negrito), tinta e corpo relativo. */
export const FONTES = Object.freeze({
  maquina: { family: 'Courier Prime', library: 'casa-font-courierprime-regular', bold: 'casa-font-courierprime-bold', ink: 'typewriter', wear: 0.14, escala: 1 },
  'maquina-antiga': { family: 'Special Elite', library: 'casa-font-specialelite-regular', ink: 'typewriter', wear: 0.25, escala: 0.95 },
  mono: { family: 'Cutive Mono', library: 'casa-font-cutivemono-regular', ink: 'typewriter', wear: 0.14, escala: 1 },
  manuscrita: { family: 'Kalam', library: 'casa-font-kalam-regular', bold: 'casa-font-kalam-bold', ink: 'handwriting', wear: 0.28, escala: 1.05 },
  marcador: { family: 'Permanent Marker', library: 'casa-font-permanentmarker-regular', ink: 'handwriting', wear: 0.26, escala: 0.95 },
  caligrafia: { family: 'Pinyon Script', library: 'casa-font-pinyonscript-regular', ink: 'handwriting', wear: 0.22, escala: 1.3 },
  'impressa-antiga': { family: 'IM Fell English', library: 'casa-font-im-fell-english-roman', ink: 'typewriter', wear: 0.17, escala: 1.08 },
  jornal: { family: 'Old Standard TT', library: 'casa-font-oldstandardtt-regular', bold: 'casa-font-oldstandardtt-bold', ink: 'typewriter', wear: 0.12, escala: 1 },
  serifada: { family: 'Libre Baskerville', library: 'casa-font-librebaskerville-regular', ink: 'clean', wear: 0, escala: 0.92 },
  gotica: { family: 'UnifrakturMaguntia', library: 'casa-font-unifrakturmaguntia', ink: 'typewriter', wear: 0.12, escala: 1.1 },
  estencil: { family: 'Stardos Stencil', library: 'casa-font-stardosstencil-regular', bold: 'casa-font-stardosstencil-bold', ink: 'stamp', wear: 0.22, escala: 1 },
  cartaz: { family: 'Oswald', library: 'casa-font-oswald-regular', ink: 'typewriter', wear: 0.1, escala: 1 },
  tela: { family: 'VT323', library: 'casa-font-vt323-regular', ink: 'clean', wear: 0, escala: 1.2 },
  moderna: { family: 'Inter', library: 'casa-font-inter-regular', ink: 'clean', wear: 0, escala: 0.95 },
  'codigo-de-barras': { family: 'Libre Barcode 39 Text', library: 'casa-font-librebarcode39text-regular', ink: 'clean', wear: 0, escala: 2.4 },
});

const TAMANHOS = { pequeno: 0.8, medio: 1, grande: 1.35 };
const LARGURAS = { pequeno: 0.28, medio: 0.42, grande: 0.62, total: 1 };
const ESCALA_MINIMA = 0.55;
const CRESCIMENTO_MAXIMO = 1.6;
const LIMITE_DA_PAGINA = HANDOUT_LIMITS.size[1];

const MOLDURA_FOTO = {
  polaroide: { id: 'casa-moldura-polaroide', proporcao: 500 / 600, janela: { x: 42 / 500, y: 42 / 600, w: 410 / 500, h: 410 / 600 } },
  serrilhada: { id: 'casa-moldura-foto-antiga-serrilhada', proporcao: 600 / 460, janela: { x: 52 / 600, y: 52 / 460, w: 496 / 600, h: 356 / 460 } },
};

const FIXACAO_ID = {
  fita: 'casa-fita-crepe-curta',
  clipe: 'casa-prendedor-clipe-prata-1',
  cantoneiras: 'casa-etiqueta-cantoneira-preta',
  alfinete: 'casa-investigacao-alfinete-vermelho',
};

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const alinha = a => ({ esquerda: 'left', centro: 'center', direita: 'right' })[a] ?? 'left';
const arred = (v, casas = 1) => Math.round(v * 10 ** casas) / 10 ** casas;
const giro = g => arred(((g % 360) + 360) % 360);
const nomeSeguro = s => String(s ?? 'Camada').slice(0, 80);

/** Luminância relativa (0..1) de uma cor `#rrggbb` (para decidir tinta fundida em multiply vs tinta clara). */
function luminanciaHex(cor) {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(cor ?? ''));
  if (!m) return 0;
  const r = parseInt(m[1], 16) / 255;
  const g = parseInt(m[2], 16) / 255;
  const b = parseInt(m[3], 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Tinta fundida ao papel: cores escuras usam `multiply` + opacidade 0.93 por padrão. */
function estiloDeTinta(cor, { opacidade, blend } = {}) {
  const escura = luminanciaHex(cor) <= 0.65;
  return {
    blend: blend ?? (escura ? 'multiply' : 'normal'),
    opacity: opacidade != null ? opacidade : (escura ? 0.93 : 1),
  };
}

function fonteDe(nome, padrao) {
  const chave = norm(nome ?? padrao);
  const f = FONTES[chave] ?? Object.entries(FONTES).find(([, v]) => norm(v.family) === chave)?.[1];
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

function resolverMoldura(pedido, catalogo) {
  if (pedido === undefined || pedido === null || pedido === '' || pedido === 'nenhuma') return null;
  if (typeof pedido !== 'string') throw new Error('moldura deve ser um apelido ou id de moldura.');
  const chave = norm(pedido);
  if (MOLDURAS_DE_PAGINA[chave]) return MOLDURAS_DE_PAGINA[chave];
  if (pedido.startsWith('casa-moldura-')) {
    if (catalogo && !catalogo.some(i => i.id === pedido)) {
      throw new Error(`Moldura "${pedido}" não existe no catálogo. Apelidos: ${Object.keys(MOLDURAS_DE_PAGINA).join(', ')}.`);
    }
    return pedido;
  }
  if (catalogo) {
    const achada = catalogo.find(i => i.id === pedido || norm(i.id) === chave);
    if (achada) return achada.id;
  }
  throw new Error(`Moldura "${pedido}" não existe. Use: ${Object.keys(MOLDURAS_DE_PAGINA).join(', ')} ou id casa-moldura-*.`);
}

function camadasDeMarcaDagua(pedido, pagina, { catalogo, fontePadrao, u }) {
  if (pedido === undefined || pedido === null || pedido === '') return [];
  let spec;
  if (typeof pedido === 'string') {
    const s = pedido.trim();
    if (!s) return [];
    const ehElemento = s.startsWith('casa-') || Boolean(catalogo?.some(i => i.id === s || norm(i.id) === norm(s)));
    spec = ehElemento ? { elemento: s } : { texto: s };
  } else if (typeof pedido === 'object' && !Array.isArray(pedido)) {
    spec = pedido;
  } else {
    throw new Error('marcaDagua deve ser texto, id de elemento ou objeto { elemento?, texto?, opacidade?, rotacao?, tamanho? }.');
  }

  const opacidade = spec.opacidade ?? 0.12;
  if (typeof opacidade !== 'number' || !Number.isFinite(opacidade) || opacidade < 0.02 || opacidade > 0.6) {
    throw new Error('marcaDagua.opacidade deve estar entre 0.02 e 0.6.');
  }
  const fatorTam = spec.tamanho ?? 1;
  if (typeof fatorTam !== 'number' || !Number.isFinite(fatorTam) || fatorTam <= 0 || fatorTam > 2.5) {
    throw new Error('marcaDagua.tamanho deve ser um número entre 0.1 e 2.5.');
  }
  const menor = Math.min(pagina.width, pagina.height);

  if (spec.elemento) {
    let item;
    try {
      item = catalogo ? acharElemento(catalogo, spec.elemento) : { id: String(spec.elemento), width: 1, height: 1 };
    } catch (e) {
      throw new Error(`marcaDagua.elemento: ${e.message}`);
    }
    const prop = item.width > 0 && item.height > 0 ? item.width / item.height : 1;
    const base = menor * 0.54 * fatorTam;
    const w = prop >= 1 ? base : base * prop;
    const h = prop >= 1 ? base / prop : base;
    const rot = spec.rotacao ?? 0;
    return [imageLayer({
      name: "Marca-d'água",
      x: Math.round((pagina.width - w) / 2),
      y: Math.round((pagina.height - h) / 2),
      width: Math.max(16, Math.round(w)),
      height: Math.max(16, Math.round(h)),
      rotation: giro(rot),
      opacity: opacidade,
      blend: 'multiply',
      image: { src: { library: item.id }, fit: 'contain' },
    })];
  }

  if (spec.texto) {
    const conteudo = exigirTexto(spec.texto, 'marcaDagua.texto');
    const f = fonteDe(spec.fonte ?? 'estencil', fontePadrao);
    const rot = spec.rotacao ?? -32;
    const w = Math.round(pagina.width * 0.82);
    const h = Math.round(pagina.height * 0.34);
    const px = Math.max(24, Math.min(260, Math.round(menor * 0.095 * fatorTam * f.escala * Math.max(0.7, u))));
    const fontRef = { family: f.family, library: f.bold ?? f.library, weight: f.bold ? 700 : 400, italic: false };
    return [textLayer({
      name: "Marca-d'água",
      x: Math.round((pagina.width - w) / 2),
      y: Math.round((pagina.height - h) / 2),
      width: w,
      height: h,
      rotation: giro(rot),
      opacity: opacidade,
      blend: 'multiply',
      text: {
        content: conteudo,
        font: fontRef,
        size: px,
        color: spec.cor ?? '#2b2824',
        align: 'center',
        valign: 'middle',
        lineHeight: 1.1,
        letterSpacing: 4,
        box: 'area',
        fit: 'shrink',
        ink: { style: f.ink, wear: Math.min(0.45, f.wear + 0.15), seed: 73 },
      },
    })];
  }

  throw new Error('marcaDagua precisa de "elemento" ou "texto".');
}

/** Sombra e vinco central de lombada para formato `pagina-dupla` (e capa opcional). */
function camadasDeLombada(pagina, { capa = false } = {}) {
  const cx = Math.round(pagina.width / 2);
  const camadas = [];
  if (capa) {
    const b = Math.max(14, Math.round(pagina.width * 0.01));
    const corCapa = '#2b2119';
    camadas.push(
      shapeLayer({ name: 'Capa (topo)', x: 0, y: 0, width: pagina.width, height: b, opacity: 0.92, shape: { type: 'rect', fill: corCapa, stroke: null, strokeWidth: 0, radius: 0, dash: [] } }),
      shapeLayer({ name: 'Capa (base)', x: 0, y: pagina.height - b, width: pagina.width, height: b, opacity: 0.92, shape: { type: 'rect', fill: corCapa, stroke: null, strokeWidth: 0, radius: 0, dash: [] } }),
      shapeLayer({ name: 'Capa (esq)', x: 0, y: b, width: b, height: pagina.height - b * 2, opacity: 0.92, shape: { type: 'rect', fill: corCapa, stroke: null, strokeWidth: 0, radius: 0, dash: [] } }),
      shapeLayer({ name: 'Capa (dir)', x: pagina.width - b, y: b, width: b, height: pagina.height - b * 2, opacity: 0.92, shape: { type: 'rect', fill: corCapa, stroke: null, strokeWidth: 0, radius: 0, dash: [] } }),
    );
  }
  const faixas = [
    { nome: 'Lombada (penumbra)', largura: Math.round(pagina.width * 0.055), cor: '#8b7e6a', opacidade: 0.13 },
    { nome: 'Lombada (sombra)', largura: Math.round(pagina.width * 0.024), cor: '#5c5040', opacidade: 0.18 },
    { nome: 'Lombada (dobra)', largura: Math.round(pagina.width * 0.008), cor: '#2e261e', opacidade: 0.24 },
    { nome: 'Lombada (vinco)', largura: 2, cor: '#1f1812', opacidade: 0.36 },
  ];
  for (const f of faixas) {
    const w = Math.max(2, f.largura);
    camadas.push(shapeLayer({
      name: f.nome,
      x: Math.round(cx - w / 2),
      y: 0,
      width: w,
      height: pagina.height,
      opacity: f.opacidade,
      blend: 'multiply',
      shape: { type: 'rect', fill: f.cor, stroke: null, strokeWidth: 0, radius: 0, dash: [] },
    }));
  }
  return camadas;
}

/** Contexto de uma passada de diagramação: a página, a escala de letra, a medida e as camadas acumuladas. */
function criarPassada({ pagina, escala, medir, tinta, fontePadrao, catalogo, temMoldura = false, semente = 1, paginaDupla = false }) {
  const larguraRef = paginaDupla ? pagina.width / 2 : pagina.width;
  const u = Math.min(1.1, Math.max(0.8, larguraRef / 1240)) * escala;
  const margemFrac = temMoldura ? 0.135 : 0.08;
  let margemAtual = Math.round(pagina.width * margemFrac);
  let larguraAtual = pagina.width - margemAtual * 2;
  const camadas = [];
  const campos = [];
  const avisos = [];
  const usados = new Set();
  const topoBase = temMoldura
    ? Math.round(Math.max(margemAtual * 0.95, pagina.height * 0.10))
    : Math.round(Math.max(margemAtual * 0.9, pagina.height * 0.05));
  let y = topoBase;
  let reservado = 0;

  const rotulo = base => {
    let r = base;
    for (let n = 2; usados.has(norm(r)); n++) r = `${base} ${n}`;
    usados.add(norm(r));
    return r;
  };

  const contar = (texto, { fonte, tamanho, largura: w, lh = 1.28 }) => layoutText(texto, {
    measure: (t, px) => medir(fonte, px, t), width: Math.max(10, w), height: 99999, size: tamanho, lineHeight: lh, letterSpacing: 0,
    align: 'left', valign: 'top', box: 'area', fit: 'overflow', minSize: tamanho,
  }).lines.length;
  const altura = (texto, o) => Math.ceil(contar(texto, o) * o.tamanho * (o.lh ?? 1.28) + o.tamanho * 0.25);

  /** Uma camada de texto na posição dada; devolve a altura que ocupa. `campo` marca o rótulo do campo. */
  const texto = (nome, conteudo, {
    x = margemAtual, yy = y, w = larguraAtual, fonte: apelido, tamanho = 26, cor = tinta,
    alinhamento = 'esquerda', negrito = false, lh = 1.28, campo, opacidade, blend, rotacao = 0,
    textoRico = true, marcasExtras = null, alturaFixa = null,
  } = {}) => {
    const f = fonteDe(apelido, fontePadrao);
    const px = Math.max(10, Math.round(tamanho * f.escala * u));
    const usaNegrito = Boolean(negrito && f.bold);
    const fontRef = { family: f.family, library: usaNegrito ? f.bold : f.library, weight: usaNegrito ? 700 : 400, italic: false };

    let textoFinal = String(conteudo ?? '');
    let marks = [];
    if (textoRico !== false) {
      const parsed = parseTextoRico(textoFinal, { semente: semente + 31 + camadas.length * 13 });
      textoFinal = parsed.textoLimpo;
      marks = parsed.marks;
    }
    if (Array.isArray(marcasExtras) && marcasExtras.length) {
      marks = [...marks, ...marcasExtras];
    }

    const hMedida = altura(textoFinal, { fonte: fontRef, tamanho: px, largura: w, lh });
    const h = alturaFixa != null ? Math.max(hMedida, Math.round(alturaFixa)) : hMedida;
    const tintaCfg = estiloDeTinta(cor, { opacidade, blend });

    const camada = textLayer({
      name: nomeSeguro(nome),
      x: Math.round(x),
      y: Math.round(yy),
      width: Math.max(1, Math.round(w)),
      height: Math.max(1, h),
      ...(rotacao ? { rotation: giro(rotacao) } : {}),
      opacity: tintaCfg.opacity,
      blend: tintaCfg.blend,
      text: {
        content: textoFinal,
        font: fontRef,
        size: px,
        color: cor,
        align: alinha(alinhamento),
        valign: 'top',
        lineHeight: lh,
        letterSpacing: 0,
        box: 'area',
        fit: 'overflow',
        ...(marks.length ? { marks } : {}),
        ink: { style: f.ink, wear: f.wear, seed: 11 + camadas.length * 7 },
      },
    });
    camadas.push(camada);
    if (campo && campos.length < HANDOUT_LIMITS.fields) campos.push({ layerId: camada.id, label: rotulo(campo) });
    return h;
  };

  const linha = (xx, yy, w, { cor = tinta, peso = 2, traco = [], nome = 'Linha', opacidade = 0.9, blend } = {}) => {
    const tintaCfg = estiloDeTinta(cor, { opacidade, blend });
    camadas.push(shapeLayer({
      name: nomeSeguro(nome),
      x: Math.round(xx),
      y: Math.round(yy),
      width: Math.max(1, Math.round(w)),
      height: 1,
      opacity: tintaCfg.opacity,
      blend: tintaCfg.blend,
      shape: { type: 'line', fill: null, stroke: cor, strokeWidth: Math.max(1, Math.round(peso * u)), dash: traco },
    }));
  };

  const imagem = (nome, id, { x, yy, w, h, encaixe = 'cover', campo, rotacao = 0, opacidade = 1, blend = 'normal', filter = null, tint = null }) => {
    const camada = imageLayer({
      name: nomeSeguro(nome),
      x: Math.round(x),
      y: Math.round(yy),
      width: Math.max(1, Math.round(w)),
      height: Math.max(1, Math.round(h)),
      ...(rotacao ? { rotation: giro(rotacao) } : {}),
      opacity: opacidade,
      blend,
      image: {
        src: { library: id },
        fit: encaixe,
        ...(tint ? { tint } : {}),
        ...(filter ? { filter } : {}),
      },
    });
    camadas.push(camada);
    if (campo && campos.length < HANDOUT_LIMITS.fields) campos.push({ layerId: camada.id, label: rotulo(campo) });
    return camada;
  };

  const peca = (pedido, rot) => {
    try { return acharElemento(catalogo ?? [], pedido); } catch (e) {
      if (!catalogo) return { id: String(pedido), width: 4, height: 5 };
      throw new Error(`${rot}: ${e.message}`);
    }
  };

  /** Executa `fn` com um sub-retângulo de coluna `(xCol, wCol)` iniciando em `yInicio`, devolvendo o `y` final. */
  const comColuna = (xCol, wCol, yInicio, fn) => {
    const mAnt = margemAtual;
    const lAnt = larguraAtual;
    const yAnt = y;
    margemAtual = Math.round(xCol);
    larguraAtual = Math.max(40, Math.round(wCol));
    y = Math.round(yInicio);
    try {
      fn();
      return y;
    } finally {
      margemAtual = mAnt;
      larguraAtual = lAnt;
      y = yAnt;
    }
  };

  return {
    u, tinta, fontePadrao, catalogo, semente, topoBase, camadas, campos, avisos,
    rotulo, altura, contar, texto, linha, imagem, peca, comColuna,
    get margem() { return margemAtual; },
    get largura() { return larguraAtual; },
    get y() { return y; },
    set y(v) { y = v; },
    get reservado() { return reservado; },
    set reservado(v) { reservado = v; },
    profundidadeColuna: 0,
  };
}

const desvio = (u, v) => Math.round(v * u);

function executarBloco(p, b, rotuloCaminho) {
  if (typeof b !== 'object' || b === null || Array.isArray(b)) {
    throw new Error(`${rotuloCaminho} deve ser um objeto com "tipo".`);
  }
  const tipo = escolher(b.tipo, TIPOS_DE_BLOCO, `Tipo de bloco (${rotuloCaminho})`);
  try {
    BLOCOS[tipo](p, b);
  } catch (e) {
    throw new Error(`${rotuloCaminho} (${tipo}): ${e.message}`);
  }
}

const BLOCOS = {
  timbre(p, b) {
    const nome = exigirTexto(b.texto ?? b.instituicao, 'timbre.texto');
    const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', b.emblema ? 'esquerda' : 'centro');
    const emblema = b.emblema ? p.peca(b.emblema, 'timbre.emblema') : null;
    const lado = emblema ? desvio(p.u, 118) : 0;
    const x = p.margem + (emblema ? lado + 22 : 0);
    const w = p.largura - (emblema ? lado + 22 : 0);
    const y0 = p.y;
    let h = p.texto('Timbre', nome, { x, w, fonte: b.fonte, tamanho: 32, negrito: true, alinhamento, campo: 'Timbre', cor: b.cor, textoRico: b.textoRico });
    if (b.subtitulo) h += 6 + p.texto('Subtítulo do timbre', exigirTexto(b.subtitulo, 'timbre.subtitulo'), { x, yy: y0 + h + 6, w, fonte: b.fonte, tamanho: 20, alinhamento, campo: 'Subtítulo do timbre', cor: b.cor, textoRico: b.textoRico });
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
    const h = p.texto('Título', exigirTexto(b.texto, 'titulo.texto'), {
      fonte: b.fonte, tamanho: 38 * tam, negrito: true,
      alinhamento: escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'centro'),
      campo: 'Título', cor: b.cor, lh: 1.2, textoRico: b.textoRico,
    });
    p.y += h + desvio(p.u, 22);
  },

  'titulo-circulado'(p, b) {
    const bruto = exigirTexto(b.texto, 'titulo-circulado.texto');
    const estilo = escolher(b.estilo, ['circulo', 'sublinhado', 'caixa'], 'Estilo', 'circulo');
    const kind = estilo === 'sublinhado' ? 'underline' : estilo === 'caixa' ? 'box' : 'circle';
    const tam = TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'grande')];
    const corTraco = corDe(b.corDoTraco ?? b.corMarca, '#b1222b');
    const fonte = b.fonte ?? 'manuscrita';
    const nota = b.nota ?? b.subtitulo;
    const notaAoLado = Boolean(nota && String(nota).length <= 70 && (b.alinhamento === 'esquerda' || b.alinhamento === undefined));
    const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', notaAoLado ? 'esquerda' : 'centro');

    // Calcula texto limpo para criar a marca cobrindo o título inteiro.
    const usaRico = b.textoRico !== false;
    const limpo = usaRico ? parseTextoRico(bruto, { semente: p.semente + 17 + p.camadas.length * 11 }).textoLimpo : bruto;
    const marcaTitulo = limpo.trim().length > 0
      ? [makeMark({ start: 0, end: limpo.length, kind, color: corTraco, seed: 201 + p.camadas.length * 19 })]
      : [];

    const y0 = p.y + desvio(p.u, 10);
    if (notaAoLado) {
      const gap = desvio(p.u, 28);
      const wTit = Math.round((p.largura - gap) * 0.62);
      const wNota = p.largura - gap - wTit;
      const hTit = p.texto('Título', bruto, {
        x: p.margem, yy: y0, w: wTit, fonte, tamanho: 36 * tam, negrito: true, alinhamento,
        campo: 'Título', cor: b.cor, lh: 1.2, textoRico: usaRico, marcasExtras: marcaTitulo,
      });
      const hNota = p.texto('Nota do título', exigirTexto(nota, 'titulo-circulado.nota'), {
        x: p.margem + wTit + gap, yy: y0 + desvio(p.u, 8), w: wNota,
        fonte: b.fonteDaNota ?? 'manuscrita', tamanho: 22, cor: b.corDaNota ?? '#4a4238',
        alinhamento: 'esquerda', lh: 1.22, rotacao: -1.5, textoRico: usaRico,
      });
      p.y = y0 + Math.max(hTit, hNota) + desvio(p.u, 28);
    } else {
      const hTit = p.texto('Título', bruto, {
        x: p.margem, yy: y0, w: p.largura, fonte, tamanho: 36 * tam, negrito: true, alinhamento,
        campo: 'Título', cor: b.cor, lh: 1.2, textoRico: usaRico, marcasExtras: marcaTitulo,
      });
      let hTotal = hTit;
      if (nota) {
        hTotal += desvio(p.u, 10) + p.texto('Nota do título', exigirTexto(nota, 'titulo-circulado.nota'), {
          x: p.margem, yy: y0 + hTit + desvio(p.u, 10), w: p.largura,
          fonte: b.fonteDaNota ?? 'manuscrita', tamanho: 22, cor: b.corDaNota ?? '#4a4238',
          alinhamento, lh: 1.22, textoRico: usaRico,
        });
      }
      p.y = y0 + hTotal + desvio(p.u, 28);
    }
  },

  paragrafos(p, b) {
    const itens = Array.isArray(b.textos) ? b.textos : [b.texto ?? b.textos];
    const partes = itens.map((t, i) => exigirTexto(t, `paragrafos.textos[${i}]`));
    exigirTexto(partes.join('\n\n'), 'paragrafos (soma dos textos)');
    const tam = TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')];
    const h = p.texto('Texto', partes.join('\n\n'), {
      fonte: b.fonte, tamanho: 26 * tam,
      alinhamento: escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'esquerda'),
      campo: b.campo ?? 'Texto', cor: b.cor, lh: b.entrelinha ?? 1.32, textoRico: b.textoRico,
    });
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
        const hr = p.texto(`${par.rotulo} (rótulo)`, par.rotulo.toUpperCase(), { x, w, fonte, tamanho: 17, cor: b.corDoRotulo ?? '#5d574c', negrito: true, textoRico: false });
        const hv = p.texto(par.rotulo, par.valor || ' ', { x, yy: y0 + hr + 2, w, fonte, tamanho: 25, campo: par.rotulo, cor: b.cor, textoRico: b.textoRico });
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
    const celulaBruta = (linha, i) => String(Array.isArray(linha) ? (linha[i] ?? '') : (linha?.[titulos[i]] ?? linha?.[norm(titulos[i])] ?? ''));
    const pesos = colunas.map(c => (typeof c === 'object' && Number.isFinite(c.largura) && c.largura > 0 ? c.largura : 1));
    const soma = pesos.reduce((a, n) => a + n, 0);
    const larguras = pesos.map(n => (n / soma) * p.largura);
    const alinhar = colunas.map(c => escolher(typeof c === 'object' ? c.alinhar : undefined, ALINHAMENTOS, 'Alinhamento', 'esquerda'));
    const tamRel = TAMANHOS[escolher(b.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')];
    const f = fonteDe(b.fonte, p.fontePadrao);
    const fonteRef = { family: f.family, library: f.library, weight: 400, italic: false };
    const fonteCabRef = { family: f.family, library: f.bold ?? f.library, weight: f.bold ? 700 : 400, italic: false };
    const px = Math.max(10, Math.round(23 * tamRel * f.escala * p.u));
    const pxCab = Math.max(10, Math.round(18 * f.escala * p.u));
    const lh = 1.4;
    const usaRico = b.textoRico !== false;

    // Parseia texto rico célula por célula antes de medir, evitando vazamento de marcas entre células.
    const celulas = linhas.map((l, r) => titulos.map((_, i) => {
      const bruta = celulaBruta(l, i);
      if (!usaRico) return { textoLimpo: bruta, marks: [] };
      return parseTextoRico(bruta, { semente: p.semente + 101 + r * 37 + i * 13 });
    }));

    // Mede o número real de linhas visuais de cada célula (incluindo quebras automáticas).
    const visuais = celulas.map(linha => linha.map((cel, i) => Math.max(1, p.contar(cel.textoLimpo || ' ', {
      fonte: fonteRef, tamanho: px, largura: Math.max(20, larguras[i] - 12), lh,
    }))));
    const nLinhas = visuais.map(v => Math.max(1, ...v));

    // Altura real do cabeçalho (para não cortar títulos de 2 linhas).
    const cabeca = Math.max(
      Math.round(px * 1.6),
      ...titulos.map((t, i) => p.altura(t.toUpperCase(), { fonte: fonteCabRef, tamanho: pxCab, largura: Math.max(20, larguras[i] - 12), lh: 1.2 })),
    );

    const y0 = p.y;
    const linhaH = px * lh;
    const yCorpo = y0 + cabeca + 12;

    // Faixa do cabeçalho (atrás do texto).
    p.camadas.push(shapeLayer({
      name: 'Cabeçalho da tabela',
      x: Math.round(p.margem - 8),
      y: Math.round(y0 - 6),
      width: Math.round(p.largura + 16),
      height: Math.round(cabeca + 12),
      opacity: 0.6,
      blend: 'multiply',
      shape: { type: 'rect', fill: b.faixa ?? '#d8d2c0', stroke: null, strokeWidth: 0, radius: 0, dash: [] },
    }));

    // Faixas zebradas alternadas (desenhadas antes do texto para ficarem por trás).
    if (b.zebrada) {
      let yZebra = yCorpo;
      nLinhas.forEach((n, r) => {
        const hLinha = n * linhaH;
        if (r % 2 === 1) {
          p.camadas.push(shapeLayer({
            name: `Faixa ${r + 1} da tabela`,
            x: Math.round(p.margem - 8),
            y: Math.round(yZebra - 2),
            width: Math.round(p.largura + 16),
            height: Math.max(1, Math.round(hLinha)),
            opacity: 0.42,
            blend: 'multiply',
            shape: { type: 'rect', fill: b.corZebra ?? '#e6dfd0', stroke: null, strokeWidth: 0, radius: 0, dash: [] },
          }));
        }
        yZebra += hLinha;
      });
    }

    // Colunas de cabeçalho e corpo (mantendo 1 camada/campo por coluna, com alinhamento exato das linhas visuais).
    let x = p.margem;
    titulos.forEach((titulo, i) => {
      const colW = Math.max(20, larguras[i] - 12);
      p.texto(`${titulo} (coluna)`, titulo.toUpperCase(), {
        x, yy: y0, w: colW, fonte: b.fonte, tamanho: 18, negrito: true,
        alinhamento: alinhar[i], cor: b.cor, lh: 1.2, textoRico: false,
      });

      const partesCol = [];
      const marcasCol = [];
      let offset = 0;
      linhas.forEach((_, r) => {
        const cel = celulas[r][i];
        const textoCel = cel.textoLimpo;
        for (const m of cel.marks) {
          marcasCol.push({ ...m, start: m.start + offset, end: m.end + offset });
        }
        const faltam = Math.max(0, nLinhas[r] - visuais[r][i]);
        const segmento = textoCel + (faltam > 0 ? '\n'.repeat(faltam) : '');
        partesCol.push(segmento);
        offset += segmento.length + 1; // +1 pelo '\n' entre linhas da tabela
      });

      p.texto(titulo, partesCol.join('\n'), {
        x, yy: yCorpo, w: colW, fonte: b.fonte, tamanho: 23 * tamRel,
        alinhamento: alinhar[i], campo: titulo, lh, cor: b.cor,
        textoRico: false, marcasExtras: marcasCol,
      });
      x += larguras[i];
    });

    // Linhas horizontais alinhadas à altura real de cada linha medida.
    let yy = yCorpo;
    p.linha(p.margem - 8, yy - 2, p.largura + 16, { cor: '#7a7466', peso: 1.6, nome: 'Linha do topo da tabela' });
    nLinhas.forEach((n, r) => {
      yy += n * linhaH;
      p.linha(p.margem - 8, Math.round(yy) - 1, p.largura + 16, { cor: '#9a927e', peso: 1.2, nome: `Linha ${r + 1} da tabela` });
    });

    let hTotal = 0;
    if (b.total) {
      hTotal = p.texto('Total da tabela', exigirTexto(b.total, 'tabela.total'), {
        x: p.margem, yy: Math.round(yy) + 12, fonte: b.fonte, tamanho: 25, negrito: true,
        alinhamento: 'direita', cor: b.cor, campo: 'Total', textoRico: b.textoRico,
      });
    }
    p.y = Math.round(yy) + 12 + hTotal + desvio(p.u, 24);
  },

  assinatura(p, b) {
    const nome = exigirTexto(b.nome, 'assinatura.nome');
    const alinhamento = escolher(b.alinhamento, ALINHAMENTOS, 'Alinhamento', 'direita');
    const w = Math.round(p.largura * 0.46);
    const x = alinhamento === 'esquerda' ? p.margem : alinhamento === 'centro' ? p.margem + (p.largura - w) / 2 : p.margem + p.largura - w;
    const y0 = p.y + desvio(p.u, 20);
    const emBranco = b.vazio === true || b.assinado === '';
    const h = emBranco
      ? desvio(p.u, 52)
      : p.texto('Assinatura', b.assinado ?? nome, { x, yy: y0, w, fonte: b.fonte ?? 'caligrafia', tamanho: 42, cor: b.cor ?? '#1c2a5a', alinhamento: 'centro', campo: 'Assinatura', lh: 1.1, textoRico: false });
    p.linha(x, y0 + h + 4, w, { cor: b.cor ?? '#33323a', peso: 1.6, nome: 'Linha da assinatura' });
    const legenda = [nome, b.cargo, b.data].filter(Boolean).join('\n');
    const hl = p.texto('Nome do signatário', legenda, { x, yy: y0 + h + 10, w, fonte: b.fonteDoNome ?? b.fonte, tamanho: 20, alinhamento: 'centro', cor: '#4a463d', textoRico: false });
    p.y = y0 + h + 10 + hl + desvio(p.u, 24);
  },

  assinaturas(p, b) {
    const itens = Array.isArray(b.itens) ? b.itens : [];
    if (!itens.length || itens.length > 6) throw new Error('assinaturas.itens deve ter de 1 a 6 signatários.');
    const colunas = b.colunas === 3 ? 3 : b.colunas === 2 ? 2 : (itens.length === 3 || itens.length === 6 ? 3 : 2);
    const folga = desvio(p.u, 40);
    const w = (p.largura - folga * (colunas - 1)) / colunas;

    for (let i = 0; i < itens.length; i += colunas) {
      const fila = itens.slice(i, i + colunas);
      const y0 = p.y + desvio(p.u, 18);

      // Mede altura da assinatura de cada item da fila para manter as linhas alinhadas.
      const infos = fila.map((item, c) => {
        if (!item || typeof item !== 'object') throw new Error(`assinaturas.itens[${i + c}] deve ser um objeto.`);
        const nome = typeof item.nome === 'string' ? item.nome.trim() : '';
        const rotuloItem = typeof item.rotulo === 'string' ? item.rotulo.trim() : '';
        const assinado = typeof item.assinado === 'string' ? item.assinado : undefined;
        const emBranco = item.vazio === true || assinado === '' || (!assinado && !nome);
        const fonteAssin = item.fonte ?? b.fonte ?? 'caligrafia';
        const f = fonteDe(fonteAssin, p.fontePadrao);
        const px = Math.max(10, Math.round(36 * f.escala * p.u));
        const textoAssin = emBranco ? '' : (assinado ?? nome);
        const hAssin = emBranco
          ? desvio(p.u, 52)
          : Math.max(desvio(p.u, 52), p.altura(textoAssin, { fonte: { family: f.family, library: f.library }, tamanho: px, largura: w, lh: 1.1 }));
        return { item, nome, rotuloItem, emBranco, fonteAssin, textoAssin, hAssin };
      });

      const hTopo = Math.max(...infos.map(x => x.hAssin));
      const yLinha = y0 + hTopo + 4;
      let maxLegenda = 0;

      infos.forEach((info, c) => {
        const x = p.margem + c * (w + folga);
        const { item, nome, rotuloItem, emBranco, fonteAssin, textoAssin } = info;
        if (!emBranco) {
          p.texto(
            `Assinatura${nome ? `: ${nome}` : ''}`,
            textoAssin,
            {
              x, yy: y0 + Math.max(0, hTopo - info.hAssin), w,
              fonte: fonteAssin, tamanho: 36, cor: item.cor ?? b.cor ?? '#1c2a5a',
              alinhamento: 'centro', campo: rotuloItem || nome || 'Assinatura', lh: 1.1, textoRico: false,
            },
          );
        }
        p.linha(x, yLinha, w, { cor: item.corDaLinha ?? '#33323a', peso: 1.5, nome: 'Linha da assinatura' });
        const partesLeg = [];
        if (nome) partesLeg.push(nome);
        if (rotuloItem && norm(rotuloItem) !== norm(nome)) partesLeg.push(rotuloItem);
        if (item.cargo) partesLeg.push(String(item.cargo));
        if (item.valor) partesLeg.push(String(item.valor));
        if (item.data) partesLeg.push(String(item.data));
        const legenda = partesLeg.join('\n');
        if (legenda) {
          const hl = p.texto(`Signatário ${i + c + 1}`, legenda, {
            x, yy: yLinha + 8, w, fonte: item.fonteDoNome ?? b.fonteDoNome,
            tamanho: 19, alinhamento: 'centro', cor: '#4a463d', textoRico: false,
          });
          maxLegenda = Math.max(maxLegenda, hl);
        }
      });

      p.y = yLinha + 8 + maxLegenda + desvio(p.u, 26);
    }
  },

  'lado-a-lado'(p, b) {
    if (p.profundidadeColuna >= 2) throw new Error('lado-a-lado não pode ser aninhado além de 2 níveis.');
    const esq = Array.isArray(b.esquerda) ? b.esquerda : (b.esquerda ? [b.esquerda] : []);
    const dir = Array.isArray(b.direita) ? b.direita : (b.direita ? [b.direita] : []);
    if (!esq.length && !dir.length) throw new Error('lado-a-lado precisa de "esquerda" e/ou "direita".');
    const prop = Array.isArray(b.proporcao) && b.proporcao.length === 2 ? b.proporcao : [1, 1];
    if (!prop.every(n => typeof n === 'number' && Number.isFinite(n) && n > 0)) {
      throw new Error('lado-a-lado.proporcao deve ser [a, b] com números positivos.');
    }
    let espaco;
    if (b.espaco === undefined || b.espaco === null) {
      espaco = desvio(p.u, 36);
    } else if (typeof b.espaco === 'number' && Number.isFinite(b.espaco) && b.espaco >= 0) {
      espaco = b.espaco < 0.35 ? Math.round(p.largura * b.espaco) : desvio(p.u, b.espaco);
    } else {
      throw new Error('lado-a-lado.espaco deve ser um número >= 0.');
    }

    const soma = prop[0] + prop[1];
    const disp = Math.max(80, p.largura - espaco);
    const wEsq = Math.round((prop[0] / soma) * disp);
    const wDir = Math.max(40, disp - wEsq);
    const y0 = p.y;

    p.profundidadeColuna++;
    let yEsq = y0;
    let yDir = y0;
    try {
      if (esq.length) {
        yEsq = p.comColuna(p.margem, wEsq, y0, () => {
          esq.forEach((sub, idx) => executarBloco(p, sub, `lado-a-lado.esquerda[${idx}]`));
        });
      }
      if (dir.length) {
        yDir = p.comColuna(p.margem + wEsq + espaco, wDir, y0, () => {
          dir.forEach((sub, idx) => executarBloco(p, sub, `lado-a-lado.direita[${idx}]`));
        });
      }
    } finally {
      p.profundidadeColuna--;
    }
    p.y = Math.max(yEsq, yDir);
  },

  foto(p, b) { return figura(p, b, { nome: 'Foto', encaixe: 'cover', larguraPadrao: 'medio' }); },
  ilustracao(p, b) { return figura(p, b, { nome: 'Ilustração', encaixe: 'contain', larguraPadrao: 'grande' }); },

  separador(p, b) {
    const estilo = escolher(b.estilo, SEPARADORES, 'Estilo de separador', 'linha');
    if (estilo === 'espaco') { p.y += desvio(p.u, 40); return; }
    if (estilo === 'ornamento') {
      const h = p.texto('Ornamento', b.texto ?? '✦  ✦  ✦', { fonte: b.fonte ?? 'impressa-antiga', tamanho: 28, alinhamento: 'centro', cor: b.cor, textoRico: false });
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
  const tintaNoPapel = b.tintaNoPapel === true;
  p.imagem(nome, item.id, {
    x, yy: y0, w, h, encaixe, campo: b.legenda ?? nome,
    ...(tintaNoPapel ? { blend: 'multiply', filter: { removeLightBg: true } } : {}),
  });
  let total = h;
  if (b.legenda) total += 8 + p.texto('Legenda', exigirTexto(b.legenda, `${nome.toLowerCase()}.legenda`), { x: p.margem, yy: y0 + h + 8, fonte: b.fonteDaLegenda ?? 'manuscrita', tamanho: 22, alinhamento: 'centro', cor: b.cor ?? '#33323a', textoRico: b.textoRico });
  p.y = y0 + total + desvio(p.u, 24);
}

// ── Modo livre (colagem / scrapbook: itens posicionados em 0..1 + setas à mão) ────────

function girarPonto(x, y, cx, cy, graus) {
  const r = (graus * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)];
}

function caixaDeLado(lado, prop) {
  const p = prop > 0 ? prop : 1;
  return p >= 1 ? { w: lado, h: lado / p } : { w: lado * p, h: lado };
}

function camadasDeFixacao(presa, caixa, rot, rand, catalogo) {
  if (!presa || presa === 'nenhuma') return [];
  if (!FIXACOES.includes(presa)) throw new Error(`Fixação "${presa}" não existe. Use: ${FIXACOES.join(', ')}.`);
  const id = FIXACAO_ID[presa];
  const item = catalogo?.find(i => i.id === id);
  const prop = item?.width > 0 && item?.height > 0 ? item.width / item.height : 1;
  const cx = caixa.x + caixa.width / 2;
  const cy = caixa.y + caixa.height / 2;
  const em = (fx, fy) => girarPonto(caixa.x + caixa.width * fx, caixa.y + caixa.height * fy, cx, cy, rot);
  const menor = Math.min(caixa.width, caixa.height);
  const nome = `Fixação (${presa})`;
  const criarPeca = (px, py, w, h, ang, extra = {}) => imageLayer({
    name: nome,
    x: Math.round(px - w / 2),
    y: Math.round(py - h / 2),
    width: Math.max(1, Math.round(w)),
    height: Math.max(1, Math.round(h)),
    rotation: giro(ang),
    ...extra,
    image: { src: { library: id }, fit: 'contain' },
  });

  if (presa === 'fita') {
    const { w, h } = caixaDeLado(Math.max(caixa.width * 0.42, 60), prop);
    return [[0, -38], [1, 38]].map(([fx, ang]) => {
      const [px, py] = em(fx, 0);
      return criarPeca(px, py, w, h, rot + ang + (rand() * 2 - 1) * 6, { opacity: 0.92 });
    });
  }
  if (presa === 'clipe') {
    const { w, h } = caixaDeLado(Math.max(caixa.height * 0.38, 80), prop);
    const [px, py] = em(0.22 + rand() * 0.12, 0.06);
    return [criarPeca(px, py, w, h, rot + (rand() * 2 - 1) * 4)];
  }
  if (presa === 'alfinete') {
    const { w, h } = caixaDeLado(Math.max(menor * 0.32, 60), prop);
    const [px, py] = em(0.5 + (rand() * 2 - 1) * 0.08, 0.04);
    return [criarPeca(px, py - h * 0.4, w, h, (rand() * 2 - 1) * 10)];
  }
  const lado = Math.max(menor * 0.2, 36);
  return [[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]].map(([fx, fy, ang]) => {
    const dentro = lado * 0.4;
    const [px, py] = girarPonto(fx ? caixa.x + caixa.width - dentro : caixa.x + dentro, fy ? caixa.y + caixa.height - dentro : caixa.y + dentro, cx, cy, rot);
    return criarPeca(px, py, lado, lado, rot + ang);
  });
}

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
    const rx = Math.max(4, w / 2 - inset);
    const ry = Math.max(4, h / 2 - inset);
    const inicio = rand() * Math.PI * 2;
    for (let k = 0; k <= 48; k++) {
      const a = inicio + (k / 44) * Math.PI * 2;
      pts.push([x + w / 2 + Math.cos(a) * rx + tremor(), y + h / 2 + Math.sin(a) * ry + tremor(), pressao + rand() * 0.15]);
    }
  };
  const dentro = espessura * 2.2;
  if (forma === 'oval' || forma === 'circulo') { eli(espessura, 0.75); pts.push(null); eli(dentro, 0.3); }
  else if (forma === 'data') { ret(espessura, 0.55); }
  else { ret(espessura, 0.75); pts.push(null); ret(dentro, 0.3); }
  return pts;
}

function exigirFracao(v, nome, { min = 0, max = 1, exclusivoMin = false } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v) || (exclusivoMin ? v <= min : v < min) || v > max) {
    throw new Error(`"${nome}" deve ser um número entre ${min} e ${max}.`);
  }
  return v;
}

function aplicarItensESetas(p, spec, pagina) {
  const itens = Array.isArray(spec.itens) ? spec.itens : [];
  const setas = Array.isArray(spec.setas) ? spec.setas : [];
  if (!itens.length && !setas.length) return;
  if (itens.length > MAXIMO_DE_BLOCOS) throw new Error(`No máximo ${MAXIMO_DE_BLOCOS} itens livres por documento.`);
  if (setas.length > MAXIMO_DE_BLOCOS) throw new Error(`No máximo ${MAXIMO_DE_BLOCOS} setas por documento.`);

  const rand = mulberry32(p.semente + 503);
  const caixasPorIndice = [];
  const caixasPorId = new Map();

  itens.forEach((it, idx) => {
    try {
      if (!it || typeof it !== 'object' || Array.isArray(it)) throw new Error('deve ser um objeto com "tipo", "x", "y" e "largura".');
      const tipo = escolher(it.tipo, TIPOS_DE_ITEM, `Tipo de item (itens[${idx}])`);
      const fx = exigirFracao(it.x, 'x', { min: 0, max: 1 });
      const fy = exigirFracao(it.y, 'y', { min: 0, max: 1 });
      const fw = exigirFracao(it.largura, 'largura', { min: 0, max: 1, exclusivoMin: true });
      const fh = it.altura !== undefined ? exigirFracao(it.altura, 'altura', { min: 0, max: 1, exclusivoMin: true }) : null;
      const rot = it.rotacao !== undefined ? it.rotacao : 0;
      if (typeof rot !== 'number' || !Number.isFinite(rot) || Math.abs(rot) > 360) {
        throw new Error('"rotacao" deve ser um número entre -360 e 360.');
      }

      const x = Math.round(fx * pagina.width);
      const y = Math.round(fy * pagina.height);
      const w = Math.max(16, Math.round(fw * pagina.width));
      const hPedida = fh !== null ? Math.max(16, Math.round(fh * pagina.height)) : null;
      let caixa;

      if (tipo === 'texto') {
        const bruto = Array.isArray(it.textos) ? it.textos.join('\n\n') : exigirTexto(it.texto, 'texto');
        exigirTexto(bruto, 'texto');
        const tam = typeof it.tamanho === 'number' && Number.isFinite(it.tamanho)
          ? it.tamanho
          : 26 * TAMANHOS[escolher(it.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')];
        const h = p.texto(it.nome ?? 'Texto livre', bruto, {
          x, yy: y, w, fonte: it.fonte, tamanho: tam, cor: it.cor ?? p.tinta,
          alinhamento: escolher(it.alinhamento, ALINHAMENTOS, 'Alinhamento', 'esquerda'),
          negrito: it.negrito === true, lh: it.entrelinha ?? 1.28, campo: it.campo,
          opacidade: it.opacidade, rotacao: rot, textoRico: it.textoRico, alturaFixa: hPedida,
        });
        caixa = { x, y, width: w, height: h };
      } else if (tipo === 'nota') {
        const bruto = exigirTexto(it.texto, 'nota.texto');
        const rotNota = it.rotacao !== undefined ? rot : (rand() * 2 - 1) * 3.5;
        const fonte = it.fonte ?? 'manuscrita';
        const cor = it.cor ?? '#1d1b24';
        const tam = typeof it.tamanho === 'number' && Number.isFinite(it.tamanho)
          ? it.tamanho
          : 24 * TAMANHOS[escolher(it.tamanho, Object.keys(TAMANHOS), 'Tamanho', 'medio')];
        const pad = it.fundo ? Math.round(16 * p.u) : 0;
        const f = fonteDe(fonte, p.fontePadrao);
        const px = Math.max(10, Math.round(tam * f.escala * p.u));
        const limpo = it.textoRico !== false ? parseTextoRico(bruto, { semente: p.semente + 71 + idx * 13 }).textoLimpo : bruto;
        const hTexto = p.altura(limpo, { fonte: { family: f.family, library: f.library }, tamanho: px, largura: Math.max(20, w - pad * 2), lh: 1.22 });
        const hTotal = Math.max(hPedida ?? 0, hTexto + pad * 2);

        if (it.fundo) {
          const fill = typeof it.fundo === 'string' && /^#[0-9a-f]{6}$/i.test(it.fundo) ? it.fundo : '#f4e8b8';
          p.camadas.push(shapeLayer({
            name: nomeSeguro(it.nome ?? 'Nota (papel)'),
            x, y, width: w, height: hTotal,
            rotation: giro(rotNota), opacity: 0.96,
            shape: { type: 'rect', fill, stroke: '#c7ba8b', strokeWidth: 1, radius: 2, dash: [] },
          }));
        }
        p.texto(it.nome ?? 'Nota', bruto, {
          x: x + pad, yy: y + pad, w: Math.max(20, w - pad * 2), fonte, tamanho: tam, cor,
          alinhamento: escolher(it.alinhamento, ALINHAMENTOS, 'Alinhamento', 'esquerda'),
          lh: 1.22, campo: it.campo, opacidade: it.opacidade, rotacao: rotNota, textoRico: it.textoRico,
        });
        caixa = { x, y, width: w, height: hTotal };
        if (it.presa && it.presa !== 'nenhuma') {
          p.camadas.push(...camadasDeFixacao(it.presa, caixa, rotNota, rand, p.catalogo));
        }
      } else if (tipo === 'foto' || tipo === 'ilustracao') {
        const refImg = it.imagem ?? it.elemento;
        if (!refImg) throw new Error(`${tipo}: "imagem" é obrigatória.`);
        const item = p.peca(refImg, `${tipo}.imagem`);
        const moldura = escolher(it.moldura, MOLDURAS, 'Moldura', 'nenhuma');
        const presa = escolher(it.presa, FIXACOES, 'Fixação', 'nenhuma');
        const m = MOLDURA_FOTO[moldura];
        const prop = m ? m.proporcao : (item.width > 0 && item.height > 0 ? item.width / item.height : 4 / 5);
        const h = hPedida ?? Math.max(16, Math.round(w / prop));
        caixa = { x, y, width: w, height: h };
        const encaixe = it.encaixe ?? (tipo === 'foto' ? 'cover' : 'contain');
        const tintaNoPapel = it.tintaNoPapel === true;
        const imgExtra = tintaNoPapel
          ? { blend: 'multiply', filter: { removeLightBg: true }, opacidade: it.opacidade ?? 0.94 }
          : { blend: it.blend ?? 'normal', opacidade: it.opacidade ?? 1 };

        if (m) {
          p.imagem(`Moldura (${moldura})`, m.id, { x, yy: y, w, h, encaixe: 'contain', rotacao: rot });
          const jw = w * m.janela.w;
          const jh = h * m.janela.h;
          const [jx, jy] = girarPonto(
            x + w * (m.janela.x + m.janela.w / 2),
            y + h * (m.janela.y + m.janela.h / 2),
            x + w / 2, y + h / 2, rot,
          );
          p.imagem(it.nome ?? (tipo === 'foto' ? 'Foto' : 'Ilustração'), item.id, {
            x: jx - jw / 2, yy: jy - jh / 2, w: jw, h: jh, encaixe, rotacao: rot, campo: it.legenda ?? it.campo, ...imgExtra,
          });
        } else {
          p.imagem(it.nome ?? (tipo === 'foto' ? 'Foto' : 'Ilustração'), item.id, {
            x, yy: y, w, h, encaixe, rotacao: rot, campo: it.legenda ?? it.campo, ...imgExtra,
          });
        }
        if (presa !== 'nenhuma') {
          p.camadas.push(...camadasDeFixacao(presa, caixa, rot, rand, p.catalogo));
        }
        if (it.legenda) {
          const yLeg = m && moldura === 'polaroide' ? y + Math.round(h * 0.84) : y + h + 6;
          p.texto('Legenda', exigirTexto(it.legenda, `${tipo}.legenda`), {
            x, yy: yLeg, w, fonte: it.fonteDaLegenda ?? 'manuscrita', tamanho: 20,
            alinhamento: 'centro', cor: it.cor ?? '#2c2924', rotacao: rot, textoRico: it.textoRico,
          });
        }
      } else if (tipo === 'elemento') {
        const refEl = it.elemento ?? it.imagem;
        if (!refEl) throw new Error('elemento: "elemento" é obrigatório.');
        const item = p.peca(refEl, 'elemento.elemento');
        const prop = item.width > 0 && item.height > 0 ? item.width / item.height : 1;
        const h = hPedida ?? Math.max(16, Math.round(w / prop));
        const tintaNoPapel = it.tintaNoPapel === true;
        const tint = it.cor ? { color: corDe(it.cor), amount: 1 } : null;
        p.imagem(it.nome ?? item.name ?? 'Elemento', item.id, {
          x, yy: y, w, h, encaixe: 'contain', rotacao: rot,
          opacidade: it.opacidade ?? 1,
          blend: it.blend ?? (tintaNoPapel ? 'multiply' : 'normal'),
          ...(tintaNoPapel ? { filter: { removeLightBg: true } } : {}),
          tint,
        });
        caixa = { x, y, width: w, height: h };
      } else if (tipo === 'carimbo') {
        const textoCar = exigirTexto(it.texto, 'carimbo.texto').trim();
        const forma = escolher(it.forma, FORMAS_DE_CARIMBO, 'Forma de carimbo', 'retangulo');
        const vermelho = /negad|urgent|cancelad|confidencial|secret|proibid|recusad|indeferid/i.test(norm(textoCar));
        const cor = corDe(it.cor, vermelho ? CORES.vermelho : CORES.azul);
        const linhasCar = textoCar.split('\n');
        const maior = Math.max(...linhasCar.map(l => l.length), 1);
        const prop = forma === 'circulo' ? 1 : forma === 'oval' ? 1.7 : Math.max(1.6, Math.min(6, (maior * 0.62) / (linhasCar.length * 1.25 + 0.9)));
        const h = hPedida ?? Math.max(36, Math.round(w / prop));
        caixa = { x, y, width: w, height: h };
        const espessura = Math.max(3, Math.round(Math.min(w, h) * (forma === 'data' ? 0.03 : 0.045)));
        const rotCar = it.rotacao !== undefined ? rot : (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 5);
        const opacidade = it.opacidade ?? 0.85;
        const traco = normalizeStroke(contornoDeCarimbo(forma, caixa, rand, espessura), espessura);
        p.camadas.push(shapeLayer({
          name: 'Carimbo (borda)', ...traco.box, rotation: giro(rotCar), opacity: opacidade, blend: 'multiply',
          shape: { type: 'path', points: traco.points, fill: null, stroke: cor, strokeWidth: espessura, radius: 0, dash: [], brush: { kind: 'drybrush', grain: 0.45, seed: 1 + Math.floor(rand() * 99998) } },
        }));
        const fxC = forma === 'circulo' ? 0.7 : forma === 'oval' ? 0.76 : 0.84;
        const fyC = forma === 'circulo' || forma === 'oval' ? 0.6 : 0.66;
        const tw = w * fxC;
        const th = h * fyC;
        const espaco = forma === 'data' ? 0 : 2;
        const tamLetra = Math.max(8, Math.min(th / (linhasCar.length * 1.2), (tw - espaco * maior) / (maior * 0.72)));
        p.camadas.push(textLayer({
          name: nomeSeguro(`Carimbo: ${linhasCar[0].slice(0, 30)}`),
          x: Math.round(x + (w - tw) / 2), y: Math.round(y + (h - th) / 2), width: Math.round(tw), height: Math.round(th),
          rotation: giro(rotCar), opacity: opacidade, blend: 'multiply',
          text: {
            content: textoCar,
            font: forma === 'data'
              ? { family: 'Courier Prime', library: 'casa-font-courierprime-bold', weight: 700, italic: false }
              : { family: 'Stardos Stencil', library: 'casa-font-stardosstencil-bold', weight: 700, italic: false },
            size: Math.round(tamLetra), color: cor, align: 'center', valign: 'middle', lineHeight: 1.05, letterSpacing: espaco,
            box: 'area', fit: 'shrink', ink: { style: 'stamp', wear: 0.45, seed: 1 + Math.floor(rand() * 99998) },
          },
        }));
      }

      caixasPorIndice.push(caixa);
      if (it.id !== undefined && it.id !== null && String(it.id).trim()) {
        caixasPorId.set(String(it.id).trim(), caixa);
      }
    } catch (e) {
      throw new Error(`itens[${idx}]: ${e.message}`);
    }
  });

  const resolverCaixa = (ref, campo, idx) => {
    if (typeof ref === 'number' && Number.isInteger(ref) && ref >= 0 && ref < caixasPorIndice.length) {
      return caixasPorIndice[ref];
    }
    const chave = String(ref ?? '').trim();
    if (caixasPorId.has(chave)) return caixasPorId.get(chave);
    if (/^\d+$/.test(chave)) {
      const n = Number(chave);
      if (n >= 0 && n < caixasPorIndice.length) return caixasPorIndice[n];
    }
    throw new Error(`setas[${idx}].${campo}: não achei o item "${ref}". Use índice (0..${Math.max(0, caixasPorIndice.length - 1)}) ou o "id" de um item.`);
  };

  const menor = Math.min(pagina.width, pagina.height);
  setas.forEach((s, idx) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error(`setas[${idx}] deve ser um objeto { de, para, cor?, mao? }.`);
    const caixaDe = resolverCaixa(s.de, 'de', idx);
    const caixaPara = resolverCaixa(s.para, 'para', idx);
    const nomeMao = norm(s.mao ?? 'caneta-vermelha');
    const mao = MAOS[nomeMao];
    if (!mao) throw new Error(`setas[${idx}].mao "${s.mao}" não existe. Use: ${Object.keys(MAOS).join(', ')}.`);
    const cor = s.cor ? corDe(s.cor) : mao.cor;
    const espessura = Math.max(2, Math.round(s.espessura ?? menor * mao.traco));
    const pts = tracoDeSeta(caixaDe, caixaPara, { espessura, rand });
    if (!pts) return;
    const traco = normalizeStroke(pts, espessura);
    const lisa = mao.ponta === 'pen';
    p.camadas.push(shapeLayer({
      name: `Seta ${idx + 1}`,
      ...traco.box,
      opacity: lisa ? 1 : mao.opacidade,
      blend: lisa ? 'normal' : 'multiply',
      shape: {
        type: 'path',
        points: traco.points,
        fill: null,
        stroke: cor,
        strokeWidth: espessura,
        radius: 0,
        dash: [],
        brush: { kind: mao.ponta, grain: mao.grao || 0.5, seed: 1 + Math.floor(rand() * 99998) },
      },
    }));
  });
}

/** Uma passada de diagramação com a escala de letra dada: devolve as camadas, o fim do fluxo e o espaço reservado. */
function passada(spec, pagina, escala, medir, catalogo, { formato, temMoldura, semente }) {
  const ehDupla = formato === 'pagina-dupla';
  const temPaginas = Array.isArray(spec.esquerda) || Array.isArray(spec.direita);
  const p = criarPassada({
    pagina, escala, medir, tinta: spec.tinta ?? '#1d1b24', fontePadrao: spec.fonte ?? 'maquina',
    catalogo, temMoldura, semente, paginaDupla: ehDupla,
  });
  p.paginaAltura = pagina.height;

  let fim = p.y;
  if (temPaginas) {
    const meia = Math.round(pagina.width / 2);
    const extraCapa = spec.capa ? Math.max(16, Math.round(pagina.width * 0.012)) : 0;
    const margExt = Math.round(meia * (temMoldura ? 0.14 : 0.09)) + extraCapa;
    const margCentro = Math.round(meia * 0.09);
    const wPag = Math.max(80, meia - margExt - margCentro);
    const y0 = p.topoBase + extraCapa;

    let yEsq = y0;
    let yDir = y0;
    if (Array.isArray(spec.esquerda) && spec.esquerda.length) {
      yEsq = p.comColuna(margExt, wPag, y0, () => {
        spec.esquerda.forEach((b, i) => executarBloco(p, b, `esquerda[${i}]`));
      });
    }
    if (Array.isArray(spec.direita) && spec.direita.length) {
      yDir = p.comColuna(meia + margCentro, wPag, y0, () => {
        spec.direita.forEach((b, i) => executarBloco(p, b, `direita[${i}]`));
      });
    }
    fim = Math.max(yEsq, yDir);
    p.y = fim;
  } else if (Array.isArray(spec.blocos) && spec.blocos.length) {
    for (const [i, b] of spec.blocos.entries()) {
      executarBloco(p, b, `blocos[${i}]`);
    }
    fim = p.y;
  }

  let reservado = 0;
  if (p.rodape) {
    const margemFundo = temMoldura ? Math.max(p.margem * 0.9, pagina.height * 0.09) : p.margem * 0.7;
    let yy = pagina.height - margemFundo;
    for (const parte of [...p.rodape].reverse()) {
      const fp = fonteDe(parte.fonte, spec.fonte ?? 'maquina');
      const h = p.altura(parte.conteudo, { fonte: { family: fp.family, library: fp.library }, tamanho: Math.round(parte.tamanho * fp.escala * p.u), largura: p.largura });
      yy -= h + 4;
      p.texto(parte.nome, parte.conteudo, {
        yy, fonte: parte.fonte, tamanho: parte.tamanho, alinhamento: 'centro',
        cor: parte.fonte === 'codigo-de-barras' ? '#1a1a1a' : '#555555', textoRico: false,
      });
    }
    reservado = pagina.height - yy;
  }
  return { p, fim, reservado };
}

/**
 * `compor(spec, { catalogo, medir, semente })` → `{ handout, resumo }`.
 * spec: `{ nome, formato, papel, idade, fonte, tinta, moldura, marcaDagua, capa, categoria, tags,
 *          blocos?, esquerda?, direita?, itens?, setas? }`.
 * Lança com mensagem útil se um bloco for inválido ou o conteúdo não couber nem com a letra reduzida.
 */
export function compor(spec = {}, { catalogo = null, medir = medidaAproximada, semente = 1 } = {}) {
  if (typeof spec !== 'object' || spec === null) throw new Error('O pedido deve ser um objeto.');
  const nome = exigirTexto(spec.nome, 'nome');

  const temBlocos = Array.isArray(spec.blocos) && spec.blocos.length > 0;
  const temPaginas = (Array.isArray(spec.esquerda) && spec.esquerda.length > 0) || (Array.isArray(spec.direita) && spec.direita.length > 0);
  const temItens = Array.isArray(spec.itens) && spec.itens.length > 0;

  if (!temBlocos && !temPaginas && !temItens) {
    throw new Error(`"blocos" deve ser uma lista com ao menos um bloco (ou passe "esquerda"/"direita" ou "itens"). Tipos: ${TIPOS_DE_BLOCO.join(', ')}.`);
  }
  const totalBlocos = (Array.isArray(spec.blocos) ? spec.blocos.length : 0)
    + (Array.isArray(spec.esquerda) ? spec.esquerda.length : 0)
    + (Array.isArray(spec.direita) ? spec.direita.length : 0);
  if (totalBlocos > MAXIMO_DE_BLOCOS) throw new Error(`No máximo ${MAXIMO_DE_BLOCOS} blocos por documento.`);

  const formatoPadrao = temPaginas ? 'pagina-dupla' : 'A4';
  const formato = escolher(spec.formato, Object.keys(FORMATOS), 'Formato', formatoPadrao);
  const base = FORMATOS[formato];
  fonteDe(spec.fonte, 'maquina');

  const molduraId = resolverMoldura(spec.moldura, catalogo);
  const temMoldura = Boolean(molduraId);

  // Papel da casa (e idade), validados contra o catálogo quando há um.
  const papelSlug = norm(spec.papel ?? base.papel);
  const idade = escolher(spec.idade, ['novo', 'usado', 'antigo'], 'Idade', 'usado');
  const papelId = `casa-papel-${papelSlug}-${idade}`;
  if (catalogo) {
    const papeis = papeisDaCasa(catalogo);
    if (!papeis.some(x => x.id === papelId)) throw new Error(`Não há o papel "${spec.papel ?? base.papel}" na idade "${idade}". Papéis: ${[...new Set(papeis.map(x => x.papel))].join(', ')}.`);
  }

  const margemFundo = temMoldura ? Math.round(Math.max(base.largura * 0.135 * 0.95, base.altura * 0.10)) : Math.round(base.largura * 0.08 * 0.9);
  const alturaMaxima = Math.min(LIMITE_DA_PAGINA, Math.round(base.altura * CRESCIMENTO_MAXIMO));
  const cabe = r => r.fim <= (r.p.paginaAltura - margemFundo - r.reservado);
  let pagina = { width: base.largura, height: base.altura };
  let escala = 1;
  const ctxPassada = { formato, temMoldura, semente };
  let r = passada(spec, pagina, escala, medir, catalogo, ctxPassada);
  let cresceu = false;

  if ((temBlocos || temPaginas) && !cabe(r)) {
    // 1) a folha cresce, até o limite;
    const preciso = Math.ceil(r.fim + r.reservado + margemFundo);
    if (preciso <= alturaMaxima) {
      pagina = { ...pagina, height: preciso };
      cresceu = true;
      r = passada(spec, pagina, escala, medir, catalogo, ctxPassada);
    } else {
      // 2) passando do limite, a letra diminui.
      pagina = { ...pagina, height: alturaMaxima };
      cresceu = alturaMaxima > base.altura;
      for (escala = 0.94; escala >= ESCALA_MINIMA - 1e-9; escala *= 0.94) {
        r = passada(spec, pagina, escala, medir, catalogo, ctxPassada);
        if (cabe(r)) break;
      }
      if (!cabe(r)) throw new Error('O conteúdo não cabe nem com a letra reduzida a ' + Math.round(ESCALA_MINIMA * 100) + '%. Corte texto ou divida em dois documentos.');
    }
    if (!cabe(r)) {
      // a diagramação final (com a folha maior) pode ter mudado um pouco: dá a folga que faltar.
      pagina = { ...pagina, height: Math.min(alturaMaxima, Math.ceil(r.fim + r.reservado + margemFundo)) };
      r = passada(spec, pagina, escala, medir, catalogo, ctxPassada);
      if (!cabe(r)) throw new Error('O conteúdo não coube na folha. Corte texto ou divida em dois documentos.');
    }
  }

  // Itens livres e setas sobre a página final.
  if (temItens || (Array.isArray(spec.setas) && spec.setas.length)) {
    aplicarItensESetas(r.p, spec, pagina);
  }

  // Camadas de fundo: papel → marca-d'água → lombada (pagina-dupla) → moldura → conteúdo.
  const camadasBase = [
    imageLayer({ name: 'Papel', x: 0, y: 0, width: pagina.width, height: pagina.height, image: { src: { library: papelId }, fit: 'stretch' } }),
    ...camadasDeMarcaDagua(spec.marcaDagua, pagina, { catalogo, fontePadrao: spec.fonte ?? 'maquina', u: r.p.u }),
  ];
  if (formato === 'pagina-dupla') {
    camadasBase.push(...camadasDeLombada(pagina, { capa: spec.capa === true }));
  }
  if (molduraId) {
    camadasBase.push(imageLayer({
      name: 'Moldura',
      x: 0,
      y: 0,
      width: pagina.width,
      height: pagina.height,
      opacity: 0.85,
      blend: 'multiply',
      image: { src: { library: molduraId }, fit: 'stretch' },
    }));
  }

  const doc = createHandout({ name: nome.trim().slice(0, HANDOUT_LIMITS.name), preset: 'a4' });
  doc.page = { ...doc.page, width: pagina.width, height: pagina.height };
  if (typeof spec.categoria === 'string') doc.category = spec.categoria.slice(0, HANDOUT_LIMITS.category);
  if (Array.isArray(spec.tags)) doc.tags = spec.tags.map(String).map(t => t.trim().slice(0, HANDOUT_LIMITS.tag)).filter(Boolean).slice(0, HANDOUT_LIMITS.tags);
  doc.layers = [...camadasBase, ...r.p.camadas];
  doc.fields = r.p.campos;
  doc.source = { kind: 'blank' };

  return {
    handout: doc,
    resumo: {
      formato, pagina: { largura: pagina.width, altura: pagina.height }, papel: papelId,
      ...(molduraId ? { moldura: molduraId } : {}),
      ...(cresceu ? { folhaCresceu: true } : {}), ...(escala < 1 ? { letra: `${Math.round(escala * 100)}%` } : {}),
      camadas: doc.layers.length, campos: r.p.campos.map(c => c.label),
      ...(r.p.avisos.length ? { avisos: r.p.avisos } : {}),
    },
  };
}
