/**
 * Onde pôr uma peça na página, sem coordenadas em pixels: o assistente diz "canto-sup-dir" e "pequeno",
 * e `posicionar` devolve a caixa, com um pequeno desvio sorteado para não ficar centrado em grade.
 */
import { mulberry32 } from '../noise.js';

export const ONDES = ['canto-sup-esq', 'topo', 'canto-sup-dir', 'margem-esq', 'centro', 'margem-dir', 'canto-inf-esq', 'rodape', 'canto-inf-dir'];

/** Lado maior da peça, em fração do menor lado da página. Um número entre 0,03 e 1 também vale. */
export const TAMANHOS = Object.freeze({ pequeno: 0.16, medio: 0.28, grande: 0.45 });

/** Recuo da borda (fração do menor lado) e desvio máximo sorteado (fração do menor lado). */
const RECUO = 0.07;
const DESVIO = 0.018;

/** Âncora de cada lugar: fração da página onde fica o centro da peça (`null` = encosta na borda). */
const ANCORAS = {
  'canto-sup-esq': [0, 0], topo: [0.5, 0], 'canto-sup-dir': [1, 0],
  'margem-esq': [0, 0.5], centro: [0.5, 0.5], 'margem-dir': [1, 0.5],
  'canto-inf-esq': [0, 1], rodape: [0.5, 1], 'canto-inf-dir': [1, 1],
};

const lista = itens => itens.map(i => `"${i}"`).join(', ');

/** `tamanho` ('pequeno' | 'medio' | 'grande' | número) → fração do menor lado da página. */
export function fracaoDoTamanho(tamanho = 'medio') {
  if (typeof tamanho === 'number') {
    if (!(tamanho >= 0.03 && tamanho <= 1)) throw new Error('"tamanho" numérico deve estar entre 0,03 e 1 (fração da página).');
    return tamanho;
  }
  const f = TAMANHOS[String(tamanho).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()];
  if (!f) throw new Error(`Tamanho "${tamanho}" não existe. Use ${lista(Object.keys(TAMANHOS))} ou uma fração (0,03 a 1).`);
  return f;
}

/** Caixa `{ w, h }` com o lado maior em `lado` e a proporção (largura/altura) dada. */
export function caixaDe(lado, proporcao = 1) {
  const p = proporcao > 0 && Number.isFinite(proporcao) ? proporcao : 1;
  return p >= 1 ? { w: lado, h: lado / p } : { w: lado * p, h: lado };
}

/**
 * `posicionar(page, onde, tamanho, proporcao, semente, { campos })` → `{ x, y, width, height }`.
 * `onde`: um de `ONDES` ou `sobre:<rótulo do campo>` (centra na caixa do campo; `campos` = `[{ rotulo, x, y, width, height }]`).
 * `semente`: número (o desvio é sorteado por ela) ou uma função `() => [0, 1)`.
 * A peça nunca sai da página, exceto quando é maior que ela.
 */
export function posicionar(page, onde = 'centro', tamanho = 'medio', proporcao = 1, semente = 1, { campos = [] } = {}) {
  const rand = typeof semente === 'function' ? semente : mulberry32(semente);
  const menor = Math.min(page.width, page.height);
  const { w, h } = caixaDe(menor * fracaoDoTamanho(tamanho), proporcao);
  const desvio = () => (rand() * 2 - 1) * menor * DESVIO;

  let cx;
  let cy;
  const texto = String(onde ?? 'centro');
  if (texto.startsWith('sobre:')) {
    const rotulo = texto.slice(6).trim();
    const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const campo = campos.find(c => c.rotulo === rotulo) ?? campos.find(c => norm(c.rotulo) === norm(rotulo));
    if (!campo) throw new Error(`O documento não tem o campo "${rotulo}". Campos: ${campos.length ? lista(campos.map(c => c.rotulo)) : '(nenhum)'}.`);
    cx = campo.x + campo.width / 2 + desvio() * 0.5;
    cy = campo.y + campo.height / 2 + desvio() * 0.5;
  } else {
    const ancora = ANCORAS[texto];
    if (!ancora) throw new Error(`Lugar "${texto}" não existe. Use ${lista(ONDES)} ou "sobre:<rótulo do campo>".`);
    const recuo = menor * RECUO;
    const eixo = (a, total, lado) => (a === 0 ? recuo + lado / 2 : a === 1 ? total - recuo - lado / 2 : total / 2);
    cx = eixo(ancora[0], page.width, w) + desvio();
    cy = eixo(ancora[1], page.height, h) + desvio();
  }

  const prender = (c, lado, total) => (lado >= total ? total / 2 : Math.min(Math.max(c, lado / 2), total - lado / 2));
  cx = prender(cx, w, page.width);
  cy = prender(cy, h, page.height);
  return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), width: Math.round(w), height: Math.round(h) };
}
