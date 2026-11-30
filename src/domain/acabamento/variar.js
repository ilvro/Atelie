/**
 * Variação por instância: dois documentos do mesmo modelo nunca saem idênticos.
 * Troca as sementes (efeitos, corte, tinta, traço), desloca e gira de leve as peças soltas
 * (mancha, sujeira, carimbo, selo, fita, clipe), espelha as sobreposições de página inteira
 * e, com o catálogo, troca a textura por uma irmã do mesmo formato (`casa-manchas-cafe-1` → `-3`).
 * Texto, campos, papel e o resto da diagramação ficam. Puro e determinístico pela `semente`.
 */
import { mulberry32 } from '../noise.js';

/** Peças soltas pelo id da biblioteca (casa e expansões que seguem o mesmo vocabulário). */
const PECA_POR_ID = /(sujeira|mancha|agua-umidade|digitai|sangue|carimbo|selo|lacre|fita-crepe|prendedor|clipe|grampo|tacha)/i;
/** …ou pelo nome da camada (expansões convertidas do PSD). */
const PECA_POR_NOME = /(carimbo|mancha|sujeira|poeira|fuligem|digita|sangue|selo|lacre|\bfita\b|clipe|grampo|stamp|stain|tape|clip|dirt|blood)/i;
/** Sobreposições que podem ser espelhadas sem que se note (não têm texto nem sentido). */
const TEXTURA_POR_ID = /(sujeira|mancha|agua-umidade|digitai|sangue|queimado|amassado|dobra|rasgo)/i;
const TEXTURA_POR_NOME = /(sujeira|poeira|fuligem|mancha|umidade|digita|sangue|queimad|amassad|dobra|rasgo|dirt|stain|dust|grunge)/i;

/** Quanto mexer com `forca = 1`. */
export const VARIACAO = Object.freeze({
  deslocamento: 0.02, // fração do menor lado da página
  giro: 1.5, // graus
  cobertura: 0.85, // a partir daqui a camada é "página inteira": espelha em vez de mover
  dobra: 0.02, // desvio máximo do vinco, em fração da página
});

const novaSemente = rand => 1 + Math.floor(rand() * 2147483646);
const arred = (v, casas = 2) => Math.round(v * 10 ** casas) / 10 ** casas;
const giroNormal = g => arred(((g % 360) + 360) % 360);

function idDaBiblioteca(layer) {
  return layer.kind === 'image' ? (layer.image?.src?.library ?? null) : null;
}

/** A camada é uma peça solta (mancha, carimbo, fita…) que pode sair um pouco do lugar? */
export function ehPecaSolta(layer) {
  if (layer.kind === 'text') return layer.text?.ink?.style === 'stamp';
  if (layer.kind !== 'image') return false;
  const id = idDaBiblioteca(layer);
  return (id ? PECA_POR_ID.test(id) : false) || PECA_POR_NOME.test(layer.name || '');
}

function ehTextura(layer) {
  if (layer.kind !== 'image') return false;
  const id = idDaBiblioteca(layer);
  return (id ? TEXTURA_POR_ID.test(id) : false) || TEXTURA_POR_NOME.test(layer.name || '');
}

function cobrePagina(layer, page) {
  return layer.width >= page.width * VARIACAO.cobertura && layer.height >= page.height * VARIACAO.cobertura;
}

/**
 * Irmãs de textura no catálogo: `casa-x-1` ↔ `casa-x-N`, só entre itens em `texturas/`
 * (ou da categoria Manchas/Texturas) com a mesma proporção, para a troca não distorcer.
 */
export function irmasDeTextura(catalogo = []) {
  const familias = new Map();
  for (const item of catalogo) {
    if (!item?.id || item.kind === 'template') continue;
    const m = /^(.*)-(\d+)$/.exec(item.id);
    if (!m) continue;
    const ehTex = typeof item.file === 'string' ? item.file.startsWith('texturas/') : TEXTURA_POR_ID.test(item.id);
    if (!ehTex) continue;
    const proporcao = item.width && item.height ? Math.round((item.width / item.height) * 100) : 100;
    const chave = `${m[1]}@${proporcao}`;
    if (!familias.has(chave)) familias.set(chave, []);
    familias.get(chave).push(item.id);
  }
  const irmas = new Map();
  for (const ids of familias.values()) {
    if (ids.length < 2) continue;
    for (const id of ids) irmas.set(id, ids.filter(x => x !== id));
  }
  return irmas;
}

/**
 * `variarDocumento(handout, { semente, forca = 1, catalogo })` → um handout novo.
 * `catalogo`: itens da biblioteca (`{ id, file, width, height }`); sem ele, não troca texturas.
 * Camadas presas a campos não mudam de lugar (só de semente).
 */
export function variarDocumento(handout, { semente = 1, forca = 1, catalogo = null } = {}) {
  const rand = mulberry32(semente);
  const doc = structuredClone(handout);
  const page = doc.page || { width: 1000, height: 1400 };
  const passo = Math.min(page.width, page.height) * VARIACAO.deslocamento * forca;
  const giroMax = VARIACAO.giro * forca;
  const presas = new Set((doc.fields || []).map(f => f.layerId));
  const irmas = catalogo ? irmasDeTextura(catalogo) : null;

  doc.layers = (doc.layers || []).map(layer => {
    const l = layer;
    // Sementes: efeitos (inclusive o corte), tinta e traço à mão.
    if (l.kind === 'effect' && l.effect) {
      l.effect = { ...l.effect, seed: novaSemente(rand) };
      // Vincos fora do terço exato (o render lê `params.jitter`; sem ele, a dobra fica onde estava).
      if (l.effect.type === 'fold' && forca > 0) l.effect.params = { ...l.effect.params, jitter: arred(VARIACAO.dobra * Math.min(forca, 2), 4) };
    }
    if (l.kind === 'text' && l.text?.ink) l.text = { ...l.text, ink: { ...l.text.ink, seed: novaSemente(rand) } };
    if (l.kind === 'shape' && l.shape?.brush) l.shape = { ...l.shape, brush: { ...l.shape.brush, seed: novaSemente(rand) } };

    if (presas.has(l.id) || forca <= 0) return l;

    // Textura irmã do mesmo formato.
    const id = idDaBiblioteca(l);
    const opcoes = id && irmas?.get(id);
    if (opcoes?.length && rand() < 0.7) {
      l.image = { ...l.image, src: { ...l.image.src, library: opcoes[Math.floor(rand() * opcoes.length)] } };
    }

    if (l.kind === 'image' && ehTextura(l) && cobrePagina(l, page)) {
      // Página inteira: mover deixaria uma faixa limpa; espelhar muda tudo sem se notar.
      l.image = { ...l.image, flipX: rand() < 0.5 ? !l.image.flipX : l.image.flipX, flipY: rand() < 0.5 ? !l.image.flipY : l.image.flipY };
      return l;
    }

    if (ehPecaSolta(l)) {
      const dx = (rand() * 2 - 1) * passo;
      const dy = (rand() * 2 - 1) * passo;
      const dg = (rand() * 2 - 1) * giroMax;
      if (l.kind === 'image') {
        l.x = Math.round(l.x + dx);
        l.y = Math.round(l.y + dy);
      }
      l.rotation = giroNormal((l.rotation || 0) + dg);
    }
    return l;
  });
  return doc;
}
