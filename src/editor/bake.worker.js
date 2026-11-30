/**
 * Web Worker for offscreen baking of handouts (Fase 3 · Palco fluido)
 * Renders 2048px high-resolution PNGs and thumbnails in background without blocking main UI.
 *
 * The worker has no `document` and no access to the app's library resolver: the main thread sends
 * the images already decoded (`images`, ImageBitmaps by `library:<id>` / `upload:<id>`) and the
 * resolved font file URLs (`fontUrls`, by library id). The fonts are added to the worker's own FontFaceSet.
 */
import { renderHandout } from '../render/handout-render.js';
import { createHandoutFonts } from '../data/handout-fonts.js';

let fontUrls = {};
const fonts = createHandoutFonts({ url: id => fontUrls[id] ?? null });

self.onmessage = async (e) => {
  const { id, handout, width, height, scale, hasUv, images = {}, fontUrls: urls = {} } = e.data;
  fontUrls = { ...fontUrls, ...urls };
  const loadedImages = new Map(Object.entries(images));
  try {
    const normalCanvas = new OffscreenCanvas(width, height);
    await renderHandout(normalCanvas, handout, {
      scale,
      light: 'normal',
      loadedImages,
      loadFont: fonts.load,
    });

    const normalBlob = await normalCanvas.convertToBlob({ type: 'image/png' });

    // Preview thumbnail
    const prevW = 480;
    const prevH = Math.max(1, Math.round(prevW * (handout.page.height / handout.page.width)));
    const prevCanvas = new OffscreenCanvas(prevW, prevH);
    const prevCtx = prevCanvas.getContext('2d');
    prevCtx.drawImage(normalCanvas, 0, 0, prevW, prevH);
    const previewBlob = await prevCanvas.convertToBlob({ type: 'image/webp' });

    let uvBlob = null;
    if (hasUv) {
      const uvCanvas = new OffscreenCanvas(width, height);
      await renderHandout(uvCanvas, handout, {
        scale,
        light: 'uv',
        loadedImages,
        loadFont: fonts.load,
      });
      uvBlob = await uvCanvas.convertToBlob({ type: 'image/png' });
    }

    self.postMessage({
      id,
      success: true,
      result: {
        normal: normalBlob,
        uv: uvBlob,
        preview: previewBlob,
        width,
        height,
      },
    });
  } catch (err) {
    self.postMessage({ id, success: false, error: err.message });
  }
};
