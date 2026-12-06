/**
 * A segunda mão: anotações de outra pessoa no documento ("ELE MENTE", "?!", "não bate com o depoimento!"), na
 * margem, no topo, perto de um trecho ou sobre um campo, com uma seta à mão até o trecho. Puro e determinístico
 * pela `semente`. Cada mão (caneta azul, lápis, sangue…) define a cor, a tinta e as fontes manuscritas da casa
 * de onde sai a letra; a mesma pessoa escreve sempre com a mesma fonte no documento.
 */
import { layoutText } from '../handout-text-layout.js';
import { newLayerId, shapeLayer, textLayer } from '../handouts.js';
import { normalizeStroke } from '../brush.js';
import { mulberry32 } from '../noise.js';
import { indiceDeCima, pecasDoDocumento } from './elementos.js';
import { posicionar } from './posicionar.js';
import { caixaDoTrecho, linhasDaPagina, medidaAproximada } from './texto-na-pagina.js';

export const MAXIMO_DE_ANOTACOES = 20;
export const ONDES_DE_ANOTACAO = ['margem-dir', 'margem-esq', 'topo', 'rodape', 'canto-sup-esq', 'canto-sup-dir', 'canto-inf-esq', 'canto-inf-dir', 'centro', 'livre'];

/** Fontes manuscritas da casa; `escala` iguala o tamanho aparente (a Reenie Beanie é miúda, a Rock Salt é larga). */
const FONTES = {
  kalam: { family: 'Kalam', library: 'casa-font-kalam-regular', weight: 400, escala: 0.95 },
  'kalam-leve': { family: 'Kalam', library: 'casa-font-kalam-light', weight: 300, escala: 0.95 },
  caveat: { family: 'Caveat', library: 'casa-font-caveat-regular', weight: 400, escala: 1.18 },
  nothing: { family: 'Nothing You Could Do', library: 'casa-font-nothingyoucoulddo', weight: 400, escala: 1.0 },
  shadows: { family: 'Shadows Into Light', library: 'casa-font-shadowsintolight', weight: 400, escala: 1.12 },
  homemade: { family: 'Homemade Apple', library: 'casa-font-homemadeapple-regular', weight: 400, escala: 0.82 },
  labelle: { family: 'La Belle Aurore', library: 'casa-font-labelleaurore', weight: 400, escala: 1.12 },
  indie: { family: 'Indie Flower', library: 'casa-font-indieflower-regular', weight: 400, escala: 1.0 },
  reenie: { family: 'Reenie Beanie', library: 'casa-font-reeniebeanie', weight: 500, escala: 1.32 },
  dawning: { family: 'Dawning of a New Day', library: 'casa-font-dawningofanewday', weight: 400, escala: 1.3 },
  gloria: { family: 'Gloria Hallelujah', library: 'casa-font-gloriahallelujah', weight: 400, escala: 0.9 },
  permanent: { family: 'Permanent Marker', library: 'casa-font-permanentmarker-regular', weight: 400, escala: 0.95 },
  rocksalt: { family: 'Rock Salt', library: 'casa-font-rocksalt-regular', weight: 400, escala: 0.78 },
};

const CANETA = ['kalam', 'caveat', 'nothing', 'shadows', 'homemade', 'labelle', 'indie'];

/**
 * Cada mão: cor, fontes possíveis, tamanho relativo, tinta (`wear`, `grain`), opacidade, a ponta da seta e a
 * espessura do traço (fração do menor lado da página).
 */
export const MAOS = Object.freeze({
  'caneta-azul': { cor: '#23367d', fontes: CANETA, escala: 1, desgaste: 0.5, grao: 0, opacidade: 0.93, ponta: 'pen', traco: 0.0027 },
  'caneta-vermelha': { cor: '#b1222b', fontes: CANETA, escala: 1, desgaste: 0.5, grao: 0, opacidade: 0.93, ponta: 'pen', traco: 0.0027 },
  'caneta-preta': { cor: '#1b1a1f', fontes: CANETA, escala: 1, desgaste: 0.5, grao: 0, opacidade: 0.93, ponta: 'pen', traco: 0.0027 },
  lapis: { cor: '#505058', fontes: ['kalam-leve', 'shadows', 'reenie', 'indie', 'dawning'], escala: 0.95, desgaste: 0.7, grao: 0.45, opacidade: 0.8, ponta: 'pencil', traco: 0.0028 },
  marcador: { cor: '#16161a', fontes: ['permanent', 'gloria'], escala: 1.2, desgaste: 0.3, grao: 0.08, opacidade: 0.95, ponta: 'pen', traco: 0.0055 },
  'giz-de-cera': { cor: '#a3311f', fontes: ['rocksalt', 'gloria', 'permanent'], escala: 1.2, desgaste: 0.6, grao: 0.7, opacidade: 0.92, ponta: 'chalk', traco: 0.007 },
  sangue: { cor: '#6a0c0e', fontes: ['rocksalt', 'permanent'], escala: 1.35, desgaste: 0.6, grao: 0.3, opacidade: 0.88, ponta: 'drybrush', traco: 0.008 },
});

export const TAMANHOS_DE_LETRA = Object.freeze({ pequeno: 0.75, medio: 1, grande: 1.45 });

/** Corpo da letra base: fração do menor lado da página (≈ 37 px numa A4 de 1240 px). */
const CORPO = 0.03;
const ENTRELINHA = 1.15;
/** Afastamento da borda da página e do texto (frações do menor lado). */
const BORDA = 0.03;
const FOLGA = 0.018;

const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const lista = itens => itens.map(i => `"${i}"`).join(', ');
const arred = (v, casas = 1) => Math.round(v * 10 ** casas) / 10 ** casas;
const giro = g => arred(((g % 360) + 360) % 360);
const ehAnotacao = l => l.meta?.anotacao === true;
const semAnotacoes = doc => ({ ...doc, layers: (doc.layers || []).filter(l => !ehAnotacao(l)) });

/** Nomes que o assistente costuma tentar, levados à mão mais próxima (a pena e o nanquim escrevem como a caneta preta). */
export const APELIDOS_DE_MAO = Object.freeze({
  caneta: 'caneta-azul', esferografica: 'caneta-azul', 'caneta-esferografica': 'caneta-azul', azul: 'caneta-azul',
  pena: 'caneta-preta', 'bico-de-pena': 'caneta-preta', 'caneta-de-pena': 'caneta-preta', tinteiro: 'caneta-preta', 'caneta-tinteiro': 'caneta-preta',
  nanquim: 'caneta-preta', tinta: 'caneta-preta', preta: 'caneta-preta', vermelha: 'caneta-vermelha',
  grafite: 'lapis', 'lapis-de-cor': 'lapis', canetinha: 'marcador', 'pincel-atomico': 'marcador', 'marca-texto': 'marcador', giz: 'giz-de-cera', crayon: 'giz-de-cera',
});

/** O nome canônico da mão (aceita acento, espaços e `APELIDOS_DE_MAO`), ou lança listando as mãos. */
export function nomeDaMao(mao = 'caneta-azul') {
  const chave = norm(mao).replace(/[\s_]+/g, '-');
  const nome = Object.hasOwn(MAOS, chave) ? chave : APELIDOS_DE_MAO[chave];
  if (!nome) throw new Error(`Mão "${mao}" não existe. Use ${lista(Object.keys(MAOS))}.`);
  return nome;
}

function maoDe(mao = 'caneta-azul') {
  return MAOS[nomeDaMao(mao)];
}

function corDe(cor, padrao) {
  if (cor === undefined || cor === null || cor === '') return padrao;
  if (/^#[0-9a-f]{6}$/i.test(cor)) return cor.toLowerCase();
  throw new Error(`Cor "${cor}" inválida: use #rrggbb (ou escolha a mão, que já dá a cor).`);
}

/** As anotações que o documento já tem: `[{ texto, mao, pessoa, layerId }]`. */
export function anotacoesDoDocumento(handout) {
  return (handout.layers || []).filter(l => ehAnotacao(l) && l.kind === 'text').map(l => ({ texto: l.text?.content ?? '', mao: l.meta.mao, pessoa: l.meta.pessoa, layerId: l.id }));
}

/**
 * Fonte de cada pessoa: a que ela já usa no documento; senão, uma das fontes da mão que nenhuma outra pessoa
 * usa (sorteada); se todas estiverem tomadas, qualquer uma da mão.
 */
function fonteDaPessoa(doc, pessoas, pessoa, mao, rand) {
  if (pessoas.has(pessoa)) return pessoas.get(pessoa);
  const usadas = new Set(pessoas.values());
  const livres = mao.fontes.filter(f => !usadas.has(f));
  const opcoes = livres.length ? livres : mao.fontes;
  const fonte = opcoes[Math.floor(rand() * opcoes.length)];
  pessoas.set(pessoa, fonte);
  return fonte;
}

/** Quem já escreve no documento e com qual fonte (pela família e peso guardados na camada). */
function pessoasDoDocumento(doc) {
  const pessoas = new Map();
  for (const l of doc.layers || []) {
    if (!ehAnotacao(l) || l.kind !== 'text' || !l.meta.pessoa) continue;
    const chave = Object.keys(FONTES).find(k => FONTES[k].library === l.text?.font?.library) ?? Object.keys(FONTES).find(k => FONTES[k].family === l.text?.font?.family);
    if (chave && !pessoas.has(l.meta.pessoa)) pessoas.set(l.meta.pessoa, chave);
  }
  return pessoas;
}

/** Área de interseção de dois retângulos. */
function sobreposicao(a, b) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

function cobertura(caixa, obstaculos) {
  let soma = 0;
  for (const o of obstaculos) soma += sobreposicao(caixa, o);
  return soma > 0 ? 0.2 + soma / (caixa.width * caixa.height || 1) : 0;
}

/** O retângulo que o texto da página ocupa (as linhas diagramadas), ou null. */
function limitesDoTexto(linhas) {
  if (!linhas.length) return null;
  const x0 = Math.min(...linhas.map(l => l.x));
  const y0 = Math.min(...linhas.map(l => l.y));
  return { x: x0, y: y0, right: Math.max(...linhas.map(l => l.x + l.width)), bottom: Math.max(...linhas.map(l => l.y + l.height)) };
}

/**
 * A faixa livre de cada lugar (margem, topo, rodapé): entre a borda e o texto. Se a faixa for estreita demais,
 * ela invade o texto até o mínimo, e a busca desvia das linhas.
 */
function faixaDe(onde, page, texto) {
  const menor = Math.min(page.width, page.height);
  const borda = menor * BORDA;
  const folga = menor * FOLGA;
  const t = texto ?? { x: page.width * 0.12, y: page.height * 0.1, right: page.width * 0.88, bottom: page.height * 0.9 };
  if (onde === 'margem-dir' || onde === 'margem-esq') {
    const minimo = page.width * 0.15;
    const livre = onde === 'margem-dir' ? page.width - borda - (t.right + folga) : t.x - folga - borda;
    const w = Math.min(Math.max(livre, minimo), page.width * 0.3);
    const x = onde === 'margem-dir' ? page.width - borda - w : borda;
    return { x, y: borda, width: w, height: page.height - borda * 2, eixo: 'y' };
  }
  const minimo = page.height * 0.06;
  const livre = onde === 'topo' ? t.y - folga - borda : page.height - borda - (t.bottom + folga);
  const h = Math.min(Math.max(livre, minimo), page.height * 0.25);
  const y = onde === 'topo' ? borda : page.height - borda - h;
  return { x: borda, y, width: page.width - borda * 2, height: h, eixo: 'x' };
}

/** Quebra o texto na largura dada; devolve as linhas, o corpo final e a caixa `{ w, h }`. */
function diagramar(texto, fonte, corpo, largura, medir) {
  const measure = (t, px) => medir(fonte, px, t);
  // Uma palavra maior que a largura encolhe a letra (até 60%) antes de quebrar no meio.
  const maiorPalavra = Math.max(...texto.split(/\s+/).map(p => measure(p, corpo)), 1);
  const px = maiorPalavra > largura ? Math.max(corpo * 0.6, (corpo * largura) / maiorPalavra) : corpo;
  // Se nem assim couber, a caixa alarga até a palavra (ninguém quebra "MENTIRA" no meio); a busca desvia do texto.
  const cabe = Math.max(largura, ((maiorPalavra * px) / corpo) * 1.02);
  const layout = layoutText(texto, { measure, width: cabe, height: 1e6, size: px, lineHeight: ENTRELINHA, letterSpacing: 0, align: 'left', valign: 'top', box: 'area', fit: 'overflow' });
  const linhas = layout.lines.map(l => l.text.replace(/\s+$/, '')).filter((l, i, a) => l || (i > 0 && i < a.length - 1));
  const w = Math.max(...linhas.map(l => measure(l, px)), px) * 1.08 + px * 0.3;
  const h = linhas.length * px * ENTRELINHA + px * 0.45;
  return { linhas, px, w, h };
}

/** A caixa girada por `graus` em volta do centro, empurrada para caber na página com a borda. */
function dentroDaPagina(caixa, graus, page) {
  const r = (graus * Math.PI) / 180;
  const ew = (Math.abs(caixa.width * Math.cos(r)) + Math.abs(caixa.height * Math.sin(r)) - caixa.width) / 2;
  const eh = (Math.abs(caixa.width * Math.sin(r)) + Math.abs(caixa.height * Math.cos(r)) - caixa.height) / 2;
  const borda = Math.min(page.width, page.height) * 0.012;
  const x = Math.min(Math.max(caixa.x, borda + ew), page.width - borda - ew - caixa.width);
  const y = Math.min(Math.max(caixa.y, borda + eh), page.height - borda - eh - caixa.height);
  return { x: Math.round(x), y: Math.round(y), width: Math.round(caixa.width), height: Math.round(caixa.height) };
}

/**
 * Lugar na faixa: ao longo do eixo dela, perto do `alvo` (o trecho da seta) quando há um, ou de um ponto
 * sorteado; escolhe o que menos cobre o texto e as peças.
 */
function naFaixa(faixa, w, h, alvo, obstaculos, rand) {
  const longo = faixa.eixo === 'y';
  const comprimento = longo ? faixa.height : faixa.width;
  const lado = longo ? h : w;
  const inicio = longo ? faixa.y : faixa.x;
  const meio = alvo ? (longo ? alvo.y + alvo.height / 2 : alvo.x + alvo.width / 2) + (rand() * 2 - 1) * comprimento * 0.04 : inicio + comprimento * (0.25 + rand() * 0.5);
  const passo = comprimento * 0.015;
  let melhor = null;
  for (let k = -30; k <= 30; k++) {
    const c = Math.min(Math.max(meio + k * passo, inicio + lado / 2), inicio + comprimento - lado / 2);
    // No sentido de través, a anotação fica no meio da faixa (ela já foi quebrada na largura da faixa).
    const cruzado = longo ? faixa.x + faixa.width / 2 : faixa.y + faixa.height / 2;
    const caixa = longo ? { x: cruzado - w / 2, y: c - h / 2, width: w, height: h } : { x: c - w / 2, y: cruzado - h / 2, width: w, height: h };
    const nota = cobertura(caixa, obstaculos) + (Math.abs(c - meio) / comprimento) * 0.6 + rand() * 0.002;
    if (!melhor || nota < melhor.nota) melhor = { nota, caixa };
  }
  return melhor.caixa;
}

/** Onde a semirreta do centro de `caixa` para `ponto` sai da caixa (crescida de `folga`). */
function saidaDaCaixa(caixa, ponto, folga = 0) {
  const cx = caixa.x + caixa.width / 2;
  const cy = caixa.y + caixa.height / 2;
  const dx = ponto[0] - cx;
  const dy = ponto[1] - cy;
  const hw = caixa.width / 2 + folga;
  const hh = caixa.height / 2 + folga;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return [cx + dx * Math.min(t, 1), cy + dy * Math.min(t, 1)];
}

/**
 * Seta à mão da caixa da anotação até a caixa do trecho: uma curva com tremor e pressão que afina no fim, e a
 * ponta em "V" num segundo traço. Pontos em coordenadas da página (`null` separa os traços); null se as caixas
 * se encostam (não há o que ligar).
 */
export function tracoDeSeta(de, ate, { espessura = 4, rand = Math.random } = {}) {
  const centroAte = [ate.x + ate.width / 2, ate.y + ate.height / 2];
  const centroDe = [de.x + de.width / 2, de.y + de.height / 2];
  const folga = Math.max(espessura * 2.5, 6);
  const a = saidaDaCaixa(de, centroAte, folga);
  const b = saidaDaCaixa(ate, centroDe, folga * 0.6);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const comprimento = Math.hypot(dx, dy);
  if (comprimento < folga * 3 || sobreposicao(de, ate) > 0) return null;
  // Curva para um lado sorteado; o controle fica perto do começo, como quem puxa a seta de uma vez.
  const nx = -dy / comprimento;
  const ny = dx / comprimento;
  const curva = (rand() < 0.5 ? -1 : 1) * comprimento * (0.1 + rand() * 0.14);
  const c = [a[0] + dx * 0.45 + nx * curva, a[1] + dy * 0.45 + ny * curva];
  const tremor = () => (rand() * 2 - 1) * espessura * 0.35;
  const pts = [];
  const n = Math.max(12, Math.min(40, Math.round(comprimento / 14)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0];
    const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1];
    const pressao = 0.5 + Math.sin(Math.PI * Math.min(1, t * 1.3)) * 0.35 - t * 0.15;
    pts.push([x + (i && i < n ? tremor() : 0), y + (i && i < n ? tremor() : 0), Math.max(0.2, Math.min(1, pressao))]);
  }
  // A ponta segue a tangente no fim da curva (de c para b).
  const tx = b[0] - c[0];
  const ty = b[1] - c[1];
  const tl = Math.hypot(tx, ty) || 1;
  const ang = Math.atan2(ty, tx);
  const asa = Math.min(comprimento * 0.3, Math.max(espessura * 6, Math.min(comprimento * 0.2, espessura * 11)));
  const abertura = (24 + rand() * 10) * (Math.PI / 180);
  const ponta = [b[0] + (tx / tl) * espessura * 0.4, b[1] + (ty / tl) * espessura * 0.4];
  const asaDe = s => [ponta[0] - Math.cos(ang + s * abertura) * asa * (0.85 + rand() * 0.3), ponta[1] - Math.sin(ang + s * abertura) * asa * (0.85 + rand() * 0.3)];
  pts.push(null, [...asaDe(-1), 0.45], [ponta[0], ponta[1], 0.75], [...asaDe(1), 0.4]);
  return pts;
}

/**
 * `anotar(handout, anotacoes, { semente, medir, limpar })` → `{ handout, anotadas, ids }`.
 * Cada anotação: `{ texto, onde?, mao?, pessoa?, inclinacao?, seta?, tamanho?, cor? }`.
 * - `onde`: `margem-dir` (padrão), `margem-esq`, `topo`, `rodape`, os cantos, `centro`, `livre`, `perto:<trecho>` ou `sobre:<campo>`.
 * - `mao`: uma de `MAOS` (padrão `caneta-azul`); `pessoa`: quem escreve (padrão: a mão), a mesma pessoa tem a mesma letra.
 * - `seta`: o trecho do texto até onde vai a seta (ou `true`, com `onde: 'perto:<trecho>'`, para o mesmo trecho).
 * - `inclinacao`: graus (padrão: sorteada entre −8° e +8°).
 * As anotações vão para o topo (abaixo do acabamento e do corte). `limpar: true` tira as anteriores antes.
 * Um erro em qualquer anotação cancela todas.
 */
export function anotar(handout, anotacoes, { semente = 1, medir = medidaAproximada, limpar = false } = {}) {
  if (!Array.isArray(anotacoes)) throw new Error('"anotacoes" deve ser uma lista.');
  if (anotacoes.length > MAXIMO_DE_ANOTACOES) throw new Error(`No máximo ${MAXIMO_DE_ANOTACOES} anotações por vez.`);
  const rand = mulberry32(semente);
  const doc = structuredClone(handout);
  let removidas = 0;
  if (limpar) {
    removidas = doc.layers.filter(l => ehAnotacao(l) && l.kind === 'text').length;
    doc.layers = doc.layers.filter(l => !ehAnotacao(l));
  }
  const page = doc.page;
  const menor = Math.min(page.width, page.height);
  const pessoas = pessoasDoDocumento(doc);
  const doTexto = linhasDaPagina(semAnotacoes(doc), medir);
  const limites = limitesDoTexto(doTexto);
  // O que as anotações evitam cobrir: o texto do documento, as peças e as anotações (as antigas e as desta chamada).
  const obstaculos = [...linhasDaPagina(doc, medir), ...pecasDoDocumento(doc)];
  const anotadas = [];
  const ids = [];

  anotacoes.forEach((pedido, n) => {
    try {
      if (!pedido || typeof pedido !== 'object') throw new Error('deve ser um objeto.');
      const texto = String(pedido.texto ?? '').replace(/\r/g, '').trim();
      if (!texto) throw new Error('"texto" é obrigatório (ex.: "ELE MENTE").');
      if (texto.length > 400) throw new Error('"texto" passa de 400 caracteres; anotação é curta.');
      const nomeDeMao = nomeDaMao(pedido.mao ?? 'caneta-azul');
      const mao = maoDe(nomeDeMao);
      const pessoa = String(pedido.pessoa ?? nomeDaMao).trim() || nomeDaMao;
      const chave = fonteDaPessoa(doc, pessoas, pessoa, mao, rand);
      const fonte = FONTES[chave];
      const tamanho = TAMANHOS_DE_LETRA[norm(pedido.tamanho ?? 'medio')];
      if (!tamanho) throw new Error(`Tamanho "${pedido.tamanho}" não existe. Use ${lista(Object.keys(TAMANHOS_DE_LETRA))}.`);
      const cor = corDe(pedido.cor, mao.cor);
      const inclinacao = pedido.inclinacao ?? (rand() < 0.5 ? -1 : 1) * (1.5 + rand() * 6.5);
      if (typeof inclinacao !== 'number' || !Number.isFinite(inclinacao) || Math.abs(inclinacao) > 45) throw new Error('"inclinacao" deve ser um número entre −45 e 45 graus.');

      const onde = String(pedido.onde ?? 'margem-dir').trim();
      const trechoPerto = onde.startsWith('perto:') ? onde.slice(6).trim() : null;
      const trechoDaSeta = pedido.seta === true ? trechoPerto : typeof pedido.seta === 'string' && pedido.seta.trim() ? pedido.seta.trim() : null;
      if (pedido.seta === true && !trechoPerto) throw new Error('"seta: true" só vale com onde "perto:<trecho>"; senão passe o trecho em "seta".');
      if (pedido.seta !== undefined && pedido.seta !== false && !trechoDaSeta) throw new Error('"seta" deve ser o trecho do texto (literal) até onde vai a seta.');
      const alvo = trechoDaSeta ? caixaDoTrecho(semAnotacoes(doc), trechoDaSeta, { medir }) : null;
      if (trechoDaSeta && !alvo) throw new Error(`não achei "${trechoDaSeta}" para a seta. Confira o texto com atelie_documento_ler.`);
      const perto = trechoPerto ? caixaDoTrecho(semAnotacoes(doc), trechoPerto, { medir }) : null;
      if (trechoPerto && !perto) throw new Error(`não achei "${trechoPerto}" no texto. Confira com atelie_documento_ler.`);

      const corpo = menor * CORPO * fonte.escala * mao.escala * tamanho;
      const fonteDaCamada = { family: fonte.family, library: fonte.library, weight: fonte.weight, italic: false };
      let caixa;
      let quebra;
      if (['margem-dir', 'margem-esq', 'topo', 'rodape'].includes(onde)) {
        const faixa = faixaDe(onde, page, limites);
        const largura = faixa.eixo === 'y' ? faixa.width * 0.94 : Math.min(faixa.width, page.width * 0.6);
        quebra = diagramar(texto, fonteDaCamada, corpo, largura, medir);
        caixa = naFaixa(faixa, quebra.w, quebra.h, alvo, obstaculos, rand);
      } else {
        quebra = diagramar(texto, fonteDaCamada, corpo, page.width * (onde === 'centro' ? 0.5 : 0.34), medir);
        const lado = Math.max(quebra.w, quebra.h);
        const fracao = Math.min(1, Math.max(0.03, lado / menor));
        caixa = posicionar(page, onde, fracao, quebra.w / quebra.h, rand, {
          campos: (doc.fields || []).map(f => { const l = doc.layers.find(x => x.id === f.layerId); return l ? { rotulo: f.label, x: l.x, y: l.y, width: l.width, height: l.height } : null; }).filter(Boolean),
          obstaculos: onde.startsWith('sobre:') ? [] : obstaculos,
          perto,
        });
        // `posicionar` arredonda pelo lado maior; a caixa volta ao tamanho medido, no mesmo centro.
        caixa = { x: caixa.x + caixa.width / 2 - quebra.w / 2, y: caixa.y + caixa.height / 2 - quebra.h / 2, width: quebra.w, height: quebra.h };
      }
      caixa = dentroDaPagina(caixa, inclinacao, page);

      const meta = { anotacao: true, mao: nomeDeMao, pessoa };
      const camadas = [textLayer({
        name: `Anotação: ${texto.replace(/\s+/g, ' ').slice(0, 30)}`, ...caixa, rotation: giro(inclinacao), opacity: mao.opacidade, blend: 'multiply',
        text: {
          content: quebra.linhas.join('\n'), font: fonteDaCamada, size: arred(quebra.px), color: cor, align: 'left', valign: 'top', lineHeight: ENTRELINHA,
          letterSpacing: 0, box: 'point', fit: 'overflow',
          ink: { style: 'handwriting', wear: mao.desgaste, seed: 1 + Math.floor(rand() * 99998), ...(mao.grao ? { grain: mao.grao } : {}) },
        },
      })];

      let comSeta = false;
      if (alvo) {
        const espessura = Math.max(2, Math.round(menor * mao.traco * (0.85 + tamanho * 0.15)));
        const pts = tracoDeSeta(caixa, alvo, { espessura, rand });
        if (pts) {
          const traco = normalizeStroke(pts, espessura);
          // A ponta lisa (caneta) pinta cada pedaço da curva por si: com transparência ou multiplicação, as emendas
          // escurecem em contas. Ela vai opaca e normal; as pontas de textura (lápis, giz, pincel seco) são rasterizadas inteiras.
          const lisa = mao.ponta === 'pen';
          camadas.push(shapeLayer({
            name: `Seta: ${texto.replace(/\s+/g, ' ').slice(0, 24)}`, ...traco.box, opacity: lisa ? 1 : mao.opacidade, blend: lisa ? 'normal' : 'multiply',
            shape: { type: 'path', points: traco.points, fill: null, stroke: cor, strokeWidth: espessura, radius: 0, dash: [], brush: { kind: mao.ponta, grain: mao.grao || 0.5, seed: 1 + Math.floor(rand() * 99998) } },
          }));
          comSeta = true;
        }
      }

      const novas = camadas.map(l => ({ ...l, id: newLayerId(), meta }));
      doc.layers.splice(indiceDeCima(doc.layers), 0, ...novas);
      ids.push(...novas.map(l => l.id));
      obstaculos.push({ x: caixa.x, y: caixa.y, width: caixa.width, height: caixa.height });
      const resumo = `"${texto.replace(/\s+/g, ' ').slice(0, 40)}" (${nomeDaMao}, letra ${fonte.family}${pessoa !== nomeDaMao ? `, de ${pessoa}` : ''}) em ${onde}`;
      anotadas.push(trechoDaSeta ? `${resumo}${comSeta ? `, seta até "${trechoDaSeta}"` : ` (sem seta: a anotação já encosta em "${trechoDaSeta}")`}` : resumo);
    } catch (erro) {
      throw new Error(`Anotação ${n + 1}: ${erro.message}`);
    }
  });
  return { handout: doc, anotadas, removidas, ids };
}
