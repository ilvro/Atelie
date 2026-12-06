import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutText, inkJitter } from '../src/domain/handout-text-layout.js';
import { createHandoutFonts } from '../src/data/handout-fonts.js';

const measure = (t, px) => t.length * px * 0.5;

test('handout text layout: wrapping in area vs point', () => {
  // 1. "um dois três" em largura 100, size 20, area: quebra em linhas que cabem em 100; point mantém uma linha.
  const resArea = layoutText('um dois três', {
    measure,
    width: 100,
    height: 200,
    size: 20,
    box: 'area',
  });
  assert.equal(resArea.lines.length, 2);
  assert.equal(resArea.lines[0].text, 'um dois');
  assert.equal(resArea.lines[1].text, 'três');
  for (const line of resArea.lines) {
    assert.ok(line.width <= 100, `line width ${line.width} should be <= 100`);
  }

  const resPoint = layoutText('um dois três', {
    measure,
    width: 100,
    height: 200,
    size: 20,
    box: 'point',
  });
  assert.equal(resPoint.lines.length, 1);
  assert.equal(resPoint.lines[0].text, 'um dois três');
});

test('handout text layout: alignment center and right', () => {
  // 2. align: 'center' em largura 200: x da linha = (200 − largura) / 2. right: termina em 200.
  const resCenter = layoutText('um dois', {
    measure,
    width: 200,
    height: 100,
    size: 20,
    align: 'center',
  });
  const lineC = resCenter.lines[0];
  assert.equal(lineC.x, (200 - lineC.width) / 2);

  const resRight = layoutText('um dois', {
    measure,
    width: 200,
    height: 100,
    size: 20,
    align: 'right',
  });
  const lineR = resRight.lines[0];
  assert.equal(lineR.x, 200 - lineR.width);
  assert.equal(lineR.x + lineR.width, 200);
});

test('handout text layout: justify alignment', () => {
  // 3. justify com três linhas num parágrafo: as duas primeiras têm largura final 200 (± 0,5) e a última não.
  const text3 = 'alpha bravo charlie delta echo foxtrot golf hotel';
  const res = layoutText(text3, {
    measure,
    width: 200,
    height: 200,
    size: 20,
    box: 'area',
    align: 'justify',
  });
  assert.equal(res.lines.length, 3);
  assert.ok(Math.abs(res.lines[0].width - 200) <= 0.5, `line 0 width ${res.lines[0].width} should be 200`);
  assert.ok(Math.abs(res.lines[1].width - 200) <= 0.5, `line 1 width ${res.lines[1].width} should be 200`);
  assert.ok(res.lines[2].width < 200, `last line width ${res.lines[2].width} should be < 200`);
  assert.equal(res.lines[2].x, 0);
});

test('handout text layout: fit shrink', () => {
  // 4. fit: 'shrink' com texto longo em altura 60: size final < inicial, a altura das linhas ≤ 60; texto impossível dá overflow: true e size === minSize.
  const longText = 'linha um\nlinha dois\nlinha tres\nlinha quatro\nlinha cinco';
  const resShrink = layoutText(longText, {
    measure,
    width: 200,
    height: 60,
    size: 20,
    lineHeight: 1.25,
    fit: 'shrink',
    minSize: 6,
  });
  assert.ok(resShrink.size < 20, `shrunk size ${resShrink.size} should be < 20`);
  assert.ok(resShrink.height <= 60.01, `height ${resShrink.height} should be <= 60`);
  assert.equal(resShrink.overflow, false);

  const impossibleText = Array.from({ length: 60 }, (_, i) => `linha ${i}`).join('\n');
  const resOverflow = layoutText(impossibleText, {
    measure,
    width: 200,
    height: 60,
    size: 20,
    lineHeight: 1.25,
    fit: 'shrink',
    minSize: 8,
  });
  assert.equal(resOverflow.overflow, true);
  assert.equal(resOverflow.size, 8);
});

test('handout text layout: vertical alignment bottom', () => {
  // 5. valign: 'bottom': a última linha de base fica em height − size × (lineHeight − 0.8) (± 1).
  const resBottom = layoutText('primeira\nsegunda', {
    measure,
    width: 200,
    height: 150,
    size: 20,
    lineHeight: 1.25,
    valign: 'bottom',
  });
  const lastLine = resBottom.lines.at(-1);
  const expectedY = 150 - 20 * (1.25 - 0.8);
  assert.ok(Math.abs(lastLine.y - expectedY) <= 1, `last line baseline ${lastLine.y} should be ~${expectedY}`);
});

test('handout text layout: ink jitter determinism and styles', () => {
  // 6. inkJitter('typewriter', …) é idêntico em duas chamadas iguais e diferente para index diferente; clean é neutro; com wear: 0 todos os estilos são neutros, exceto o ângulo do stamp, que também zera.
  const j1 = inkJitter('typewriter', { seed: 10, index: 1, size: 20, wear: 0.8 });
  const j2 = inkJitter('typewriter', { seed: 10, index: 1, size: 20, wear: 0.8 });
  const j3 = inkJitter('typewriter', { seed: 10, index: 2, size: 20, wear: 0.8 });
  assert.deepEqual(j1, j2);
  assert.notDeepEqual(j1, j3);

  const cleanJ = inkJitter('clean', { seed: 10, index: 1, size: 20, wear: 1 });
  assert.deepEqual(cleanJ, { dx: 0, dy: 0, rotate: 0, scale: 1, alpha: 1, ghost: null });

  for (const style of ['clean', 'typewriter', 'handwriting', 'stamp']) {
    const neutral = inkJitter(style, { seed: 10, index: 5, size: 20, wear: 0 });
    assert.deepEqual(neutral, { dx: 0, dy: 0, rotate: 0, scale: 1, alpha: 1, ghost: null });
  }

  // Stamp rotation is seed-based and identical across indices
  const s1 = inkJitter('stamp', { seed: 42, index: 0, size: 20, wear: 0.5 });
  const s2 = inkJitter('stamp', { seed: 42, index: 9, size: 20, wear: 0.5 });
  assert.equal(s1.rotate, s2.rotate);
});

test('handout text layout: letter spacing', () => {
  // 7. letterSpacing: 100 aumenta a largura de "abcd" em 4 × size × 0,1.
  const resNoSpacing = layoutText('abcd', {
    measure,
    width: 200,
    height: 100,
    size: 20,
    letterSpacing: 0,
  });
  const resWithSpacing = layoutText('abcd', {
    measure,
    width: 200,
    height: 100,
    size: 20,
    letterSpacing: 100,
  });
  const diff = resWithSpacing.lines[0].width - resNoSpacing.lines[0].width;
  const expectedDiff = 4 * 20 * 0.1;
  assert.ok(Math.abs(diff - expectedDiff) < 1e-6, `difference ${diff} should match ${expectedDiff}`);
});

test('handout fonts: loader behavior', async () => {
  const fonts = createHandoutFonts();
  // System font resolves true immediately
  const systemRes = await fonts.load({ family: 'IM Fell English' });
  assert.equal(systemRes, true);

  // In Node environment without FontFace/document, library font resolves true safely
  const libRes = await fonts.load({ family: 'CustomFont', library: 'font-123', weight: 400 });
  assert.equal(libRes, true);
});


function recordingContext() {
  const calls = [];
  const ctx = {
    calls,
    globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    measureText: (t) => ({ width: t.length * 8 }),
    fillRect(x, y, w, h) { calls.push(['fillRect', ctx.fillStyle, ctx.globalAlpha, x, y, w, h]); },
    fillText(t) { calls.push(['fillText', t]); },
  };
  return ctx;
}

test('text highlight: a band is painted behind each line, before the text', async () => {
  const { drawTextLayer, clearTextLayoutCache } = await import('../src/render/handout-text.js');
  clearTextLayoutCache();
  const layer = {
    width: 400, height: 100,
    text: {
      content: 'primeira linha', font: { family: 'X', weight: 400, italic: false }, size: 20, color: '#000000',
      align: 'left', valign: 'top', lineHeight: 1.2, letterSpacing: 0, box: 'area', fit: 'overflow',
      highlight: { color: '#ffee00', opacity: 0.5, padding: 2 }, ink: { style: 'clean', wear: 0, seed: 1 },
    },
  };
  const ctx = recordingContext();
  drawTextLayer(ctx, layer, 1);
  const rectIdx = ctx.calls.findIndex(c => c[0] === 'fillRect');
  const textIdx = ctx.calls.findIndex(c => c[0] === 'fillText');
  assert.ok(rectIdx >= 0 && textIdx > rectIdx, 'highlight band comes before the text');
  assert.equal(ctx.calls[rectIdx][1], '#ffee00');
  assert.equal(ctx.calls[rectIdx][2], 0.5);

  clearTextLayoutCache();
  const plain = recordingContext();
  drawTextLayer(plain, { ...layer, text: { ...layer.text, highlight: null } }, 1);
  assert.equal(plain.calls.some(c => c[0] === 'fillRect'), false, 'no band without highlight');
});

test('organic ink modulation: coherent pressure across words and subtle baseline shift in handwriting', async () => {
  const { wordInkModulation, drawTextLayer, clearTextLayoutCache } = await import('../src/render/handout-text.js');

  // Clean or wear 0 is completely neutral
  assert.deepEqual(wordInkModulation('clean', { seed: 5, lineIndex: 0, wordIndex: 2, size: 40, wear: 0.8 }), {
    alphaScale: 1,
    baselineShift: 0,
    flowDecay: 0,
  });
  assert.deepEqual(wordInkModulation('handwriting', { seed: 5, lineIndex: 0, wordIndex: 2, size: 40, wear: 0 }), {
    alphaScale: 1,
    baselineShift: 0,
    flowDecay: 0,
  });

  // Deterministic and varies smoothly across words
  const hw1 = wordInkModulation('handwriting', { seed: 7, lineIndex: 0, wordIndex: 1, size: 40, wear: 0.8 });
  const hw1Again = wordInkModulation('handwriting', { seed: 7, lineIndex: 0, wordIndex: 1, size: 40, wear: 0.8 });
  const hw2 = wordInkModulation('handwriting', { seed: 7, lineIndex: 0, wordIndex: 4, size: 40, wear: 0.8 });
  assert.deepEqual(hw1, hw1Again);
  assert.notEqual(hw1.alphaScale, hw2.alphaScale);
  assert.ok(Math.abs(hw1.baselineShift) <= 40 * 0.03, 'handwriting baseline shift stays subtle');
  assert.ok(hw1.flowDecay > 0, 'handwriting has gentle ink flow decay along word');

  const tw = wordInkModulation('typewriter', { seed: 7, lineIndex: 1, wordIndex: 3, size: 30, wear: 0.7 });
  assert.ok(tw.alphaScale > 0.35 && tw.alphaScale <= 1);
  assert.equal(tw.baselineShift, 0, 'typewriter keeps baseline shift at 0');

  // End-to-end drawTextLayer determinism with handwriting wear
  clearTextLayoutCache();
  const makeCtx = () => {
    const ops = [];
    const ctx = {
      ops,
      globalAlpha: 1,
      save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
      translate(x, y) { ops.push(['t', Math.round(x * 100), Math.round(y * 100)]); },
      rotate() {}, scale() {},
      measureText: (t) => ({ width: t.length * 10 }),
      fillText(t) { ops.push(['c', t, Math.round(ctx.globalAlpha * 1000)]); },
    };
    return ctx;
  };
  const layer = {
    width: 400, height: 120,
    text: {
      content: 'cartas antigas de campo', font: { family: 'Caveat', weight: 400, italic: false }, size: 36, color: '#1d1b24',
      align: 'left', valign: 'top', lineHeight: 1.25, letterSpacing: 0, box: 'area', fit: 'overflow',
      highlight: null, ink: { style: 'handwriting', wear: 0.7, seed: 19 },
    },
  };
  const c1 = makeCtx();
  const c2 = makeCtx();
  drawTextLayer(c1, layer, 1);
  drawTextLayer(c2, layer, 1);
  assert.deepEqual(c1.ops, c2.ops, 'drawTextLayer with organic ink modulation is deterministic');
  const alphas = new Set(c1.ops.filter(o => o[0] === 'c').map(o => o[2]));
  assert.ok(alphas.size > 2, 'handwriting ink opacity varies across characters/words');
});
