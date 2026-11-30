import { createOffscreenCanvas } from './offscreen.js';
import { layoutText, inkJitter, prng, rangeRects, spacedMeasure } from '../domain/handout-text-layout.js';
import { markStrokes } from '../domain/text-marks.js';

function getFontFallback(inkStyle) {
  if (inkStyle === 'typewriter') return '"Courier New", "Liberation Mono", monospace';
  if (inkStyle === 'handwriting') return '"Segoe Print", "Bradley Hand", "Comic Neue", "Comic Sans MS", "URW Chancery L", cursive';
  return 'Georgia, "DejaVu Serif", serif';
}

export function getFontString(font, px, inkStyle) {
  const italic = font?.italic ? 'italic ' : '';
  const weight = font?.weight || 400;
  const family = font?.family || 'IM Fell English';
  const fallback = getFontFallback(inkStyle);
  return `${italic}${weight} ${px}px "${family}", ${fallback}`;
}

const textLayoutCache = new Map();
const MAX_TEXT_LAYOUT_CACHE = 256;

export function clearTextLayoutCache() {
  textLayoutCache.clear();
}

/**
 * Renders a text layer with typography layout, alignments, letter-spacing and ink styles.
 * Memorizes computed text line-wrapping layouts by (content, font, box, etc.) so moving
 * a layer avoids recomputing line wraps.
 */
/** Smooth path through the points (quadratic curves through the midpoints), already scaled and offset. */
function tracePoints(ctx, pts, ox, oy, scale) {
  const P = pts.map(([x, y]) => [ox + x * scale, oy + y * scale]);
  ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length - 1; i++) {
    ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
  }
  if (P.length > 1) ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
}

/** Paints the pieces of text marks (`markStrokes`) with the text box's top-left at (ox, oy). */
function paintMarkPieces(ctx, pieces, ox, oy, scale) {
  for (const p of pieces) {
    if (!p.points?.length) continue;
    ctx.save();
    ctx.globalAlpha = ctx.globalAlpha * (p.alpha ?? 1);
    if (p.blend) ctx.globalCompositeOperation = p.blend;
    ctx.beginPath();
    tracePoints(ctx, p.points, ox, oy, scale);
    if (p.type === 'fill') {
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(0.5, (p.width ?? 2) * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** The pieces of every mark of the layer, memoized on the layout (it changes when the text does). */
function markPiecesOf(layout, txt, measure, light) {
  if (!Array.isArray(txt.marks) || !txt.marks.length) return [];
  const key = `${JSON.stringify(txt.marks)}::${light}`;
  if (layout._marks?.key === key) return layout._marks.pieces;
  const measureWidth = spacedMeasure(measure, txt.letterSpacing ?? 0);
  const pieces = txt.marks.flatMap(m => markStrokes(m, rangeRects(layout, m.start, m.end, measureWidth), layout.size, { light }));
  layout._marks = { key, pieces };
  return pieces;
}

export function drawTextLayer(ctx, layer, scale = 1, { light = 'normal' } = {}) {
  const txt = layer.text;
  if (!txt || !txt.content || String(txt.content).trim() === '') {
    return;
  }

  const ink = {
    style: 'clean',
    wear: 0,
    seed: 1,
    ...(txt.ink || {}),
  };

  const fontKey = `${txt.font?.family || 'IM Fell English'}:${txt.font?.weight || 400}:${txt.font?.italic ? 'i' : 'n'}:${ink.style}`;
  const layoutKey = `${txt.content}::${fontKey}::${Math.round(layer.width)}::${Math.round(layer.height)}::${txt.size || 16}::${txt.lineHeight ?? 1.25}::${txt.letterSpacing ?? 0}::${txt.align || 'left'}::${txt.valign || 'top'}::${txt.box || 'area'}::${txt.fit || 'overflow'}`;

  const measure = (t, px) => {
    ctx.font = getFontString(txt.font, px, ink.style);
    return ctx.measureText(t).width;
  };
  let layout = textLayoutCache.get(layoutKey);
  if (!layout) {

    layout = layoutText(txt.content, {
      measure,
      width: layer.width,
      height: layer.height,
      size: txt.size || 16,
      lineHeight: txt.lineHeight ?? 1.25,
      letterSpacing: txt.letterSpacing ?? 0,
      align: txt.align || 'left',
      valign: txt.valign || 'top',
      box: txt.box || 'area',
      fit: txt.fit || 'overflow',
      minSize: (txt.size || 16) * 0.4,
    });

    if (textLayoutCache.size >= MAX_TEXT_LAYOUT_CACHE) {
      const firstKey = textLayoutCache.keys().next().value;
      textLayoutCache.delete(firstKey);
    }
    textLayoutCache.set(layoutKey, layout);
  }

  if (!layout.lines.length) {
    return;
  }

  const w = layer.width * scale;
  const h = layer.height * scale;
  const canvasFontSize = layout.size * scale;
  const isStampWithWear = ink.style === 'stamp' && ink.wear > 0;
  // Grain (pencil, crayon, dried blood): the ink is eroded in fine dots, in document px so it holds at every zoom.
  const grain = typeof ink.grain === 'number' && ink.grain > 0 ? Math.min(1, ink.grain) : 0;

  let drawCtx = ctx;
  let tempCanvas = null;
  let startX = -w / 2;
  let startY = -h / 2;

  if (isStampWithWear || grain) {
    const cw = Math.max(1, Math.ceil(w));
    const ch = Math.max(1, Math.ceil(Math.max(h, layout.height * scale)));
    tempCanvas = createOffscreenCanvas(cw, ch);
    if (tempCanvas) {
      drawCtx = tempCanvas.getContext('2d');
      startX = 0;
      startY = 0;
    }
  }

  drawCtx.save();
  if (txt.box === 'area') {
    drawCtx.beginPath();
    drawCtx.rect(startX, startY, w, h);
    drawCtx.clip();
  }
  drawCtx.font = getFontString(txt.font, canvasFontSize, ink.style);

  // Highlight: one band behind each line of text, before the ink.
  if (txt.highlight) {
    const pad = (txt.highlight.padding || 0) * scale;
    drawCtx.save();
    drawCtx.globalAlpha = drawCtx.globalAlpha * (txt.highlight.opacity ?? 0.6);
    drawCtx.fillStyle = txt.highlight.color;
    for (const line of layout.lines) {
      if (!line.text || !line.text.trim()) continue;
      const lineY = startY + line.y * scale;
      const lineW = (line.width ?? 0) * scale;
      drawCtx.fillRect(
        startX + line.x * scale - pad,
        lineY - canvasFontSize * 0.85 - pad,
        lineW + pad * 2,
        canvasFontSize * 1.1 + pad * 2
      );
    }
    drawCtx.restore();
  }

  // Marks: the highlighter goes behind the ink, everything else over it (after the clip, so a circle can leave the box).
  const markPieces = markPiecesOf(layout, txt, measure, light);
  drawCtx.font = getFontString(txt.font, canvasFontSize, ink.style);
  paintMarkPieces(drawCtx, markPieces.filter(p => p.under), startX, startY, scale);

  drawCtx.fillStyle = txt.color || '#1d1b24';
  drawCtx.textBaseline = 'alphabetic';
  drawCtx.textAlign = 'left';

  const isFastPath = ink.style === 'clean' && (txt.letterSpacing || 0) === 0;

  if (isFastPath) {
    for (const line of layout.lines) {
      const lineY = startY + line.y * scale;
      if (txt.align === 'justify' && line.width === layer.width && line.words.length > 1) {
        for (const word of line.words) {
          drawCtx.fillText(word.text, startX + word.x * scale, lineY);
        }
      } else {
        drawCtx.fillText(line.text, startX + line.x * scale, lineY);
      }
    }
  } else {
    let glyphIndex = 0;
    const extraSpace = (canvasFontSize * (txt.letterSpacing || 0)) / 1000;
    const baseAlpha = drawCtx.globalAlpha;

    for (const line of layout.lines) {
      const lineY = startY + line.y * scale;
      for (const word of line.words) {
        let curX = startX + word.x * scale;
        for (const char of word.text) {
          const charW = drawCtx.measureText(char).width;
          if (ink.style === 'clean') {
            drawCtx.fillText(char, curX, lineY);
          } else {
            const jitter = inkJitter(ink.style, {
              seed: ink.seed,
              index: glyphIndex,
              size: canvasFontSize,
              wear: ink.wear,
            });

            drawCtx.save();
            const gx = curX + jitter.dx;
            const gy = lineY + jitter.dy;
            drawCtx.translate(gx, gy);
            if (jitter.rotate) drawCtx.rotate(jitter.rotate);
            if (jitter.scale !== 1) drawCtx.scale(jitter.scale, jitter.scale);
            drawCtx.globalAlpha = baseAlpha * jitter.alpha;
            drawCtx.fillText(char, 0, 0);

            if (jitter.ghost) {
              drawCtx.save();
              drawCtx.globalAlpha = baseAlpha * jitter.ghost.alpha;
              drawCtx.fillText(char, jitter.ghost.dx, jitter.ghost.dy);
              drawCtx.restore();
            }
            drawCtx.restore();
          }
          curX += charW + extraSpace;
          glyphIndex++;
        }
      }
    }
  }

  drawCtx.restore();
  paintMarkPieces(drawCtx, markPieces.filter(p => !p.under), startX, startY, scale);

  if (tempCanvas) {
    // Stamp erosion with destination-out
    const cw = tempCanvas.width;
    const ch = tempCanvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.save();
    tempCtx.globalCompositeOperation = 'destination-out';
    tempCtx.fillStyle = '#000000';

    const numDots = isStampWithWear ? Math.round(cw * ch * 0.003 * ink.wear) : 0;
    for (let i = 0; i < numDots; i++) {
      const rx = prng(ink.seed, i, 11) * cw;
      const ry = prng(ink.seed, i, 22) * ch;
      const rsize = 1 + Math.floor(prng(ink.seed, i, 33) * 2.5);
      const ralpha = 0.4 + prng(ink.seed, i, 44) * 0.6;
      tempCtx.globalAlpha = ralpha;
      tempCtx.fillRect(rx, ry, rsize, rsize);
    }
    if (grain) {
      // Dots of 0.8–2.2 document px covering about 5% of the box at grain 1, short streaks along the stroke.
      const dot = Math.max(0.5, scale);
      const numGrain = Math.min(60000, Math.round(((cw * ch) / (dot * dot)) * 0.022 * grain));
      for (let i = 0; i < numGrain; i++) {
        const rx = prng(ink.seed, i, 55) * cw;
        const ry = prng(ink.seed, i, 66) * ch;
        const rsize = dot * (0.8 + prng(ink.seed, i, 77) * 1.4);
        tempCtx.globalAlpha = 0.35 + prng(ink.seed, i, 88) * 0.65;
        tempCtx.fillRect(rx, ry, rsize * (1 + prng(ink.seed, i, 99) * 1.5), rsize);
      }
    }
    tempCtx.restore();

    ctx.drawImage(tempCanvas, -w / 2, -h / 2);
  }
}
