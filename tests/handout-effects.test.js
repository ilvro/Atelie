import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, drawEffect, drawCutMask } from '../src/render/handout-effects.js';
import { createHandout, effectLayer, validateHandout } from '../src/domain/handouts.js';

test('handout effects: EFFECTS table has all 11 types with valid defaults', () => {
  const expectedTypes = ['crumple', 'fold', 'stain', 'burn', 'tear', 'damp', 'fade', 'blood', 'grain', 'tela-rachada', 'foto-de-tela'];
  assert.equal(EFFECTS.length, 11, 'Should have exactly 11 effects');

  const registeredTypes = EFFECTS.map(e => e[0]);
  assert.deepEqual(registeredTypes.sort(), expectedTypes.sort(), 'All expected types must be registered');

  // Verify each effect passes validateHandout with its default params
  for (const [type, name, initialBlend, defaultParams] of EFFECTS) {
    const doc = createHandout();
    const effLayer = effectLayer({
      name,
      blend: initialBlend,
      effect: {
        type,
        seed: 1,
        amount: 0.5,
        params: defaultParams,
      },
    });

    doc.layers.push(effLayer);
    assert.doesNotThrow(() => validateHandout(doc), `Default parameters for effect '${type}' must pass validateHandout`);
  }
});

test('handout effects: pure deterministic PRNG and cut mask behavior', () => {
  // Test cut mask for burn and tear with amount 0 keeps everything
  const mockCtx = {
    save() {},
    restore() {},
    fillRect() {},
    beginPath() {},
    closePath() {},
    fill() {},
    moveTo() {},
    lineTo() {},
    fillStyle: '',
    globalCompositeOperation: '',
  };

  // With amount: 0, drawCutMask should run without error and not clear
  assert.doesNotThrow(() => {
    drawCutMask(mockCtx, 800, 600, { type: 'burn', seed: 7, amount: 0, params: { depth: 0.08 } }, 1);
    drawCutMask(mockCtx, 800, 600, { type: 'tear', seed: 7, amount: 0, params: { side: 'bottom', depth: 0.04 } }, 1);
  });
});

function makeRecording2dCtx() {
  const ops = [];
  const makeGrad = (kind, args) => {
    const stops = [];
    return {
      kind,
      args,
      stops,
      addColorStop(o, c) { stops.push([o, c]); },
    };
  };
  const ctx = {
    ops,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save() { ops.push(['save']); },
    restore() { ops.push(['restore']); },
    clearRect(x, y, w, h) { ops.push(['clearRect', x, y, w, h]); },
    fillRect(x, y, w, h) { ops.push(['fillRect', Math.round(x), Math.round(y), Math.round(w), Math.round(h)]); },
    beginPath() { ops.push(['beginPath']); },
    closePath() { ops.push(['closePath']); },
    moveTo(x, y) { ops.push(['moveTo', Math.round(x), Math.round(y)]); },
    lineTo(x, y) { ops.push(['lineTo', Math.round(x), Math.round(y)]); },
    quadraticCurveTo(cx, cy, x, y) { ops.push(['qCurve', Math.round(cx), Math.round(cy), Math.round(x), Math.round(y)]); },
    arc(x, y, r) { ops.push(['arc', Math.round(x), Math.round(y), Math.round(r)]); },
    fill() { ops.push(['fill', typeof ctx.fillStyle === 'string' ? ctx.fillStyle : ctx.fillStyle?.kind]); },
    stroke() { ops.push(['stroke', typeof ctx.strokeStyle === 'string' ? ctx.strokeStyle : ctx.strokeStyle?.kind]); },
    createLinearGradient(...args) { return makeGrad('linear', args); },
    createRadialGradient(...args) { return makeGrad('radial', args); },
  };
  return ctx;
}

test('handout effects: enhanced crumple, fold, stain, damp and edge blood are deterministic and rich', () => {
  const cases = [
    { type: 'crumple', seed: 11, amount: 0.7, params: { creases: 14 } },
    { type: 'fold', seed: 12, amount: 0.6, params: { horizontal: 1, vertical: 1, jitter: 0.02 } },
    { type: 'stain', seed: 13, amount: 0.6, params: { count: 4, color: '#7a4a1e' } },
    { type: 'damp', seed: 14, amount: 0.6, params: { color: '#8a7a5a' } },
    { type: 'blood', seed: 15, amount: 0.8, params: { drops: 10, smear: true, color: '#6e0b0b' } },
    { type: 'blood', seed: 16, amount: 0.8, params: { drops: 10, smear: true, edge: 'bottom-right', color: '#5e0808' } },
    { type: 'blood', seed: 17, amount: 0.7, params: { drops: 8, smear: false, edge: 'bottom-left', color: '#5e0808' } },
    { type: 'blood', seed: 18, amount: 0.7, params: { drops: 8, smear: false, edge: 'bottom', color: '#5e0808' } },
    { type: 'blood', seed: 19, amount: 0.7, params: { drops: 8, smear: false, edge: 'edges', color: '#2a1c12' } },
  ];

  for (const eff of cases) {
    const a = makeRecording2dCtx();
    const b = makeRecording2dCtx();
    drawEffect(a, 600, 800, eff, 1);
    drawEffect(b, 600, 800, eff, 1);
    assert.deepEqual(a.ops, b.ops, `effect ${eff.type} (${eff.params.edge || 'default'}) must be 100% deterministic`);
    assert.ok(a.ops.length > 20, `effect ${eff.type} must emit rich drawing operations`);
  }

  // Crumple uses directional facets (linear gradients) + paired shadow/highlight strokes
  const crumpleCtx = makeRecording2dCtx();
  drawEffect(crumpleCtx, 400, 600, { type: 'crumple', seed: 5, amount: 0.7, params: { creases: 10 } }, 1);
  assert.ok(crumpleCtx.ops.some(o => o[0] === 'fill' && o[1] === 'linear'), 'crumple draws shaded facets');
  assert.ok(crumpleCtx.ops.some(o => o[0] === 'stroke' && String(o[1]).startsWith('rgba(255, 255, 255')), 'crumple draws light ridges');
  assert.ok(crumpleCtx.ops.some(o => o[0] === 'stroke' && String(o[1]).startsWith('rgba(0, 0, 0')), 'crumple draws dark creases');

  // Fold draws light worn-fiber ridge alongside dark crease
  const foldCtx = makeRecording2dCtx();
  drawEffect(foldCtx, 400, 600, { type: 'fold', seed: 3, amount: 0.6, params: { horizontal: 1, vertical: 1 } }, 1);
  assert.ok(foldCtx.ops.some(o => o[0] === 'stroke' && String(o[1]).startsWith('rgba(255, 253, 248')), 'fold draws worn light fiber line');

  // Stain & damp use smooth quadratic curves (organic blobs, not plain arcs)
  const stainCtx = makeRecording2dCtx();
  drawEffect(stainCtx, 400, 600, { type: 'stain', seed: 9, amount: 0.6, params: { count: 3 } }, 1);
  assert.ok(stainCtx.ops.some(o => o[0] === 'qCurve'), 'stain traces organic quadratic curves');

  const dampCtx = makeRecording2dCtx();
  drawEffect(dampCtx, 400, 600, { type: 'damp', seed: 9, amount: 0.6, params: { color: '#8a7a5a' } }, 1);
  assert.ok(dampCtx.ops.some(o => o[0] === 'qCurve'), 'damp traces organic quadratic curves');

  // Edge blood 'bottom-right' places large pool curves in the bottom-right quadrant
  const edgeBloodCtx = makeRecording2dCtx();
  drawEffect(edgeBloodCtx, 400, 600, { type: 'blood', seed: 21, amount: 0.85, params: { drops: 6, smear: false, edge: 'bottom-right' } }, 1);
  const brCurves = edgeBloodCtx.ops.filter(o => o[0] === 'qCurve' && o[3] > 240 && o[4] > 360);
  assert.ok(brCurves.length > 20, 'bottom-right edge blood anchors organic stain in bottom-right region');
});

