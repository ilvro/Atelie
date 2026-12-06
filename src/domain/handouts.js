import { ValidationError } from './errors.js';
import { pointsError, brushError } from './brush.js';
import { adjustMarks, marksError } from './text-marks.js';
import { cutError } from './cut.js';
import { normalizarTela, erroTela, dadosPadrao, imagensDaTela } from './telas/esquema.js';
import { descritorDoCaminho, telaComCampo } from './telas/campos.js';

export const HANDOUT_LIMITS = {
  layers: 200,
  fields: 60,
  text: 5000,
  name: 120,
  category: 60,
  tag: 40,
  tags: 20,
  size: [64, 4096],
  box: 8192,
};

export const BLEND_MODES = [
  ['normal', 'Normal', 'source-over'],
  ['multiply', 'Multiplicação', 'multiply'],
  ['screen', 'Divisão de tela', 'screen'],
  ['overlay', 'Sobrepor', 'overlay'],
  ['soft-light', 'Luz suave', 'soft-light'],
  ['hard-light', 'Luz direta', 'hard-light'],
  ['darken', 'Escurecer', 'darken'],
  ['lighten', 'Clarear', 'lighten'],
  ['color-dodge', 'Subexposição de cor', 'color-dodge'],
  ['color-burn', 'Superexposição de cor', 'color-burn'],
  ['difference', 'Diferença', 'difference'],
  ['exclusion', 'Exclusão', 'exclusion'],
  ['hue', 'Matiz', 'hue'],
  ['saturation', 'Saturação', 'saturation'],
  ['color', 'Cor', 'color'],
  ['luminosity', 'Luminosidade', 'luminosity'],
  ['linear-dodge', 'Subexposição linear', 'lighter'],
  ['linear-burn', 'Superexposição linear', 'multiply'],
  ['lighter-color', 'Cor mais clara', 'lighten'],
  ['darker-color', 'Cor mais escura', 'darken'],
];

export const canvasOperation = blend => BLEND_MODES.find(([id]) => id === blend)?.[2] ?? 'source-over';

export const PAGE_PRESETS = [
  ['a4', 'A4 · retrato', 1240, 1754],
  ['a4-landscape', 'A4 · paisagem', 1754, 1240],
  ['letter', 'Carta', 1275, 1650],
  ['clipping', 'Recorte de jornal', 1200, 700],
  ['polaroid', 'Polaroide', 880, 1070],
  ['telegram', 'Telegrama', 1240, 880],
  ['card', 'Cartão', 1050, 600],
  ['note', 'Bilhete', 900, 700],
  ['square', 'Quadrado', 1200, 1200],
];

export const DEFAULT_PAGE_UV = Object.freeze({
  tint: '#2b1d52',
  strength: 0.65,
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LAYER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const HEX_RGB_RE = /^#[0-9a-fA-F]{6}$/;

function randomId(len = 8) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => chars[b % chars.length]).join('');
}

function baseLayer(kind, name, patch = {}) {
  return {
    id: 'l-' + randomId(8),
    name,
    kind,
    visible: true,
    locked: false,
    opacity: 1,
    blend: 'normal',
    x: 0,
    y: 0,
    width: 1240,
    height: 1754,
    rotation: 0,
    clip: false,
    light: 'both',
    ...patch,
  };
}

export function imageLayer(patch = {}) {
  const { image: imagePatch, ...layerPatch } = patch;
  const defaultFilter = {
    grayscale: 0,
    sepia: 0,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    hue: 0,
    blur: 0,
    invert: false,
    removeLightBg: false,
  };
  return {
    ...baseLayer('image', 'Papel', layerPatch),
    image: {
      src: null,
      fit: 'stretch',
      crop: null,
      flipX: false,
      flipY: false,
      tint: null,
      ...imagePatch,
      filter: {
        ...defaultFilter,
        ...(imagePatch?.filter || {}),
      },
    },
  };
}

/** The look a new text should inherit from an existing text layer. */
export function textStyleFrom(layer) {
  if (!layer || layer.kind !== 'text' || !layer.text) return null;
  const { font, color, size } = layer.text;
  return { font: { ...font }, color, size };
}

/** Style for a new text: the last one edited in this document, else the topmost text layer, else none (defaults). */
export function inheritedTextStyle(handout, recorded = null) {
  if (recorded) return recorded;
  const texts = (handout?.layers || []).filter(l => l.kind === 'text');
  return texts.length ? textStyleFrom(texts[texts.length - 1]) : null;
}

/**
 * A duplicate "with variation": the copy sits a little away, turned a few degrees either way,
 * and procedural effects / worn ink get a new seed so it does not look photocopied.
 * `rand` returns [0, 1) (injected for tests).
 */
export function varyLayer(layer, rand = Math.random) {
  const patch = {
    x: Math.round(layer.x + 24),
    y: Math.round(layer.y + 24),
  };
  const magnitude = 2 + rand() * 2;
  const sign = rand() < 0.5 ? -1 : 1;
  patch.rotation = Math.round((((layer.rotation || 0) + sign * magnitude) % 360 + 360) % 360 * 100) / 100;
  const nextSeed = () => 1 + Math.floor(rand() * 99998);
  if (layer.kind === 'effect' && layer.effect) {
    patch.effect = { ...layer.effect, seed: nextSeed() };
  } else if (layer.kind === 'text' && layer.text?.ink) {
    patch.text = { ...layer.text, ink: { ...layer.text.ink, seed: nextSeed() } };
  } else if (layer.shape?.brush) {
    patch.shape = { ...layer.shape, brush: { ...layer.shape.brush, seed: nextSeed() } };
  }
  return patch;
}

export function newLayerId() {
  return 'l-' + randomId(8);
}

export function textLayer(patch = {}) {
  const { text: textPatch, ...layerPatch } = patch;
  return {
    ...baseLayer('text', 'Texto', { width: 600, height: 120, ...layerPatch }),
    text: {
      content: 'Texto editável',
      font: {
        family: 'IM Fell English',
        library: null,
        weight: 400,
        italic: false,
      },
      size: 46,
      color: '#1d1b24',
      align: 'left',
      valign: 'top',
      lineHeight: 1.25,
      letterSpacing: 0,
      box: 'area',
      fit: 'overflow',
      highlight: null,
      ink: {
        style: 'clean',
        wear: 0,
        seed: 1,
      },
      ...textPatch,
    },
  };
}

export function shapeLayer(patch = {}) {
  const { shape: shapePatch, ...layerPatch } = patch;
  return {
    ...baseLayer('shape', 'Forma', layerPatch),
    shape: {
      type: 'rect',
      fill: '#ffffff',
      stroke: null,
      strokeWidth: 2,
      radius: 0,
      dash: [],
      ...shapePatch,
    },
  };
}

export function adjustLayer(patch = {}) {
  const { adjust: adjustPatch, ...layerPatch } = patch;
  return {
    ...baseLayer('adjust', 'Ajuste de Cor', layerPatch),
    adjust: {
      grayscale: 0,
      sepia: 0,
      brightness: 0,
      contrast: 0,
      saturation: 0,
      hue: 0,
      invert: false,
      curve: null,
      ...adjustPatch,
    },
  };
}

const DEDO_CANTOS = ['inferior-esquerdo', 'inferior-direito', 'superior-esquerdo', 'superior-direito', 'nenhum'];

/** Parâmetros da tela rachada e da foto da tela: `[campo, motivo]` do primeiro erro, ou null. */
function telaEffectParamsError(type, params) {
  const fraction = k => params[k] === undefined || (typeof params[k] === 'number' && params[k] >= 0 && params[k] <= 1);
  if (type === 'tela-rachada') {
    for (const k of ['x', 'y']) if (!fraction(k)) return [k, 'O ponto do impacto vai de 0 a 1.'];
    if (params.raios !== undefined && !(Number.isInteger(params.raios) && params.raios >= 3 && params.raios <= 32)) return ['raios', 'De 3 a 32 rachaduras.'];
    if (params.raio !== undefined && !(typeof params.raio === 'number' && params.raio >= 0 && params.raio <= 400)) return ['raio', 'O raio do canto vai de 0 a 400.'];
    return null;
  }
  for (const k of ['moire', 'reflexo', 'perspectiva', 'desfoque']) if (!fraction(k)) return [k, 'Vai de 0 a 1.'];
  if (params.dedo !== undefined && typeof params.dedo !== 'boolean' && !DEDO_CANTOS.includes(params.dedo)) return ['dedo', `Use true, false ou um canto (${DEDO_CANTOS.join(', ')}).`];
  if (params.fundo !== undefined && !(typeof params.fundo === 'string' && HEX_RGB_RE.test(params.fundo))) return ['fundo', 'Cor em #rrggbb.'];
  return null;
}

export function effectLayer(patch = {}) {
  const { effect: effectPatch, ...layerPatch } = patch;
  return {
    ...baseLayer('effect', 'Efeito', layerPatch),
    effect: {
      type: 'crumple',
      seed: 1,
      amount: 0.5,
      params: {},
      ...effectPatch,
    },
  };
}

/**
 * Camada de interface digital (conversa, e-mail, post, retrô…), com dados que refluem.
 * Os dados são normalizados pelo esquema do tipo (padrões preenchidos); dados inválidos lançam.
 */
export function telaLayer(patch = {}) {
  const { tela: telaPatch = {}, ...layerPatch } = patch;
  const tipo = telaPatch.tipo ?? 'conversa';
  const tela = normalizarTela({ ...telaPatch, tipo, dados: telaPatch.dados ?? dadosPadrao(tipo) });
  return {
    ...baseLayer('tela', 'Tela', { width: 720, height: 1440, ...layerPatch }),
    tela,
  };
}

export function createHandout({
  name = 'Documento sem nome',
  preset = 'a4',
  id = crypto.randomUUID(),
} = {}) {
  const presetEntry = PAGE_PRESETS.find(([p]) => p === preset) ?? PAGE_PRESETS[0];
  const [, , width, height] = presetEntry;

  const paper = shapeLayer({
    name: 'Papel',
    width,
    height,
    shape: {
      type: 'rect',
      fill: '#ffffff',
      stroke: null,
      strokeWidth: 0,
      radius: 0,
      dash: [],
    },
  });

  return {
    schema: 1,
    id,
    revision: 0,
    name,
    category: '',
    tags: [],
    folder: null,
    favorite: false,
    guides: { x: [], y: [] },
    page: {
      width,
      height,
      background: '#00000000',
      uv: { ...DEFAULT_PAGE_UV },
    },
    layers: [paper],
    fields: [],
    source: { kind: 'blank' },
    back: null,
  };
}

export function layerAt(handout, layerId) {
  return handout.layers.find(l => l.id === layerId) ?? null;
}

/**
 * Checks if a layer represents a base paper layer.
 */
export function isPaperLayer(layer) {
  if (!layer) return false;
  if (layer.role === 'paper' || layer.kind === 'paper') return true;
  const name = (layer.name || '').toLowerCase();
  if (
    name === 'papel' ||
    name.startsWith('papel ') ||
    name.startsWith('papel:') ||
    name.startsWith('papel -') ||
    name.startsWith('papel —') ||
    name.includes('papel')
  ) {
    return true;
  }
  const lib = typeof layer.image?.src?.library === 'string' ? layer.image.src.library.toLowerCase() : '';
  if (lib.includes('papel') || lib.includes('paper')) {
    return true;
  }
  return false;
}

/**
 * Where a new layer goes: papers at the bottom (above existing papers);
 * anything else right above the selection, or on top when nothing is selected.
 */
export function insertionIndex(handout, layer, { selectedId = null, role = 'auto' } = {}) {
  const isPaper = role === 'paper' || (role === 'auto' && isPaperLayer(layer));
  const layers = handout?.layers || [];

  if (isPaper) {
    let highestPaper = -1;
    for (let i = 0; i < layers.length; i++) {
      if (isPaperLayer(layers[i])) {
        highestPaper = i;
      }
    }
    return highestPaper + 1;
  }

  if (selectedId) {
    const selIdx = layers.findIndex(l => l.id === selectedId);
    if (selIdx >= 0) {
      return selIdx + 1;
    }
  }

  return layers.length;
}

export function addLayer(handout, layer, index = handout.layers.length) {
  if (typeof index !== 'number' || !Number.isInteger(index)) {
    throw new TypeError(
      `addLayer: index deve ser um número inteiro, recebido: ${
        typeof index === 'string' ? `"${index}"` : String(index)
      }`
    );
  }
  const cloned = structuredClone(handout);
  const targetIdx = Math.max(0, Math.min(cloned.layers.length, index));
  cloned.layers.splice(targetIdx, 0, structuredClone(layer));
  return cloned;
}

export function updateLayer(handout, layerId, patch) {
  const cloned = structuredClone(handout);
  const idx = cloned.layers.findIndex(l => l.id === layerId);
  if (idx < 0) return cloned;

  const current = cloned.layers[idx];
  const { [current.kind]: kindPatch, ...topLevelPatch } = patch;

  const updated = {
    ...current,
    ...topLevelPatch,
  };

  if (kindPatch && typeof kindPatch === 'object' && current[current.kind]) {
    updated[current.kind] = {
      ...current[current.kind],
      ...kindPatch,
    };
  }

  // Text marks follow their words when the content changes (unless the patch sets the marks itself).
  if (current.kind === 'text' && kindPatch && typeof kindPatch.content === 'string' && current.text?.marks?.length && !Object.hasOwn(kindPatch, 'marks')) {
    updated.text.marks = adjustMarks(current.text.marks, current.text.content, kindPatch.content);
  }

  cloned.layers[idx] = updated;
  return cloned;
}

export function removeLayer(handout, layerId) {
  const cloned = structuredClone(handout);
  cloned.layers = cloned.layers.filter(l => l.id !== layerId);
  cloned.fields = cloned.fields.filter(f => f.layerId !== layerId);
  return cloned;
}

export function moveLayer(handout, layerId, toIndex) {
  const cloned = structuredClone(handout);
  const fromIndex = cloned.layers.findIndex(l => l.id === layerId);
  if (fromIndex < 0) return cloned;

  const [removed] = cloned.layers.splice(fromIndex, 1);
  const targetIdx = Math.max(0, Math.min(cloned.layers.length, toIndex));
  cloned.layers.splice(targetIdx, 0, removed);
  return cloned;
}

export function duplicateLayer(handout, layerId) {
  const cloned = structuredClone(handout);
  const idx = cloned.layers.findIndex(l => l.id === layerId);
  if (idx < 0) return cloned;

  const original = cloned.layers[idx];
  const copy = structuredClone(original);
  copy.id = 'l-' + randomId(8);
  copy.name = `${original.name} — cópia`;

  cloned.layers.splice(idx + 1, 0, copy);
  return cloned;
}

export function setField(handout, layerId, label) {
  const cloned = structuredClone(handout);
  // Os campos que apontam para um trecho de uma tela (`caminho`) são do modelo; aqui só o campo da camada inteira.
  if (label === null || label === undefined || label === '') {
    cloned.fields = cloned.fields.filter(f => f.layerId !== layerId || f.caminho);
    return cloned;
  }

  const existingIdx = cloned.fields.findIndex(f => f.layerId === layerId && !f.caminho);
  if (existingIdx >= 0) {
    cloned.fields[existingIdx].label = String(label);
  } else if (cloned.fields.length < HANDOUT_LIMITS.fields) {
    cloned.fields.push({ layerId, label: String(label) });
  }
  return cloned;
}

export function fillFields(handout, values = {}) {
  const cloned = structuredClone(handout);
  for (const [key, value] of Object.entries(values)) {
    // `layerId#caminho`: um trecho dos dados de uma tela, escrito como texto (ou imagem); o que não valida fica como estava.
    const [layerId, caminho] = key.split('#');
    const layer = cloned.layers.find(l => l.id === layerId);
    if (!layer) continue;
    if (caminho) {
      if (layer.kind === 'tela' && layer.tela) {
        try { layer.tela = telaComCampo(layer.tela, caminho, value); } catch { /* valor inválido: mantém */ }
      }
      continue;
    }

    if (layer.kind === 'text' && layer.text) {
      const content = String(value ?? '');
      if (layer.text.marks?.length) layer.text.marks = adjustMarks(layer.text.marks, layer.text.content, content);
      layer.text.content = content;
    } else if (layer.kind === 'image' && layer.image) {
      layer.image.src = value;
    } else if (layer.kind === 'tela' && layer.tela && isPlainObject(value)) {
      // A tela é preenchida com um objeto: os dados novos substituem os antigos.
      layer.tela = { ...layer.tela, dados: structuredClone(value) };
    }
  }
  return cloned;
}

export function libraryRefs(handout) {
  const refs = new Set();
  for (const layer of handout.layers) {
    if (layer.kind === 'image' && layer.image?.src?.library) {
      refs.add(layer.image.src.library);
    }
    if (layer.kind === 'text' && layer.text?.font?.library) {
      refs.add(layer.text.font.library);
    }
    if (layer.kind === 'tela' && layer.tela) {
      for (const ref of imagensDaTela(layer.tela)) refs.add(ref);
    }
  }
  return Array.from(refs);
}

function fail(path, message) {
  throw new ValidationError(message, path);
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function validateHandout(value) {
  if (!isPlainObject(value)) fail('', 'Documento deve ser um objeto JSON.');

  if (value.schema !== 1) fail('schema', 'Schema deve ser 1.');
  if (typeof value.id !== 'string' || (!UUID_RE.test(value.id) && !value.id.startsWith('casa-tpl-') && !value.id.includes('-tpl-'))) fail('id', 'ID inválido (esperado UUID ou ID de template).');
  if (!Number.isInteger(value.revision) || value.revision < 0) fail('revision', 'Revisão deve ser um inteiro positivo ou zero.');

  if (typeof value.name !== 'string' || value.name.trim().length === 0 || value.name.length > HANDOUT_LIMITS.name) {
    fail('name', `Nome deve ter entre 1 e ${HANDOUT_LIMITS.name} caracteres.`);
  }

  if (typeof value.category !== 'string' || value.category.length > HANDOUT_LIMITS.category) {
    fail('category', `Categoria deve ter até ${HANDOUT_LIMITS.category} caracteres.`);
  }

  if (!Array.isArray(value.tags) || value.tags.length > HANDOUT_LIMITS.tags) {
    fail('tags', `Tags deve ser uma lista com até ${HANDOUT_LIMITS.tags} itens.`);
  }
  value.tags.forEach((tag, i) => {
    if (typeof tag !== 'string' || tag.length > HANDOUT_LIMITS.tag) {
      fail(`tags[${i}]`, `Cada tag deve ter até ${HANDOUT_LIMITS.tag} caracteres.`);
    }
  });

  if (value.folder !== undefined && value.folder !== null) {
    if (typeof value.folder !== 'string' || value.folder.length > 80) {
      fail('folder', 'Pasta deve ser null ou ID com até 80 caracteres.');
    }
  }

  if (value.favorite !== undefined) {
    if (typeof value.favorite !== 'boolean') {
      fail('favorite', 'Favorito deve ser booleano.');
    }
  }

  if (value.guides !== undefined && value.guides !== null) {
    if (!isPlainObject(value.guides)) {
      fail('guides', 'Guias deve ser um objeto com listas x e y.');
    }
    if (value.guides.x !== undefined) {
      if (!Array.isArray(value.guides.x) || !value.guides.x.every(n => typeof n === 'number' && Number.isFinite(n))) {
        fail('guides.x', 'Guias x deve ser uma lista de números finitos.');
      }
    }
    if (value.guides.y !== undefined) {
      if (!Array.isArray(value.guides.y) || !value.guides.y.every(n => typeof n === 'number' && Number.isFinite(n))) {
        fail('guides.y', 'Guias y deve ser uma lista de números finitos.');
      }
    }
  }

  if (!isPlainObject(value.page)) fail('page', 'Página inválida.');
  const [minSize, maxSize] = HANDOUT_LIMITS.size;
  if (!Number.isFinite(value.page.width) || value.page.width < minSize || value.page.width > maxSize) {
    fail('page.width', `Dimensão fora dos limites (${minSize} a ${maxSize} px).`);
  }
  if (!Number.isFinite(value.page.height) || value.page.height < minSize || value.page.height > maxSize) {
    fail('page.height', `Dimensão fora dos limites (${minSize} a ${maxSize} px).`);
  }
  if (typeof value.page.background !== 'string' || !HEX_COLOR_RE.test(value.page.background)) {
    fail('page.background', 'Cor inválida (use #rrggbb ou #rrggbbaa).');
  }

  if (value.page.uv !== undefined && value.page.uv !== null) {
    if (!isPlainObject(value.page.uv)) fail('page.uv', 'Configuração de UV deve ser um objeto.');
    if (typeof value.page.uv.tint !== 'string' || !HEX_RGB_RE.test(value.page.uv.tint)) {
      fail('page.uv.tint', 'Cor de UV inválida (use #rrggbb).');
    }
    if (
      typeof value.page.uv.strength !== 'number' ||
      !Number.isFinite(value.page.uv.strength) ||
      value.page.uv.strength < 0 ||
      value.page.uv.strength > 1
    ) {
      fail('page.uv.strength', 'Força de escurecimento UV deve estar entre 0 e 1.');
    }
  }

  if (!Array.isArray(value.layers)) fail('layers', 'Camadas deve ser um array.');
  if (value.layers.length > HANDOUT_LIMITS.layers) {
    fail('layers', `O documento aceita até ${HANDOUT_LIMITS.layers} camadas.`);
  }

  const seenIds = new Set();
  const validKinds = ['image', 'text', 'shape', 'adjust', 'effect', 'tela'];
  const blendIds = BLEND_MODES.map(([b]) => b);

  value.layers.forEach((layer, i) => {
    const path = `layers[${i}]`;
    if (!isPlainObject(layer)) fail(path, 'Camada deve ser um objeto JSON.');

    if (typeof layer.id !== 'string' || !LAYER_ID_RE.test(layer.id)) {
      fail(`${path}.id`, 'ID de camada inválido.');
    }
    if (seenIds.has(layer.id)) {
      fail(`${path}.id`, `ID de camada duplicado: ${layer.id}.`);
    }
    seenIds.add(layer.id);

    if (typeof layer.name !== 'string' || layer.name.length > 80) {
      fail(`${path}.name`, 'Nome da camada deve ter até 80 caracteres.');
    }

    if (!validKinds.includes(layer.kind)) {
      fail(`${path}.kind`, `Tipo de camada inválido: ${layer.kind}.`);
    }

    if (typeof layer.visible !== 'boolean') fail(`${path}.visible`, 'Visibilidade deve ser booleana.');
    if (typeof layer.locked !== 'boolean') fail(`${path}.locked`, 'Bloqueio deve ser booleano.');

    if (typeof layer.opacity !== 'number' || !Number.isFinite(layer.opacity) || layer.opacity < 0 || layer.opacity > 1) {
      fail(`${path}.opacity`, 'Opacidade deve estar entre 0 e 1.');
    }

    if (!blendIds.includes(layer.blend)) {
      fail(`${path}.blend`, `Modo de mesclagem inválido: ${layer.blend}.`);
    }

    if (!Number.isFinite(layer.x)) fail(`${path}.x`, 'Posição x inválida.');
    if (!Number.isFinite(layer.y)) fail(`${path}.y`, 'Posição y inválida.');

    if (!Number.isFinite(layer.width) || layer.width <= 0 || layer.width > HANDOUT_LIMITS.box) {
      fail(`${path}.width`, `Largura fora dos limites (1 a ${HANDOUT_LIMITS.box} px).`);
    }
    if (!Number.isFinite(layer.height) || layer.height <= 0 || layer.height > HANDOUT_LIMITS.box) {
      fail(`${path}.height`, `Altura fora dos limites (1 a ${HANDOUT_LIMITS.box} px).`);
    }

    if (!Number.isFinite(layer.rotation) || layer.rotation < -360 || layer.rotation > 360) {
      fail(`${path}.rotation`, 'Rotação deve estar entre -360 e 360 graus.');
    }

    if (typeof layer.clip !== 'boolean') fail(`${path}.clip`, 'Recorte deve ser booleano.');
    if (!['both', 'normal', 'uv'].includes(layer.light)) {
      fail(`${path}.light`, 'Luz deve ser both, normal ou uv.');
    }

    // Must have exactly the block of its kind and no others
    for (const k of validKinds) {
      if (k === layer.kind) {
        if (!isPlainObject(layer[k])) fail(`${path}.${k}`, `Bloco de ${k} ausente.`);
      } else {
        if (k in layer) fail(path, `Camada ${layer.kind} não deve conter bloco ${k}.`);
      }
    }

    // Type specific validations
    if (layer.kind === 'image') {
      const img = layer.image;
      if (img.src !== null) {
        if (!isPlainObject(img.src) || (!img.src.library && !img.src.upload)) {
          fail(`${path}.image.src`, 'src da imagem deve ser null ou conter library ou upload.');
        }
      }
      if (!['stretch', 'cover', 'contain'].includes(img.fit)) {
        fail(`${path}.image.fit`, 'fit da imagem inválido.');
      }
      if (img.crop !== null) {
        if (!isPlainObject(img.crop)) fail(`${path}.image.crop`, 'crop inválido.');
        for (const coord of ['x', 'y', 'width', 'height']) {
          const val = img.crop[coord];
          if (typeof val !== 'number' || !Number.isFinite(val) || val < 0 || val > 1) {
            fail(`${path}.image.crop.${coord}`, 'Coordenada de crop fora de 0 a 1.');
          }
        }
      }
      if (typeof img.flipX !== 'boolean' || typeof img.flipY !== 'boolean') {
        fail(`${path}.image`, 'flipX e flipY devem ser booleanos.');
      }
      if (!isPlainObject(img.filter)) fail(`${path}.image.filter`, 'filter inválido.');
      const f = img.filter;
      if (f.grayscale < 0 || f.grayscale > 1) fail(`${path}.image.filter.grayscale`, 'grayscale 0 a 1.');
      if (f.sepia < 0 || f.sepia > 1) fail(`${path}.image.filter.sepia`, 'sepia 0 a 1.');
      if (f.brightness < -1 || f.brightness > 1) fail(`${path}.image.filter.brightness`, 'brightness -1 a 1.');
      if (f.contrast < -1 || f.contrast > 1) fail(`${path}.image.filter.contrast`, 'contrast -1 a 1.');
      if (f.saturation < -1 || f.saturation > 1) fail(`${path}.image.filter.saturation`, 'saturation -1 a 1.');
      if (f.hue < -180 || f.hue > 180) fail(`${path}.image.filter.hue`, 'hue -180 a 180.');
      if (f.blur < 0 || f.blur > 40) fail(`${path}.image.filter.blur`, 'blur 0 a 40 px.');
      if (typeof f.invert !== 'boolean') fail(`${path}.image.filter.invert`, 'invert deve ser booleano.');
      if (f.removeLightBg !== undefined && typeof f.removeLightBg !== 'boolean') {
        fail(`${path}.image.filter.removeLightBg`, 'removeLightBg deve ser booleano.');
      }

      if (img.tint !== null) {
        if (!isPlainObject(img.tint) || !HEX_COLOR_RE.test(img.tint.color) || typeof img.tint.amount !== 'number' || img.tint.amount < 0 || img.tint.amount > 1) {
          fail(`${path}.image.tint`, 'tint deve ter color hex e amount 0 a 1.');
        }
      }
    } else if (layer.kind === 'text') {
      const txt = layer.text;
      if (typeof txt.content !== 'string' || txt.content.length > HANDOUT_LIMITS.text) {
        fail(`${path}.text.content`, `Texto deve ter até ${HANDOUT_LIMITS.text} caracteres.`);
      }
      if (!isPlainObject(txt.font) || typeof txt.font.family !== 'string' || typeof txt.font.weight !== 'number' || txt.font.weight < 100 || txt.font.weight > 900 || typeof txt.font.italic !== 'boolean') {
        fail(`${path}.text.font`, 'Fonte inválida.');
      }
      if (typeof txt.size !== 'number' || txt.size < 4 || txt.size > 600) {
        fail(`${path}.text.size`, 'Tamanho de fonte fora de 4 a 600 px.');
      }
      if (typeof txt.color !== 'string' || !HEX_COLOR_RE.test(txt.color)) {
        fail(`${path}.text.color`, 'Cor de texto inválida.');
      }
      if (!['left', 'center', 'right', 'justify'].includes(txt.align)) {
        fail(`${path}.text.align`, 'Alinhamento inválido.');
      }
      if (!['top', 'middle', 'bottom'].includes(txt.valign)) {
        fail(`${path}.text.valign`, 'Alinhamento vertical inválido.');
      }
      if (typeof txt.lineHeight !== 'number' || txt.lineHeight < 0.6 || txt.lineHeight > 4) {
        fail(`${path}.text.lineHeight`, 'lineHeight fora de 0.6 a 4.');
      }
      if (typeof txt.letterSpacing !== 'number' || txt.letterSpacing < -200 || txt.letterSpacing > 1000) {
        fail(`${path}.text.letterSpacing`, 'letterSpacing fora de -200 a 1000.');
      }
      if (!['area', 'point'].includes(txt.box)) fail(`${path}.text.box`, 'box deve ser area ou point.');
      if (!['overflow', 'shrink'].includes(txt.fit)) fail(`${path}.text.fit`, 'fit deve ser overflow ou shrink.');
      if (txt.highlight !== undefined && txt.highlight !== null) {
        const hl = txt.highlight;
        if (!isPlainObject(hl) || typeof hl.color !== 'string' || !HEX_COLOR_RE.test(hl.color) ||
            typeof hl.opacity !== 'number' || hl.opacity < 0 || hl.opacity > 1 ||
            typeof hl.padding !== 'number' || hl.padding < 0 || hl.padding > 100) {
          fail(`${path}.text.highlight`, 'highlight deve ser null ou ter color hex, opacity 0 a 1 e padding 0 a 100.');
        }
      }
      const marksProblem = marksError(txt.marks, typeof txt.content === 'string' ? txt.content.length : 0);
      if (marksProblem) fail(`${path}.text.marks`, marksProblem);
      if (!isPlainObject(txt.ink) || !['clean', 'typewriter', 'handwriting', 'stamp'].includes(txt.ink.style) || typeof txt.ink.wear !== 'number' || txt.ink.wear < 0 || txt.ink.wear > 1 || !Number.isInteger(txt.ink.seed)) {
        fail(`${path}.text.ink`, 'ink inválido.');
      }
      if (txt.ink?.grain !== undefined && (typeof txt.ink.grain !== 'number' || !(txt.ink.grain >= 0 && txt.ink.grain <= 1))) {
        fail(`${path}.text.ink.grain`, 'grain deve estar entre 0 e 1.');
      }
    } else if (layer.kind === 'shape') {
      const shp = layer.shape;
      if (!['rect', 'ellipse', 'line', 'path'].includes(shp.type)) fail(`${path}.shape.type`, 'Tipo de forma inválido.');
      if (shp.type === 'path') {
        const problem = pointsError(shp.points);
        if (problem) fail(`${path}.shape.points`, problem);
        const brushProblem = brushError(shp.brush);
        if (brushProblem) fail(`${path}.shape.brush`, brushProblem);
      }
      if (shp.fill !== null && (typeof shp.fill !== 'string' || !HEX_COLOR_RE.test(shp.fill))) {
        fail(`${path}.shape.fill`, 'fill deve ser null ou cor hex.');
      }
      if (shp.stroke !== null && (typeof shp.stroke !== 'string' || !HEX_COLOR_RE.test(shp.stroke))) {
        fail(`${path}.shape.stroke`, 'stroke deve ser null ou cor hex.');
      }
      if (typeof shp.strokeWidth !== 'number' || shp.strokeWidth < 0 || shp.strokeWidth > 200) {
        fail(`${path}.shape.strokeWidth`, 'strokeWidth fora de 0 a 200.');
      }
      if (typeof shp.radius !== 'number' || shp.radius < 0) {
        fail(`${path}.shape.radius`, 'radius deve ser maior ou igual a zero.');
      }
      if (!Array.isArray(shp.dash) || shp.dash.length > 8 || !shp.dash.every(d => typeof d === 'number' && d >= 0)) {
        fail(`${path}.shape.dash`, 'dash deve ser uma lista com até 8 números.');
      }
    } else if (layer.kind === 'adjust') {
      const adj = layer.adjust;
      if (adj.grayscale < 0 || adj.grayscale > 1) fail(`${path}.adjust.grayscale`, 'grayscale 0 a 1.');
      if (adj.sepia < 0 || adj.sepia > 1) fail(`${path}.adjust.sepia`, 'sepia 0 a 1.');
      if (adj.brightness < -1 || adj.brightness > 1) fail(`${path}.adjust.brightness`, 'brightness -1 a 1.');
      if (adj.contrast < -1 || adj.contrast > 1) fail(`${path}.adjust.contrast`, 'contrast -1 a 1.');
      if (adj.saturation < -1 || adj.saturation > 1) fail(`${path}.adjust.saturation`, 'saturation -1 a 1.');
      if (adj.hue < -180 || adj.hue > 180) fail(`${path}.adjust.hue`, 'hue -180 a 180.');
      if (typeof adj.invert !== 'boolean') fail(`${path}.adjust.invert`, 'invert deve ser booleano.');

      if (adj.curve !== null) {
        if (!Array.isArray(adj.curve) || adj.curve.length < 2 || adj.curve.length > 16) {
          fail(`${path}.adjust.curve`, 'Curva deve ter de 2 a 16 pontos.');
        }
        for (let ptIdx = 0; ptIdx < adj.curve.length; ptIdx++) {
          const pt = adj.curve[ptIdx];
          if (!Array.isArray(pt) || pt.length !== 2 || typeof pt[0] !== 'number' || typeof pt[1] !== 'number' || pt[0] < 0 || pt[0] > 255 || pt[1] < 0 || pt[1] > 255) {
            fail(`${path}.adjust.curve[${ptIdx}]`, 'Ponto da curva deve ter entrada e saída de 0 a 255.');
          }
          if (ptIdx > 0 && pt[0] <= adj.curve[ptIdx - 1][0]) {
            fail(`${path}.adjust.curve`, 'Entradas da curva devem ser estritamente crescentes.');
          }
        }
      }
    } else if (layer.kind === 'effect') {
      const eff = layer.effect;
      const effectTypes = ['crumple', 'fold', 'stain', 'burn', 'tear', 'damp', 'fade', 'blood', 'grain', 'tela-rachada', 'foto-de-tela', 'cut'];
      if (!effectTypes.includes(eff.type)) fail(`${path}.effect.type`, 'Tipo de efeito inválido.');
      if (!Number.isInteger(eff.seed)) fail(`${path}.effect.seed`, 'seed deve ser inteiro.');
      if (typeof eff.amount !== 'number' || eff.amount < 0 || eff.amount > 1) {
        fail(`${path}.effect.amount`, 'amount deve estar entre 0 e 1.');
      }
      if (!isPlainObject(eff.params)) fail(`${path}.effect.params`, 'params deve ser um objeto.');
      if (eff.type === 'tela-rachada' || eff.type === 'foto-de-tela') {
        const problem = telaEffectParamsError(eff.type, eff.params);
        if (problem) fail(`${path}.effect.params.${problem[0]}`, problem[1]);
      }
      if (eff.type === 'cut') {
        const problem = cutError(eff, value.page.width, value.page.height);
        if (problem) fail(`${path}.effect`, problem);
      }
    } else if (layer.kind === 'tela') {
      const problem = erroTela(layer.tela);
      if (problem) fail(problem.caminho ? `${path}.tela.${problem.caminho}` : `${path}.tela`, problem.motivo);
    }
  });

  // Fields validation
  if (!Array.isArray(value.fields) || value.fields.length > HANDOUT_LIMITS.fields) {
    fail('fields', `Campos deve ser uma lista com até ${HANDOUT_LIMITS.fields} itens.`);
  }

  value.fields.forEach((field, i) => {
    const fPath = `fields[${i}]`;
    if (!isPlainObject(field)) fail(fPath, 'Campo deve ser um objeto.');
    if (typeof field.label !== 'string' || field.label.length > 120) {
      fail(`${fPath}.label`, 'Rótulo do campo deve ter até 120 caracteres.');
    }
    const target = value.layers.find(l => l.id === field.layerId);
    if (!target || !['text', 'image', 'tela'].includes(target.kind)) {
      fail(`${fPath}.layerId`, 'Campo aponta para camada inexistente ou inválida.');
    }
    if (field.caminho !== undefined) {
      if (target.kind !== 'tela' || !descritorDoCaminho(target.tela?.tipo, field.caminho)) {
        fail(`${fPath}.caminho`, 'O caminho do campo deve existir nos dados da tela.');
      }
    }
  });

  // Source validation
  if (!isPlainObject(value.source) || !['blank', 'template', 'import'].includes(value.source.kind)) {
    fail('source.kind', 'Origem deve ser blank, template ou import.');
  }
  if (value.source.kind === 'template' && (typeof value.source.templateId !== 'string' || !value.source.templateId)) {
    fail('source.templateId', 'templateId obrigatório para origem template.');
  }

  // Back validation
  if (value.back !== null) {
    if (!isPlainObject(value.back) || typeof value.back.handoutId !== 'string' || (!UUID_RE.test(value.back.handoutId) && !value.back.handoutId.startsWith('casa-tpl-'))) {
      fail('back', 'Verso deve ser null ou { handoutId: uuid }.');
    }
  }

  return value;
}

