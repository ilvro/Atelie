import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { layoutText, rangeRects, spacedMeasure } from '../src/domain/handout-text-layout.js';
import { adjustMarks, findExcerpt, makeMark, markStrokes, marksError } from '../src/domain/text-marks.js';
import { createHandout, textLayer, addLayer, setField, updateLayer, fillFields, validateHandout } from '../src/domain/handouts.js';
import { drawTextLayer, clearTextLayoutCache } from '../src/render/handout-text.js';
import { marcarTrechos } from '../src/domain/acabamento/marcas.js';

const measure = (t, px) => t.length * px * 0.5;
const mw = spacedMeasure(measure, 0);

test('rangeRects: um trecho numa linha cobre só as letras dele', () => {
  const lay = layoutText('um dois tres', { measure, width: 400, height: 100, size: 20 });
  const [r] = rangeRects(lay, 3, 7, mw); // "dois"
  assert.equal(r.line, 0);
  assert.equal(r.x, 30);
  assert.equal(r.width, 40);
  assert.ok(r.y < lay.lines[0].y && r.y + r.height > lay.lines[0].y);
  const [parcial] = rangeRects(lay, 4, 6, mw); // "oi"
  assert.equal(parcial.x, 40);
  assert.equal(parcial.width, 20);
});

test('rangeRects: o trecho que quebra a linha vira dois retângulos, e as quebras do conteúdo contam', () => {
  const lay = layoutText('um dois tres quatro', { measure, width: 80, height: 200, size: 20 });
  assert.deepEqual(lay.lines.map(l => l.text), ['um dois', 'tres', 'quatro']);
  const rs = rangeRects(lay, 3, 12, mw); // "dois tres"
  assert.deepEqual(rs.map(r => r.line), [0, 1]);
  assert.equal(rs[1].x, 0);
  assert.equal(rs[1].width, 40);
  const comQuebra = layoutText('a\r\nbb cc', { measure, width: 400, height: 100, size: 20 });
  const [cc] = rangeRects(comQuebra, 6, 8, mw);
  assert.equal(cc.line, 1);
  assert.equal(cc.x, 30);
});

test('adjustMarks: as marcas andam com o texto, esticam por dentro e somem sem trecho', () => {
  const m = [{ start: 4, end: 8, kind: 'highlight' }]; // "dois" em "um, dois e tres"
  const antes = 'um, dois e tres';
  assert.deepEqual(adjustMarks(m, antes, 'XX um, dois e tres').map(x => [x.start, x.end]), [[7, 11]]);
  assert.deepEqual(adjustMarks(m, antes, 'um, dois! e tres').map(x => [x.start, x.end]), [[4, 8]], 'digitar logo depois não estica');
  assert.deepEqual(adjustMarks(m, antes, 'um, doXXis e tres').map(x => [x.start, x.end]), [[4, 10]], 'dentro estica');
  assert.deepEqual(adjustMarks(m, antes, 'um, três e tres').map(x => [x.start, x.end]), [[4, 8]], 'trocar a palavra mantém a marca nela');
  assert.deepEqual(adjustMarks(m, antes, 'um,  e tres'), []);
});

test('updateLayer e fillFields ajustam as marcas; a validação recusa intervalo fora do texto', () => {
  let h = createHandout({ name: 'x' });
  const t = textLayer({ text: { content: 'Rua Hanover, 12' } });
  h = setField(addLayer(h, t), t.id, 'Endereço');
  h = updateLayer(h, t.id, { text: { marks: [makeMark({ start: 4, end: 11, kind: 'highlight', seed: 3 })] } });
  validateHandout(h);
  const a = updateLayer(h, t.id, { text: { content: 'A Rua Hanover, 12' } });
  assert.deepEqual([a.layers.at(-1).text.marks[0].start, a.layers.at(-1).text.marks[0].end], [6, 13]);
  const b = fillFields(h, { [t.id]: 'Rua Hanover' });
  assert.equal(b.layers.at(-1).text.marks[0].end, 11);
  const ruim = structuredClone(h);
  ruim.layers.at(-1).text.marks[0].end = 99;
  assert.throws(() => validateHandout(ruim), /marks/);
  assert.match(marksError([{ start: 0, end: 1, kind: 'glitter', color: '#000000', seed: 1 }], 5), /kind/);
});

test('findExcerpt: sem caixa nem acento, e a enésima ocorrência', () => {
  assert.deepEqual(findExcerpt('A Praça e a praca', 'praca'), { start: 2, end: 7 });
  assert.deepEqual(findExcerpt('Rua Hanover', 'Hanover'), { start: 4, end: 11 });
  assert.deepEqual(findExcerpt('A Praça e a praca', 'praca', 2), { start: 12, end: 17 });
  assert.equal(findExcerpt('abc', 'x'), null);
});

test('markStrokes: marca-texto vai por trás e é uma faixa por linha; círculo envolve tudo; tarja clareia na UV só com uvReveals', () => {
  const rects = [{ x: 10, y: 0, width: 100, height: 20, baseline: 16 }, { x: 0, y: 25, width: 50, height: 20, baseline: 41 }];
  const hl = markStrokes(makeMark({ start: 0, end: 1, kind: 'highlight', seed: 1 }), rects, 20);
  assert.equal(hl.length, 2);
  assert.ok(hl.every(p => p.under && p.type === 'fill' && p.blend === 'multiply'));
  const [circ] = markStrokes(makeMark({ start: 0, end: 1, kind: 'circle', seed: 1 }), rects, 20);
  const xs = circ.points.map(p => p[0]);
  assert.ok(Math.min(...xs) < 0 && Math.max(...xs) > 110);
  const tarja = makeMark({ start: 0, end: 1, kind: 'redact', seed: 1, uvReveals: true });
  assert.equal(markStrokes(tarja, rects, 20)[0].alpha, 1);
  assert.equal(markStrokes(tarja, rects, 20, { light: 'uv' })[0].alpha, 0.35);
  assert.deepEqual(markStrokes(tarja, rects, 20), markStrokes(tarja, rects, 20));
});

/** Contexto de canvas que só grava as chamadas, para comparar desenhos no Node. */
function gravador() {
  const log = [];
  const ctx = new Proxy({ globalAlpha: 1, font: '' }, {
    get(alvo, k) {
      if (k in alvo) return alvo[k];
      if (k === 'measureText') return t => ({ width: String(t).length * 10 });
      if (k === 'log') return log;
      return (...a) => { log.push(`${String(k)}(${a.map(v => (typeof v === 'number' ? v.toFixed(2) : String(v))).join(',')})`); };
    },
    set(alvo, k, v) { alvo[k] = v; log.push(`${String(k)}=${v}`); return true; },
  });
  return ctx;
}
const hash = ctx => createHash('sha1').update(ctx.log.join('\n')).digest('hex');

test('desenho determinístico pela semente: mesma marca, mesmo desenho; outra semente, outro', () => {
  const camada = semente => textLayer({ width: 600, height: 200, text: { content: 'Encontre-me na Rua Hanover', marks: [makeMark({ start: 15, end: 26, kind: 'highlight', seed: semente }), makeMark({ start: 0, end: 10, kind: 'circle', seed: semente })] } });
  const desenhar = l => { clearTextLayoutCache(); const c = gravador(); drawTextLayer(c, l, 1); return c; };
  const a = desenhar(camada(5));
  assert.equal(hash(a), hash(desenhar(camada(5))));
  assert.notEqual(hash(a), hash(desenhar(camada(6))));
  const linhas = a.log;
  const primeiraLetra = linhas.findIndex(l => l.startsWith('fillText'));
  const multiply = linhas.findIndex(l => l === 'globalCompositeOperation=multiply');
  assert.ok(multiply >= 0 && multiply < primeiraLetra, 'o marca-texto vem antes da tinta');
  assert.ok(linhas.lastIndexOf('stroke()') > primeiraLetra, 'o círculo vem depois');
});

test('marcarTrechos: procura no campo pedido, remove por trecho e limpa tudo', () => {
  let h = createHandout({ name: 'x' });
  const a = textLayer({ name: 'A', text: { content: 'nome: Ana' } });
  const b = textLayer({ name: 'B', text: { content: 'Ana viu Ana' } });
  h = setField(setField(addLayer(addLayer(h, a), b), a.id, 'Nome'), b.id, 'Relato');
  const r = marcarTrechos(h, [{ trecho: 'Ana', campo: 'Relato', ocorrencia: 2, tipo: 'circulo' }, { trecho: 'Ana', tipo: 'sublinhado', cor: 'azul' }]);
  const [ma, mb] = [r.handout.layers.find(l => l.name === 'A'), r.handout.layers.find(l => l.name === 'B')];
  assert.deepEqual([mb.text.marks[0].start, mb.text.marks[0].kind], [8, 'circle']);
  assert.equal(ma.text.marks[0].color, '#1f3a8a');
  validateHandout(r.handout);
  const sem = marcarTrechos(r.handout, [{ trecho: 'viu Ana', campo: 'Relato', remover: true }]);
  assert.equal(sem.removidas, 1);
  assert.equal(marcarTrechos(r.handout, [], { limpar: true }).removidas, 2);
  assert.throws(() => marcarTrechos(h, [{ trecho: 'Ana', tipo: 'neon' }]), /marca-texto/);
});
