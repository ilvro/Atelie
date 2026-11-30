import test from 'node:test';
import assert from 'node:assert/strict';
import { items as aparelhos } from '../scripts/colecao/vectors/aparelhos.js';
import { items as interfaces } from '../scripts/colecao/vectors/interfaces.js';
import { areaDaTela, encaixarTela } from '../src/domain/telas/index.js';
import { createHandout, effectLayer, imageLayer, telaLayer, validateHandout } from '../src/domain/handouts.js';
import { drawEffect, EFFECTS } from '../src/render/handout-effects.js';
import { geometriaRachadura, sorteioFotoDeTela } from '../src/render/efeitos-tela.js';
import { createRng } from '../src/render/handout-effects.js';

test('aparelhos: cada um declara a janela da tela dentro do desenho, sem texto nem URL', () => {
  const lista = aparelhos();
  assert.ok(lista.length >= 12);
  const ids = new Set();
  for (const it of lista) {
    assert.ok(it.id.startsWith('casa-aparelho-'), it.id);
    assert.ok(!ids.has(it.id), `repetido: ${it.id}`);
    ids.add(it.id);
    const t = it.meta?.tela;
    assert.ok(t, `${it.id} sem meta.tela`);
    assert.ok(t.x > 0 && t.y > 0 && t.x + t.w < it.width && t.y + t.h < it.height, `${it.id}: janela fora do desenho`);
    assert.ok(t.raio >= 0 && t.raio <= Math.min(t.w, t.h) / 2);
    assert.ok(!/<text[\s>]|<script|https?:\/\/(?!www\.w3\.org)/i.test(it.svg), it.id);
  }
  for (const cor of ['grafite', 'prata', 'coral']) {
    assert.ok(ids.has(`casa-aparelho-celular-${cor}`) && ids.has(`casa-aparelho-celular-${cor}-capinha`));
  }
  for (const id of ['celular-de-abrir', 'celular-de-teclas', 'notebook', 'monitor-crt-bege', 'tablet', 'pager']) assert.ok(ids.has(`casa-aparelho-${id}`), id);
  // as molduras antigas de celular e monitor também ganharam a janela
  assert.equal(interfaces().filter(i => i.meta?.tela).length, 5);
});

const celular = { id: 'casa-aparelho-celular-grafite', width: 600, height: 1220, meta: { tela: { x: 44, y: 46, w: 512, h: 1128, raio: 70 } } };

test('encaixe: a área da tela segue o tamanho, o ajuste e o giro do aparelho', () => {
  const esticado = imageLayer({ x: 100, y: 50, width: 300, height: 610, image: { src: { library: celular.id } } });
  assert.deepEqual(areaDaTela(esticado, celular), { x: 122, y: 73, width: 256, height: 564, rotation: 0, raio: 35 });

  // contain numa caixa mais larga: o desenho fica no meio, com sobra dos lados
  const contido = imageLayer({ x: 0, y: 0, width: 1200, height: 1220, image: { src: { library: celular.id }, fit: 'contain' } });
  const a = areaDaTela(contido, celular);
  assert.equal(a.x, 300 + 44);
  assert.equal(a.width, 512);

  // girado 90°: o centro da tela gira em torno do centro do aparelho
  const girado = imageLayer({ x: 0, y: 0, width: 600, height: 1220, rotation: 90, image: { src: { library: celular.id } } });
  const g = areaDaTela(girado, celular);
  const centro = [g.x + g.width / 2, g.y + g.height / 2];
  assert.ok(Math.abs(centro[0] - 300) < 0.01 && Math.abs(centro[1] - 610) < 0.01);
  assert.equal(g.rotation, 90);

  assert.throws(() => areaDaTela(esticado, { id: 'x', width: 10, height: 10 }), /não é um aparelho/);
});

test('encaixe: a tela vai para a janela, logo abaixo do aparelho, com a escala proporcional', () => {
  const doc = createHandout({ page: { width: 1240, height: 1754 } });
  const tela = telaLayer({ id: 'l-tela', tela: { tipo: 'conversa', pele: 'tucano' } });
  const fundo = imageLayer({ id: 'l-mesa' });
  const ap = imageLayer({ id: 'l-cel', x: 320, y: 200, width: 600, height: 1220, image: { src: { library: celular.id } } });
  doc.layers = [tela, fundo, ap];
  const novo = encaixarTela(doc, 'l-cel', celular);
  assert.deepEqual(novo.layers.map(l => l.id), ['l-mesa', 'l-tela', 'l-cel']);
  const t = novo.layers[1];
  assert.deepEqual([t.x, t.y, t.width, t.height], [364, 246, 512, 1128]);
  assert.equal(t.tela.escala, Math.round((512 / 720) * 100) / 100);
  assert.equal(doc.layers[0].x, 0, 'não muda o documento recebido');
  assert.doesNotThrow(() => validateHandout(novo));
  assert.throws(() => encaixarTela({ ...doc, layers: [ap] }, 'l-cel', celular), /não tem camada tela/);
});

/** Contexto de mentira que grava tudo o que é desenhado, para comparar dois desenhos. */
function gravador() {
  const log = [];
  const grad = { addColorStop: (...a) => log.push(['stop', ...a]) };
  const ctx = new Proxy({}, {
    get(_, k) {
      if (k === 'log') return log;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a) => { log.push([k, ...a]); return grad; };
      if (k === 'createImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (k === 'roundRect') return (...a) => log.push([k, ...a]);
      return (...a) => log.push([k, ...a.map(v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : typeof v))]);
    },
    set(_, k, v) { log.push(['=', k, typeof v === 'object' ? 'obj' : v]); return true; },
  });
  return ctx;
}

test('efeitos de tela: parâmetros validados e desenho determinístico pela semente', () => {
  for (const tipo of ['tela-rachada', 'foto-de-tela']) {
    const [, , blend, params] = EFFECTS.find(e => e[0] === tipo);
    const doc = createHandout();
    doc.layers = [effectLayer({ blend, effect: { type: tipo, seed: 3, amount: 0.7, params } })];
    assert.doesNotThrow(() => validateHandout(doc));
    const desenho = seed => { const c = gravador(); drawEffect(c, 400, 800, { type: tipo, seed, amount: 0.7, params }, 1); return JSON.stringify(c.log); };
    assert.equal(desenho(3), desenho(3), `${tipo}: mesma semente, mesmo desenho`);
    assert.notEqual(desenho(3), desenho(4), `${tipo}: outra semente, outro desenho`);
  }
  const ruim = (tipo, params) => {
    const doc = createHandout();
    doc.layers = [effectLayer({ effect: { type: tipo, seed: 1, amount: 0.5, params } })];
    return () => validateHandout(doc);
  };
  assert.throws(ruim('tela-rachada', { x: 2 }), /params\.x/);
  assert.throws(ruim('tela-rachada', { raios: 100 }), /params\.raios/);
  assert.throws(ruim('foto-de-tela', { dedo: 'meio' }), /params\.dedo/);
  assert.throws(ruim('foto-de-tela', { fundo: 'preto' }), /params\.fundo/);
});

test('tela rachada: os raios partem do impacto e crescem com a intensidade', () => {
  const g = (amt) => geometriaRachadura(1000, 2000, amt, { x: 0.25, y: 0.75, raios: 12 }, createRng(9), 1);
  const forte = g(1);
  assert.deepEqual(forte.centro, [250, 1500]);
  for (const r of forte.raios) assert.deepEqual(r.pts[0], [250, 1500]);
  const tamanho = geo => geo.raios.reduce((s, r) => s + r.pts.length, 0);
  assert.ok(tamanho(forte) > tamanho(g(0.2)));
  assert.equal(forte.raios.length, 12);
});

test('foto da tela: o dedo respeita o pedido', () => {
  assert.equal(sorteioFotoDeTela({ dedo: false }, createRng(1)).dedoCanto, null);
  assert.equal(sorteioFotoDeTela({ dedo: 'superior-direito' }, createRng(1)).dedoCanto, 'superior-direito');
  assert.match(sorteioFotoDeTela({}, createRng(1)).dedoCanto, /^inferior-/);
});
