import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camadasDe, aging, silhouette, tape, paper } from '../src/domain/acabamento/index.js';

const page = { width: 1240, height: 1754 };

test('camadasDe converte peças de spec em camadas de handout válidas', () => {
  const layers = camadasDe({ slug: 'x', page, layers: [paper('casa-papel-oficio-creme-novo', page), tape('topo', { x: 0, y: 0, width: 500, height: 500 }), ...aging('queimado', { seed: 3, page })] });
  assert.ok(layers.length >= 4);
  assert.equal(layers[0].kind, 'image');
  assert.equal(layers[0].width, page.width);
  assert.equal(layers[0].id, 'l-1-x');
  assert.equal(new Set(layers.map(l => l.id)).size, layers.length);
  assert.equal(layers.at(-1).effect.type, 'cut');
});

test('camadasDe é determinística e usa a página dada quando a spec não tem uma', () => {
  const spec = { layers: [silhouette('picote', { seed: 2, page })] };
  assert.deepEqual(camadasDe(spec, page), camadasDe(spec, page));
  assert.equal(camadasDe(spec, page)[0].id, 'l-1-doc');
});
