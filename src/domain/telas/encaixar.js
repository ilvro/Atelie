/**
 * Encaixe da camada `tela` num aparelho (T4). As molduras de aparelho da coleção declaram a janela da
 * tela em `meta.tela: { x, y, w, h, raio }`, em px do próprio elemento; aqui essa janela vira uma caixa
 * na página, levando em conta o tamanho, o ajuste (`fit`, `crop`), o espelhamento e o giro da camada.
 */

const arred = v => Math.round(v * 100) / 100;

/** O retângulo do elemento que aparece na caixa e onde ele cai (centro da caixa na origem), como o `fitRect` do render. */
function mapeamento(iw, ih, bw, bh, fit = 'stretch', crop = null) {
  let sx = 0; let sy = 0; let sw = iw; let sh = ih;
  if (crop && typeof crop === 'object') {
    const cx = Math.max(0, Math.min(1, crop.x || 0));
    const cy = Math.max(0, Math.min(1, crop.y || 0));
    sx = cx * iw;
    sy = cy * ih;
    sw = Math.max(0, Math.min(1 - cx, crop.width || 1)) * iw;
    sh = Math.max(0, Math.min(1 - cy, crop.height || 1)) * ih;
  }
  if (fit === 'contain') {
    const s = Math.min(bw / sw, bh / sh);
    return { sx, sy, kx: s, ky: s, dx: -(sw * s) / 2, dy: -(sh * s) / 2 };
  }
  if (fit === 'cover') {
    const s = Math.max(bw / sw, bh / sh);
    // o excesso é cortado igualmente dos dois lados
    return { sx: sx + (sw - bw / s) / 2, sy: sy + (sh - bh / s) / 2, kx: s, ky: s, dx: -bw / 2, dy: -bh / 2 };
  }
  return { sx, sy, kx: bw / sw, ky: bh / sh, dx: -bw / 2, dy: -bh / 2 };
}

/**
 * A janela da tela de um aparelho, na página: `{ x, y, width, height, rotation, raio }` no formato de
 * uma camada (canto superior esquerdo da caixa sem giro). `item` é o item do catálogo, com `meta.tela`.
 */
export function areaDaTela(camadaAparelho, item) {
  const t = item?.meta?.tela;
  if (!t) throw new Error(`O elemento "${item?.id ?? '?'}" não é um aparelho: falta meta.tela.`);
  const iw = item.width;
  const ih = item.height;
  if (!(iw > 0 && ih > 0)) throw new Error(`O elemento "${item.id}" não tem largura e altura.`);
  const L = camadaAparelho;
  const img = L.image ?? {};
  const m = mapeamento(iw, ih, L.width, L.height, img.fit, img.crop);
  let cx = m.dx + (t.x + t.w / 2 - m.sx) * m.kx;
  let cy = m.dy + (t.y + t.h / 2 - m.sy) * m.ky;
  if (img.flipX) cx = -cx;
  if (img.flipY) cy = -cy;
  const rot = ((L.rotation || 0) * Math.PI) / 180;
  const px = L.x + L.width / 2 + cx * Math.cos(rot) - cy * Math.sin(rot);
  const py = L.y + L.height / 2 + cx * Math.sin(rot) + cy * Math.cos(rot);
  const width = t.w * m.kx;
  const height = t.h * m.ky;
  return {
    x: arred(px - width / 2),
    y: arred(py - height / 2),
    width: arred(width),
    height: arred(height),
    rotation: L.rotation || 0,
    raio: arred((t.raio ?? 0) * Math.min(m.kx, m.ky)),
    ...(t.seguro ? { seguro: { topo: arred((t.seguro.topo ?? 0) * m.ky), lados: arred((t.seguro.lados ?? 0) * m.kx) } } : {}),
  };
}

/** A área segura do aparelho (px da página) em pt da tela, na escala dela. Sem área segura, tira a anterior. */
export function seguroEmPt(area, escala) {
  if (!area.seguro) return { seguro: undefined };
  return { seguro: { topo: arred(area.seguro.topo / escala), lados: arred(area.seguro.lados / escala) } };
}

/**
 * Põe a camada `tela` na janela do aparelho, logo abaixo dele (a moldura cobre os cantos e o entalhe).
 * A escala da interface acompanha a largura nova, para o print continuar com a mesma cara.
 * Opções: `tela` (id da camada; padrão, a `tela` mais alta) e `escala` (força um valor).
 * Devolve um handout novo; não muda o recebido.
 */
export function encaixarTela(handout, camadaAparelho, item, { tela: telaId, escala } = {}) {
  const aparelho = typeof camadaAparelho === 'string' ? handout.layers.find(l => l.id === camadaAparelho) : camadaAparelho;
  if (!aparelho) throw new Error('Aparelho não encontrado no documento.');
  const telas = handout.layers.filter(l => l.kind === 'tela');
  const alvo = telaId ? telas.find(l => l.id === telaId) : telas[telas.length - 1];
  if (!alvo) throw new Error(telaId ? `Não há a tela "${telaId}" no documento.` : 'O documento não tem camada tela para encaixar.');
  const area = areaDaTela(aparelho, item);
  const novaEscala = escala ?? Math.min(4, Math.max(0.25, Math.round(((alvo.tela?.escala ?? 1) * area.width) / alvo.width * 100) / 100));
  const encaixada = {
    ...alvo,
    x: area.x,
    y: area.y,
    width: area.width,
    height: area.height,
    rotation: area.rotation,
    tela: { ...alvo.tela, escala: novaEscala, ...seguroEmPt(area, novaEscala) },
  };
  const resto = handout.layers.filter(l => l.id !== alvo.id);
  const i = resto.findIndex(l => l.id === aparelho.id);
  resto.splice(i < 0 ? resto.length : i, 0, encaixada);
  return { ...handout, layers: resto };
}
