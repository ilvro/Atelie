/**
 * Converte as camadas de uma especificação (formato de scripts/colecao/modelos/*.js) em camadas de
 * handout completas. É a mesma conversão do build dos modelos e do runtime (ponte, assistente).
 */

export function normalizeHex(c) {
  if (typeof c !== 'string') return c;
  if (/^#[0-9a-fA-F]{3}$/.test(c)) {
    return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  }
  return c;
}

import { normalizarTela } from '../telas/esquema.js';

/** `spec` = { slug?, layers }, `page` = { width, height } (padrão: spec.page). */
export function camadasDe(spec, page = spec.page) {
  let layerCounter = 1;
  return (spec.layers || []).map(layerSpec => {
    const layerId = layerSpec.id || `l-${layerCounter++}-${spec.slug ?? 'doc'}`;
    const base = {
      id: layerId,
      name: layerSpec.name || 'Camada',
      kind: layerSpec.kind,
      visible: layerSpec.visible !== false,
      locked: false,
      opacity: layerSpec.opacity ?? 1,
      blend: layerSpec.blend || 'normal',
      x: layerSpec.x ?? 0,
      y: layerSpec.y ?? 0,
      width: Math.max(1, layerSpec.width ?? page.width),
      height: Math.max(1, layerSpec.height ?? page.height),
      rotation: layerSpec.rotation ?? 0,
      clip: layerSpec.clip === true,
      light: layerSpec.light || 'both',
    };

    if (layerSpec.kind === 'image') {
      let tint = null;
      if (layerSpec.tint) {
        if (typeof layerSpec.tint === 'string') {
          tint = { color: normalizeHex(layerSpec.tint), amount: 1 };
        } else if (typeof layerSpec.tint === 'object') {
          tint = { color: normalizeHex(layerSpec.tint.color), amount: layerSpec.tint.amount ?? 1 };
        }
      }

      base.image = {
        src: layerSpec.image?.src ?? null,
        fit: layerSpec.image?.fit ?? 'stretch',
        crop: null,
        flipX: false,
        flipY: false,
        filter: {
          grayscale: 0,
          sepia: 0,
          brightness: 0,
          contrast: 0,
          saturation: 0,
          hue: 0,
          blur: 0,
          invert: false,
          removeLightBg: false,
          ...(layerSpec.image?.filter || {}),
        },
        tint,
      };
    } else if (layerSpec.kind === 'text') {
      base.text = {
        content: layerSpec.text?.content ?? '',
        font: {
          family: layerSpec.text?.font?.family ?? 'Courier Prime',
          library: layerSpec.text?.font?.library ?? null,
          weight: layerSpec.text?.font?.weight ?? 400,
          italic: layerSpec.text?.font?.italic ?? false,
        },
        size: layerSpec.text?.size ?? 24,
        color: normalizeHex(layerSpec.text?.color ?? '#111111'),
        align: layerSpec.text?.align ?? 'left',
        valign: 'top',
        lineHeight: layerSpec.text?.lineHeight ?? 1.25,
        letterSpacing: layerSpec.text?.letterSpacing ?? 0,
        box: 'area',
        fit: 'overflow',
        ink: {
          style: layerSpec.text?.ink?.style ?? 'clean',
          wear: layerSpec.text?.ink?.wear ?? 0,
          seed: layerSpec.text?.ink?.seed ?? 1,
        },
      };
    } else if (layerSpec.kind === 'shape') {
      base.shape = {
        type: layerSpec.shape?.type ?? 'rect',
        fill: layerSpec.shape?.fill ? normalizeHex(layerSpec.shape.fill) : null,
        stroke: layerSpec.shape?.stroke ? normalizeHex(layerSpec.shape.stroke) : null,
        strokeWidth: layerSpec.shape?.strokeWidth ?? 1,
        radius: layerSpec.shape?.radius ?? 0,
        dash: layerSpec.shape?.dash ?? [],
        ...(layerSpec.shape?.type === 'path' ? { points: layerSpec.shape.points } : {}),
      };
    } else if (layerSpec.kind === 'effect') {
      base.effect = {
        type: layerSpec.effect?.type ?? 'grain',
        seed: layerSpec.effect?.seed ?? 1,
        amount: layerSpec.effect?.amount ?? 0.5,
        params: layerSpec.effect?.params ?? {},
      };
      if (layerSpec.effect?.type === 'cut') {
        const { edge, remove, holes, char, fiber } = layerSpec.effect;
        Object.assign(base.effect, { edge, remove: remove ?? [], holes: holes ?? [], char: char ?? 0.5, fiber: fiber ?? 0.5 });
      }
    } else if (layerSpec.kind === 'tela') {
      base.tela = normalizarTela({ ...layerSpec.tela, dados: layerSpec.tela?.dados ?? {} });
    }

    return base;
  });
}
