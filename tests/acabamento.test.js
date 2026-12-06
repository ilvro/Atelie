import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camadasDe, aging, silhouette, tape, paper, AGING_PRESETS, AGING_HINTS, AGING_LABELS } from '../src/domain/acabamento/index.js';
import { createHandout, validateHandout } from '../src/domain/handouts.js';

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

test('novas receitas de acabamento estão registradas, nomeadas e geram handouts válidos', () => {
  const novas = ['pergaminho-secular', 'caderno-campo', 'manchado-tinta', 'sangue-borda'];
  for (const preset of Object.keys(AGING_PRESETS)) {
    assert.ok(AGING_LABELS[preset], `receita ${preset} deve ter rótulo legível em português`);
    const doc = createHandout({ name: `Teste ${preset}` });
    const layers = camadasDe({ slug: preset, page, layers: aging(preset, { seed: 5, page }) });
    doc.layers.push(...layers);
    assert.doesNotThrow(() => validateHandout(doc), `receita ${preset} deve validar`);
  }

  for (const preset of novas) {
    assert.ok(AGING_PRESETS[preset], `nova receita ${preset} deve existir`);
  }

  // pergaminho-secular: inclui deckle (cut por último) e hint de textWear 0.25
  const sec = aging('pergaminho-secular', { seed: 7, page });
  assert.equal(sec.at(-1).effect?.type, 'cut');
  assert.equal(AGING_HINTS['pergaminho-secular']?.textWear, 0.25);

  // caderno-campo: amassado forte + dobra central + umidade + sujeira
  const cad = aging('caderno-campo', { seed: 7, page });
  assert.ok(cad.some(l => l.effect?.type === 'crumple'));
  assert.ok(cad.some(l => l.effect?.type === 'fold' && l.effect.params.vertical === 1));
  assert.ok(cad.some(l => l.effect?.type === 'damp'));

  // manchado-tinta: stain escuro e blood de borda em #2a1c12
  const tinta = aging('manchado-tinta', { seed: 7, page });
  assert.ok(tinta.some(l => l.effect?.type === 'stain' && l.effect.params.color === '#2a1c12'));
  assert.ok(tinta.some(l => l.effect?.type === 'blood' && l.effect.params.color === '#2a1c12' && l.effect.params.edge === 'edges'));

  // sangue-borda: blood com edge bottom-right
  const sb = aging('sangue-borda', { seed: 7, page });
  assert.ok(sb.some(l => l.effect?.type === 'blood' && l.effect.params.edge === 'bottom-right'));
});
