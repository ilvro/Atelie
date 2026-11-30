/**
 * Marcas por trecho de texto (`text.marks`): marca-texto, tarja, risco, sublinhado, círculo e caixa sobre
 * um intervalo [start, end) do conteúdo, não sobre a camada inteira.
 *
 * Aqui fica o que não precisa de canvas: validação, o ajuste dos intervalos quando o texto muda, a busca de
 * um trecho literal e a geometria "à mão" de cada marca (pontos em coordenadas da caixa de texto), que o
 * render só pinta. Determinístico pela `seed` da marca.
 */
import { prng } from './handout-text-layout.js';

export const MARK_KINDS = ['highlight', 'redact', 'strike', 'underline', 'circle', 'box'];
export const MAX_MARKS = 200;

export const MARK_DEFAULT_COLORS = Object.freeze({
  highlight: '#f2d23c', redact: '#141414', strike: '#1d1d1f', underline: '#b3262e', circle: '#b3262e', box: '#1f3a8a',
});

/** Nomes em português aceitos pela ponte e pelo painel. */
export const MARK_NAMES = Object.freeze({
  highlight: 'Marca-texto', redact: 'Tarja', strike: 'Risco', underline: 'Sublinhado', circle: 'Círculo', box: 'Caixa',
});

const HEX = /^#[0-9a-f]{6}$/i;

/** Erro da lista de marcas (ou null). `contentLength` limita o fim dos intervalos. */
export function marksError(marks, contentLength = Infinity) {
  if (marks === undefined) return null;
  if (!Array.isArray(marks)) return 'marks deve ser uma lista.';
  if (marks.length > MAX_MARKS) return `marks aceita no máximo ${MAX_MARKS} marcas.`;
  for (const [i, m] of marks.entries()) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return `marks[${i}] deve ser um objeto.`;
    if (!Number.isInteger(m.start) || !Number.isInteger(m.end) || m.start < 0 || m.end <= m.start || m.end > contentLength) return `marks[${i}]: intervalo inválido.`;
    if (!MARK_KINDS.includes(m.kind)) return `marks[${i}].kind desconhecido.`;
    if (typeof m.color !== 'string' || !HEX.test(m.color)) return `marks[${i}].color deve ser #rrggbb.`;
    if (!Number.isInteger(m.seed)) return `marks[${i}].seed deve ser inteiro.`;
    if (m.uvReveals !== undefined && typeof m.uvReveals !== 'boolean') return `marks[${i}].uvReveals deve ser verdadeiro ou falso.`;
  }
  return null;
}

/** Uma marca completa a partir do mínimo (`start`, `end`, `kind`). */
export function makeMark({ start, end, kind, color, seed, uvReveals } = {}) {
  return {
    start, end, kind,
    color: (color ?? MARK_DEFAULT_COLORS[kind] ?? '#000000').toLowerCase(),
    seed: Number.isInteger(seed) ? seed : 1 + Math.floor(Math.random() * 99998),
    ...(kind === 'redact' && uvReveals ? { uvReveals: true } : {}),
  };
}

/**
 * As marcas acompanham o texto: um diff simples (prefixo e sufixo comuns) acha o trecho trocado,
 * e cada ponta de marca anda com ele. Digitar logo antes da marca a empurra; logo depois, não a estica;
 * dentro dela, a estica. A marca que perde todo o seu trecho é removida.
 */
export function adjustMarks(marks, before, after) {
  if (!Array.isArray(marks) || !marks.length || before === after) return marks;
  const a = String(before ?? '');
  const b = String(after ?? '');
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const oldEnd = a.length - s;
  const newEnd = b.length - s;
  const delta = newEnd - oldEnd;
  const out = [];
  for (const m of marks) {
    const start = m.start >= oldEnd ? m.start + delta : m.start <= p ? m.start : newEnd;
    const end = m.end <= p ? m.end : m.end >= oldEnd ? m.end + delta : p;
    if (end > start) out.push({ ...m, start, end });
  }
  return out;
}

/** Minúsculas sem acento, caractere a caractere, guardando onde cada um estava no original. */
function foldWithMap(text) {
  let folded = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const f = text[i].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    for (const ch of f) { folded += ch; map.push(i); }
  }
  map.push(text.length);
  return { folded, map };
}

/**
 * Acha a enésima ocorrência (1 = primeira) de `excerpt` em `content`, sem caixa e sem acento ("praca" acha "Praça"),
 * contando na ordem do texto. Devolve `{ start, end }` no conteúdo original, ou null.
 */
export function findExcerpt(content, excerpt, occurrence = 1) {
  const n = foldWithMap(String(excerpt ?? '')).folded;
  if (!n) return null;
  const h = foldWithMap(String(content ?? ''));
  let i = -1;
  for (let k = 0; k < Math.max(1, Math.floor(occurrence) || 1); k++) {
    i = h.folded.indexOf(n, i + 1);
    if (i < 0) return null;
  }
  return { start: h.map[i], end: h.map[i + n.length - 1] + 1 };
}

/** Quantas vezes o trecho aparece (sem caixa e sem acento). */
export function countExcerpt(content, excerpt) {
  const h = foldWithMap(String(content ?? '')).folded;
  const n = foldWithMap(String(excerpt ?? '')).folded;
  if (!n) return 0;
  let c = 0;
  for (let i = h.indexOf(n); i >= 0; i = h.indexOf(n, i + 1)) c++;
  return c;
}

// ---- Geometria à mão -------------------------------------------------------------------------------

/** Linha tremida de (x0, y0) a (x1, y1), com `n` pontos; `amp` é o tremor máximo. */
function wobblyLine(x0, y0, x1, y1, { seed, stream, amp, n = 10 }) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const wave = Math.sin(t * Math.PI * (1.5 + prng(seed, 0, stream + 9))) * amp * 0.6;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + wave + (prng(seed, i, stream) * 2 - 1) * amp * 0.4]);
  }
  return pts;
}

/** Faixa de bordas irregulares (marca-texto, tarja) cobrindo o retângulo `r`, levemente torta. */
function raggedBand(r, { seed, stream, pad, ragged, tilt }) {
  const x0 = r.x - pad.x;
  const x1 = r.x + r.width + pad.x;
  const top = r.y - pad.y;
  const bottom = r.y + r.height + pad.y;
  const n = Math.max(4, Math.round(r.width / 14));
  const slope = (prng(seed, stream, 3) * 2 - 1) * tilt;
  const up = [];
  const down = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const drift = (t - 0.5) * slope * r.height;
    up.push([x, top + drift + (prng(seed, i, stream + 1) * 2 - 1) * ragged]);
    down.push([x, bottom + drift + (prng(seed, i, stream + 2) * 2 - 1) * ragged]);
  }
  // Pontas de pincel: um ou dois dentes em cada lado.
  const endL = [x0 - (0.3 + prng(seed, stream, 4)) * ragged * 2, (top + bottom) / 2 - slope * r.height * 0.5];
  const endR = [x1 + (0.3 + prng(seed, stream, 5)) * ragged * 2, (top + bottom) / 2 + slope * r.height * 0.5];
  return [...up, endR, ...down.reverse(), endL];
}

/** Elipse aberta à mão, passando um pouco do começo (como quem circula com a caneta). */
function handEllipse(cx, cy, rx, ry, { seed, amp }) {
  const pts = [];
  const begin = -Math.PI * (0.6 + prng(seed, 0, 21) * 0.4);
  const turn = Math.PI * 2 * (1.08 + prng(seed, 0, 22) * 0.1);
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = begin + turn * t;
    // O raio "abre" no fim, para a volta não fechar exatamente sobre si.
    const grow = 1 + t * 0.07 + (prng(seed, i, 23) * 2 - 1) * 0.015;
    pts.push([cx + Math.cos(a) * rx * grow + (prng(seed, i, 24) * 2 - 1) * amp, cy + Math.sin(a) * ry * grow + (prng(seed, i, 25) * 2 - 1) * amp]);
  }
  return pts;
}

function union(rects) {
  const x0 = Math.min(...rects.map(r => r.x));
  const y0 = Math.min(...rects.map(r => r.y));
  const x1 = Math.max(...rects.map(r => r.x + r.width));
  const y1 = Math.max(...rects.map(r => r.y + r.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/**
 * Peças de desenho de uma marca sobre os retângulos do seu intervalo (de `rangeRects`), em coordenadas da
 * caixa de texto: `[{ type: 'fill' | 'stroke', points, color, alpha, width?, blend?, under? }]`.
 * `under: true` = desenhar antes da tinta (o marca-texto fica atrás das letras).
 * `light`: 'uv' faz a tarja com `uvReveals` ficar translúcida.
 */
export function markStrokes(mark, rects, size, { light = 'normal' } = {}) {
  if (!rects.length) return [];
  const seed = mark.seed || 1;
  const color = mark.color;
  const pen = Math.max(1.2, size * 0.075);
  switch (mark.kind) {
    case 'highlight':
      return rects.map((r, i) => ({
        type: 'fill', under: true, blend: 'multiply', color, alpha: 0.5,
        points: raggedBand(r, { seed, stream: 10 + i * 7, pad: { x: size * 0.12, y: -size * 0.02 }, ragged: size * 0.05, tilt: 0.08 }),
      }));
    case 'redact':
      return rects.map((r, i) => ({
        type: 'fill', color, alpha: light === 'uv' && mark.uvReveals ? 0.35 : 1,
        points: raggedBand(r, { seed, stream: 10 + i * 7, pad: { x: size * 0.1, y: size * 0.04 }, ragged: size * 0.06, tilt: 0.04 }),
      }));
    case 'strike':
      return rects.map((r, i) => {
        const y = r.baseline - size * 0.3;
        return { type: 'stroke', color, alpha: 0.95, width: pen, points: wobblyLine(r.x - size * 0.1, y + (prng(seed, i, 30) * 2 - 1) * size * 0.06, r.x + r.width + size * 0.1, y + (prng(seed, i, 31) * 2 - 1) * size * 0.06, { seed, stream: 32 + i, amp: size * 0.05 }) };
      });
    case 'underline':
      return rects.map((r, i) => {
        const y = r.baseline + size * 0.14;
        return { type: 'stroke', color, alpha: 0.95, width: pen, points: wobblyLine(r.x - size * 0.05, y, r.x + r.width + size * 0.15, y + (prng(seed, i, 40) * 2 - 1) * size * 0.1, { seed, stream: 41 + i, amp: size * 0.05 }) };
      });
    case 'circle': {
      const u = union(rects);
      const padX = size * 0.35;
      const padY = size * 0.3;
      return [{ type: 'stroke', color, alpha: 0.95, width: pen, points: handEllipse(u.x + u.width / 2, u.y + u.height / 2, u.width / 2 + padX, u.height / 2 + padY, { seed, amp: size * 0.04 }) }];
    }
    case 'box': {
      const u = union(rects);
      const p = size * 0.18;
      const x0 = u.x - p;
      const y0 = u.y - p;
      const x1 = u.x + u.width + p;
      const y1 = u.y + u.height + p;
      const over = size * 0.25;
      const amp = size * 0.04;
      // Quatro traços que se cruzam nos cantos, como à mão.
      const sides = [
        [x0 - over, y0, x1 + over * 0.5, y0],
        [x1, y0 - over, x1, y1 + over * 0.5],
        [x1 + over, y1, x0 - over * 0.5, y1],
        [x0, y1 + over, x0, y0 - over * 0.5],
      ];
      return sides.map(([a, b, c, d], i) => ({ type: 'stroke', color, alpha: 0.95, width: pen, points: wobblyLine(a, b, c, d, { seed, stream: 50 + i * 3, amp, n: 6 }) }));
    }
    default:
      return [];
  }
}
