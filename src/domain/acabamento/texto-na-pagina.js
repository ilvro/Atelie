/**
 * Onde o texto está na página: as linhas diagramadas de cada camada de texto (não a caixa inteira, que num
 * corpo de carta cobre a página toda) e a caixa de um trecho. Serve para as peças desviarem do texto e para
 * `perto:<trecho>`. A medida vem de fora (`medir(font, px, texto)`, o canvas no navegador); sem ela, uma
 * aproximação pela largura média da letra.
 */
import { layoutText, rangeRects, spacedMeasure } from '../handout-text-layout.js';
import { localizarTrecho } from './marcas.js';

/** Largura média aproximada: monoespaçadas e máquina de escrever são mais largas. */
export function medidaAproximada(font, px, texto) {
  const mono = /mono|courier|typewriter|elite|cutive|vt323/i.test(font?.family ?? '');
  return String(texto).length * px * (mono ? 0.6 : 0.5);
}

function diagramar(layer, medir) {
  const txt = layer.text;
  const measure = (t, px) => medir(txt.font, px, t);
  const layout = layoutText(txt.content ?? '', {
    measure, width: layer.width, height: layer.height, size: txt.size || 16, lineHeight: txt.lineHeight ?? 1.25,
    letterSpacing: txt.letterSpacing ?? 0, align: txt.align || 'left', valign: txt.valign || 'top', box: txt.box || 'area', fit: txt.fit || 'overflow',
    minSize: (txt.size || 16) * 0.4,
  });
  return { layout, measureWidth: spacedMeasure(measure, txt.letterSpacing ?? 0) };
}

/** Retângulo da caixa de texto → página (girando com a camada; devolve a caixa alinhada que o contém). */
function paraPagina(layer, r) {
  const rot = ((layer.rotation || 0) * Math.PI) / 180;
  const x = layer.x + r.x;
  const y = layer.y + r.y;
  if (!rot) return { x, y, width: r.width, height: r.height };
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const cantos = [[x, y], [x + r.width, y], [x, y + r.height], [x + r.width, y + r.height]].map(([px, py]) => [
    cx + (px - cx) * Math.cos(rot) - (py - cy) * Math.sin(rot),
    cy + (px - cx) * Math.sin(rot) + (py - cy) * Math.cos(rot),
  ]);
  const xs = cantos.map(c => c[0]);
  const ys = cantos.map(c => c[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

const visivel = l => l.kind === 'text' && l.visible !== false && l.light !== 'uv' && String(l.text?.content ?? '').trim();

/** As linhas de texto visíveis na luz normal, em coordenadas da página: `[{ x, y, width, height, layerId }]`. */
export function linhasDaPagina(handout, medir = medidaAproximada) {
  const saida = [];
  for (const layer of handout.layers || []) {
    if (!visivel(layer)) continue;
    const { layout } = diagramar(layer, medir);
    const size = layout.size;
    for (const line of layout.lines) {
      if (!line.text?.trim() || line.y - size * 0.82 > layer.height + size) continue;
      saida.push({ ...paraPagina(layer, { x: line.x, y: line.y - size * 0.82, width: line.width, height: size * 1.04 }), layerId: layer.id });
    }
  }
  return saida;
}

/** Caixa (na página) do trecho, pela ocorrência pedida; null se não achar. */
export function caixaDoTrecho(handout, trecho, { medir = medidaAproximada, campo, ocorrencia } = {}) {
  const achado = localizarTrecho(handout, trecho, { campo, ocorrencia });
  if (!achado) return null;
  const { layout, measureWidth } = diagramar(achado.layer, medir);
  const rects = rangeRects(layout, achado.start, achado.end, measureWidth).map(r => paraPagina(achado.layer, r));
  if (!rects.length) return null;
  const x0 = Math.min(...rects.map(r => r.x));
  const y0 = Math.min(...rects.map(r => r.y));
  return { x: x0, y: y0, width: Math.max(...rects.map(r => r.x + r.width)) - x0, height: Math.max(...rects.map(r => r.y + r.height)) - y0 };
}
