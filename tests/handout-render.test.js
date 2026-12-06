import test from 'node:test';
import assert from 'node:assert/strict';
import { cssFilter, applyAdjustPixels, applyRemoveLightBg, blendChannel } from '../src/domain/handout-pixels.js';
import { fitRect, clipGroups, visibleIn } from '../src/render/handout-render.js';
import { createHandout, imageLayer, validateHandout } from '../src/domain/handouts.js';

test('cssFilter produces empty string for defaults and proper CSS filter tokens with scale', () => {
  assert.equal(cssFilter({}), '');
  assert.equal(cssFilter(), '');

  const filter = cssFilter({ grayscale: 1, brightness: 0.2, hue: 30, blur: 4 }, 0.5);
  assert.ok(filter.includes('grayscale(1)'), 'must include grayscale(1)');
  assert.ok(filter.includes('brightness(1.2)'), 'must include brightness(1.2)');
  assert.ok(filter.includes('hue-rotate(30deg)'), 'must include hue-rotate(30deg)');
  assert.ok(filter.includes('blur(2px)'), 'must include blur(2px)');
});

test('applyAdjustPixels applies grayscale, invert, and curve to RGBA bytes', () => {
  // 1. Grayscale
  const red = new Uint8Array([255, 0, 0, 255]);
  applyAdjustPixels(red, { grayscale: 1 });
  assert.equal(red[0], red[1]);
  assert.equal(red[1], red[2]);
  assert.equal(red[0], 54); // Math.round(0.2126 * 255) === 54
  assert.equal(red[3], 255); // Alpha preserved

  // 2. Invert
  const bytes = new Uint8Array([10, 20, 30, 128]);
  applyAdjustPixels(bytes, { invert: true });
  assert.deepEqual(Array.from(bytes), [245, 235, 225, 128]);

  // 3. Curve
  const mid = new Uint8Array([128, 128, 128, 255]);
  applyAdjustPixels(mid, { curve: [[0, 0], [128, 200], [255, 255]] });
  assert.equal(mid[0], 200);
  assert.equal(mid[1], 200);
  assert.equal(mid[2], 200);
});

test('blendChannel matches standard separable blend formulas', () => {
  assert.equal(blendChannel('multiply', 0.5, 0.5), 0.25);
  assert.equal(blendChannel('screen', 0.5, 0.5), 0.75);
  assert.equal(blendChannel('linear-burn', 0.3, 0.4), 0);
  assert.equal(blendChannel('overlay', 0.25, 0.5), 0.25);
});

test('fitRect computes correct source and destination coordinates for contain, cover, and stretch', () => {
  const box = { width: 100, height: 100 };

  // contain: 200x100 into 100x100 draws 100x50 centered
  const contain = fitRect(200, 100, box, 'contain');
  assert.equal(contain.dw, 100);
  assert.equal(contain.dh, 50);
  assert.equal(contain.dx, -50);
  assert.equal(contain.dy, -25);
  assert.equal(contain.sw, 200);
  assert.equal(contain.sh, 100);

  // cover: uses central 100x100 region of 200x100 image
  const cover = fitRect(200, 100, box, 'cover');
  assert.equal(cover.dw, 100);
  assert.equal(cover.dh, 100);
  assert.equal(cover.dx, -50);
  assert.equal(cover.dy, -50);
  assert.equal(cover.sw, 100);
  assert.equal(cover.sh, 100);
  assert.equal(cover.sx, 50); // Centered crop
  assert.equal(cover.sy, 0);

  // stretch: 100x100 destination with entire 200x100 source
  const stretch = fitRect(200, 100, box, 'stretch');
  assert.equal(stretch.dw, 100);
  assert.equal(stretch.dh, 100);
  assert.equal(stretch.dx, -50);
  assert.equal(stretch.dy, -50);
  assert.equal(stretch.sx, 0);
  assert.equal(stretch.sy, 0);
  assert.equal(stretch.sw, 200);
  assert.equal(stretch.sh, 100);
});

test('clipGroups organizes clipping groups according to base and clipped rules', () => {
  const A = { id: 'A', visible: true, clip: false, light: 'both' };
  const B = { id: 'B', visible: true, clip: true, light: 'both' };
  const C = { id: 'C', visible: true, clip: true, light: 'both' };
  const D = { id: 'D', visible: true, clip: false, light: 'both' };
  const E = { id: 'E', visible: false, clip: true, light: 'both' };

  const groups = clipGroups([A, B, C, D, E], 'normal');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].base.id, 'A');
  assert.deepEqual(groups[0].clipped.map(l => l.id), ['B', 'C']);
  assert.equal(groups[1].base.id, 'D');
  assert.deepEqual(groups[1].clipped.map(l => l.id), []);

  // When A is invisible, B becomes base of first group
  const A_inv = { ...A, visible: false };
  const groups2 = clipGroups([A_inv, B, C, D, E], 'normal');
  assert.equal(groups2.length, 2);
  assert.equal(groups2[0].base.id, 'B');
  assert.deepEqual(groups2[0].clipped.map(l => l.id), ['C']);
  assert.equal(groups2[1].base.id, 'D');

  // Under UV light, 'both' layers are grouped first and 'uv' layers afterwards
  const both1 = { id: 'both1', visible: true, clip: false, light: 'both' };
  const uvMiddle = { id: 'uvMiddle', visible: true, clip: false, light: 'uv' };
  const both2 = { id: 'both2', visible: true, clip: false, light: 'both' };
  const normalLayer = { id: 'normalLayer', visible: true, clip: false, light: 'normal' };

  const uvGroups = clipGroups([both1, uvMiddle, both2, normalLayer], 'uv');
  assert.equal(uvGroups.length, 3);
  assert.equal(uvGroups[0].base.id, 'both1');
  assert.equal(uvGroups[1].base.id, 'both2');
  assert.equal(uvGroups[2].base.id, 'uvMiddle');
});

test('visibleIn correctly respects visibility and light modes', () => {
  const invisible = { visible: false, light: 'both' };
  assert.equal(visibleIn(invisible, 'normal'), false);
  assert.equal(visibleIn(invisible, 'uv'), false);

  const both = { visible: true, light: 'both' };
  assert.equal(visibleIn(both, 'normal'), true);
  assert.equal(visibleIn(both, 'uv'), true);

  const normalOnly = { visible: true, light: 'normal' };
  assert.equal(visibleIn(normalOnly, 'normal'), true);
  assert.equal(visibleIn(normalOnly, 'uv'), false);

  const uvOnly = { visible: true, light: 'uv' };
  assert.equal(visibleIn(uvOnly, 'normal'), false);
  assert.equal(visibleIn(uvOnly, 'uv'), true);
});


function recordingContext() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop === 'calls') return calls;
      if (prop in target) return target[prop];
      return (...args) => { calls.push([String(prop), ...args]); };
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  return ctx;
}

test('empty photo boxes: nothing is drawn by default, the editor stage gets a discreet placeholder, never a checkerboard', async () => {
  const { drawLayer } = await import('../src/render/handout-render.js');
  const layer = { id: 'f', kind: 'image', x: 0, y: 0, width: 200, height: 100, rotation: 0, opacity: 1, image: { src: null, fit: 'cover' } };

  const none = recordingContext();
  drawLayer(none, layer, 1);
  assert.equal(none.calls.some(([name]) => ['fillRect', 'strokeRect', 'fillText'].includes(name)), false, 'default draws nothing');

  const explicit = recordingContext();
  drawLayer(explicit, layer, 1, new Map(), [], [], { emptyImage: 'none' });
  assert.equal(explicit.calls.some(([name]) => ['fillRect', 'strokeRect', 'fillText'].includes(name)), false);

  const placeholder = recordingContext();
  drawLayer(placeholder, layer, 1, new Map(), [], [], { emptyImage: 'placeholder' });
  assert.ok(placeholder.calls.some(([name]) => name === 'strokeRect'), 'dashed frame');
  assert.ok(placeholder.calls.some(([name, text]) => name === 'fillText' && /Solte uma foto/.test(text)), 'hint text');
  const squares = placeholder.calls.filter(([name]) => name === 'fillRect');
  assert.equal(squares.length, 1, 'one soft fill, not a checkerboard of cells');
});

test('applyRemoveLightBg: white/light paper becomes transparent while dark and colored inks stay opaque', () => {
  const pixels = new Uint8ClampedArray([
    255, 255, 255, 255, // 0: pure white background -> alpha 0
    244, 238, 224, 255, // 1: scanned cream paper -> alpha 0
    205, 205, 205, 255, // 2: mid-light gray -> smooth partial alpha
    15, 15, 15, 255,    // 3: black ink -> stays 255
    210, 28, 28, 255,   // 4: red ink -> stays 255
    35, 85, 200, 255,   // 5: blue ink -> stays 255
    135, 88, 48, 255,   // 6: sepia ink -> stays 255
    240, 120, 120, 255, // 7: light red/pink ink (high chroma) -> stays 255
    10, 10, 10, 0,      // 8: already transparent -> stays 0
  ]);

  applyRemoveLightBg(pixels);

  assert.equal(pixels[0 * 4 + 3], 0, 'pure white becomes fully transparent');
  assert.equal(pixels[1 * 4 + 3], 0, 'light cream paper becomes fully transparent');
  assert.ok(pixels[2 * 4 + 3] > 20 && pixels[2 * 4 + 3] < 235, `mid-light gray has smooth transition alpha (${pixels[2 * 4 + 3]})`);
  assert.equal(pixels[3 * 4 + 3], 255, 'black ink stays opaque');
  assert.equal(pixels[4 * 4 + 3], 255, 'red ink stays opaque');
  assert.equal(pixels[5 * 4 + 3], 255, 'blue ink stays opaque');
  assert.equal(pixels[6 * 4 + 3], 255, 'sepia ink stays opaque');
  assert.equal(pixels[7 * 4 + 3], 255, 'light saturated red ink stays opaque');
  assert.equal(pixels[8 * 4 + 3], 0, 'already transparent pixel stays transparent');

  // Also works through applyAdjustPixels
  const viaAdjust = new Uint8ClampedArray([250, 250, 250, 255, 20, 20, 20, 255]);
  applyAdjustPixels(viaAdjust, { removeLightBg: true });
  assert.equal(viaAdjust[3], 0);
  assert.equal(viaAdjust[7], 255);
});

test('validateHandout accepts removeLightBg boolean, keeps backward compatibility when omitted, rejects non-boolean', () => {
  const doc = createHandout();
  const imgWithFlag = imageLayer({ image: { filter: { removeLightBg: true } } });
  doc.layers.push(imgWithFlag);
  assert.doesNotThrow(() => validateHandout(doc));

  // Old handout without removeLightBg property in filter
  const legacy = structuredClone(doc);
  delete legacy.layers[1].image.filter.removeLightBg;
  assert.doesNotThrow(() => validateHandout(legacy));

  // Invalid type rejected
  const invalid = structuredClone(doc);
  invalid.layers[1].image.filter.removeLightBg = 'yes';
  assert.throws(() => validateHandout(invalid), /removeLightBg/);
});
