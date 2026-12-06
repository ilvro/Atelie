/**
 * Motor de desenho vetorial (SVG sanitizado + traços de pincel) e inserção/substituição de camadas de imagem.
 * Puro e determinístico pela `semente` (sem dependência de DOM/Node-only APIs).
 */
import { BLEND_MODES, imageLayer, newLayerId, shapeLayer } from '../handouts.js';
import { brushInfo, MAX_PATH_POINTS, normalizeStroke } from '../brush.js';
import { mulberry32 } from '../noise.js';
import { caixaDe, fracaoDoTamanho, posicionar } from './posicionar.js';
import { caixasDosCampos, CORES, FIXACOES, indiceDeCima, MOLDURAS, pecasDoDocumento } from './elementos.js';
import { caixaDoTrecho, linhasDaPagina, medidaAproximada } from './texto-na-pagina.js';

export const MAX_SVG_BYTES_PADRAO = 128 * 1024;
export const MAXIMO_DE_TRACOS = 40;

export const ESTILOS_SVG = Object.freeze({
  limpo: Object.freeze({ blend: 'normal', removeLightBg: false, tintPadrao: null, tintAmount: 1, opacity: 1 }),
  tinta: Object.freeze({ blend: 'multiply', removeLightBg: true, tintPadrao: null, tintAmount: 1, opacity: 0.92 }),
  sepia: Object.freeze({ blend: 'multiply', removeLightBg: true, tintPadrao: '#3b2818', tintAmount: 0.9, opacity: 0.90 }),
  lapis: Object.freeze({ blend: 'multiply', removeLightBg: true, tintPadrao: '#4a4a52', tintAmount: 0.85, opacity: 0.82 }),
  carvao: Object.freeze({ blend: 'multiply', removeLightBg: true, tintPadrao: '#1f1d1b', tintAmount: 0.95, opacity: 0.88 }),
  vermelho: Object.freeze({ blend: 'multiply', removeLightBg: true, tintPadrao: '#9b1c22', tintAmount: 0.95, opacity: 0.90 }),
});

export const TIPOS_DE_TRACO = Object.freeze(['livre', 'seta', 'circulo', 'x', 'contagem', 'linha']);
export const PONTAS_DE_TRACO = Object.freeze(['pen', 'pencil', 'chalk', 'drybrush', 'marker', 'nib']);
export const LUZES_DE_TRACO = Object.freeze(['both', 'normal', 'uv']);

const CORES_TINTA = Object.freeze({
  ...CORES,
  sepia: '#3b2818',
  grafite: '#4a4a52',
  lapis: '#4a4a52',
  carvao: '#1f1d1b',
  nanquim: '#15131a',
  sangue: '#7a1014',
  amarelo: '#d9a404',
  branco: '#f4f1ea',
});

const BLEND_IDS = new Set(BLEND_MODES.map(([id]) => id));

const MOLDURA_PECA = Object.freeze({
  polaroide: { id: 'casa-moldura-polaroide', proporcao: 500 / 600, janela: { x: 42 / 500, y: 42 / 600, w: 410 / 500, h: 410 / 600 } },
  serrilhada: { id: 'casa-moldura-foto-antiga-serrilhada', proporcao: 600 / 460, janela: { x: 52 / 600, y: 52 / 460, w: 496 / 600, h: 356 / 600 } },
});

const FIXACAO_PECA = Object.freeze({
  fita: 'casa-fita-crepe-curta',
  clipe: 'casa-prendedor-clipe-prata-1',
  cantoneiras: 'casa-etiqueta-cantoneira-preta',
  alfinete: 'casa-investigacao-alfinete-vermelho',
});

const TAGS_PROIBIDAS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'animate',
  'animatemotion',
  'animatetransform',
  'animatecolor',
  'set',
  'handler',
  'listener',
  'applet',
  'meta',
  'link',
  'base',
  'form',
  'input',
  'textarea',
  'button',
  'portal',
  'frame',
  'frameset',
]);

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lista = itens => itens.map(i => `"${i}"`).join(', ');
const arred = (v, casas = 1) => Math.round(v * 10 ** casas) / 10 ** casas;
const giro = g => arred(((g % 360) + 360) % 360);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const proporcaoDe = i => (i?.width > 0 && i?.height > 0 ? i.width / i.height : 1);

function resolverCor(cor, padrao = null) {
  if (cor === undefined || cor === null || cor === '') return padrao;
  if (typeof cor !== 'string') throw new Error('Cor inválida: use nome de cor ou #rrggbb.');
  const trimmed = cor.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.toLowerCase();
  const encontrada = CORES_TINTA[norm(trimmed)];
  if (!encontrada) throw new Error(`Cor "${cor}" não existe. Use ${lista(Object.keys(CORES_TINTA))} ou #rrggbb.`);
  return encontrada;
}

function decodificarEntidades(valor) {
  return String(valor ?? '')
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;|&newline;/gi, '');
}

function removerControles(valor) {
  return valor.replace(/[\u0000-\u0020]+/g, '');
}

function validarUrlsCss(css, origem) {
  const texto = decodificarEntidades(css).replace(/\/\*[\s\S]*?\*\//g, '');
  const compacto = removerControles(texto).toLowerCase();
  if (compacto.includes('@import')) throw new Error(`SVG rejeitado: @import não é permitido em ${origem}.`);
  if (compacto.includes('expression(') || compacto.includes('-moz-binding') || compacto.includes('behavior:')) {
    throw new Error(`SVG rejeitado: expressão CSS insegura em ${origem}.`);
  }
  if (compacto.includes('javascript:') || compacto.includes('vbscript:') || compacto.includes('data:text/html')) {
    throw new Error(`SVG rejeitado: esquema proibido em ${origem}.`);
  }
  const urlRe = /url\s*\(([^)]*)\)/gi;
  let match;
  while ((match = urlRe.exec(texto)) !== null) {
    const interno = match[1].trim().replace(/^['"]|['"]$/g, '').trim();
    if (!/^#[A-Za-z0-9_.:-]+$/.test(interno)) {
      throw new Error(`SVG rejeitado: url() externa ou inválida ("${interno}") em ${origem}. Use apenas referências internas #id.`);
    }
  }
}

function parseAtributos(trechoAtributos) {
  const attrs = [];
  const re = /([A-Za-z_:][A-Za-z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(trechoAtributos)) !== null) {
    attrs.push({
      nome: m[1],
      valor: m[2] ?? m[3] ?? m[4] ?? '',
    });
  }
  return attrs;
}

function parseDimensaoSvg(valor) {
  if (typeof valor !== 'string') return null;
  const limpo = valor.trim();
  if (!limpo || limpo.endsWith('%')) return null;
  const m = /^([0-9]+(?:\.[0-9]+)?)(?:px)?$/i.exec(limpo);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseViewBox(valor) {
  if (typeof valor !== 'string') return null;
  const partes = valor.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (partes.length !== 4 || partes.some(n => !Number.isFinite(n))) return null;
  if (!(partes[2] > 0 && partes[3] > 0)) return null;
  return { x: partes[0], y: partes[1], width: partes[2], height: partes[3] };
}

/**
 * Sanitiza e valida um SVG bruto para uso seguro no Ateliê.
 * Bloqueia tags ativas/perigosas, handlers `on*`, URLs externas e `@import`.
 * Injeta `xmlns="http://www.w3.org/2000/svg"` (e dimensões/viewBox quando ausentes).
 */
export function sanitizarSvg(svgBruto, { maxBytes = MAX_SVG_BYTES_PADRAO } = {}) {
  if (typeof svgBruto !== 'string' || !svgBruto.trim()) {
    throw new Error('SVG inválido: informe uma string SVG não vazia.');
  }
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new Error('maxBytes deve ser um número positivo.');
  }
  const tamanhoBytes = new TextEncoder().encode(svgBruto).length;
  if (tamanhoBytes > maxBytes) {
    throw new Error(`SVG excede o limite de ${maxBytes} bytes (recebido ${tamanhoBytes} bytes).`);
  }

  if (/<!\s*(doctype|entity)/i.test(svgBruto)) {
    throw new Error('SVG rejeitado: declarações DOCTYPE/ENTITY não são permitidas.');
  }
  if (/<!\[CDATA\[/i.test(svgBruto)) {
    throw new Error('SVG rejeitado: blocos CDATA não são permitidos.');
  }

  // Remove declaração XML inicial e comentários
  let limpo = svgBruto
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  if (/<\?/.test(limpo)) {
    throw new Error('SVG rejeitado: instruções de processamento XML não são permitidas.');
  }

  const raizMatch = /^<svg(\s[^>]*)?>([\s\S]*)<\/svg>$/i.exec(limpo);
  if (!raizMatch) {
    throw new Error('SVG inválido: o conteúdo deve ser um elemento raiz <svg ...>...</svg> não vazio.');
  }

  const corpoRaiz = raizMatch[2];
  if (!corpoRaiz.trim()) {
    throw new Error('SVG inválido: o elemento <svg> está vazio.');
  }

  // Valida balanceamento de tags <svg>...</svg> para impedir lixo após o fechamento do raiz
  let profundidadeSvg = 0;
  const svgTagRe = /<(\/?)svg(?:\s[^>]*)?(\/?)>/gi;
  let svgMatch;
  let fechouRaizAntesDoFim = false;
  while ((svgMatch = svgTagRe.exec(limpo)) !== null) {
    const fechando = svgMatch[1] === '/';
    const autoFechando = svgMatch[2] === '/';
    if (!fechando && !autoFechando) {
      profundidadeSvg++;
    } else if (fechando) {
      profundidadeSvg--;
      if (profundidadeSvg === 0 && svgMatch.index + svgMatch[0].length < limpo.length) {
        fechouRaizAntesDoFim = true;
        break;
      }
      if (profundidadeSvg < 0) throw new Error('SVG inválido: fechamento </svg> inesperado.');
    }
  }
  if (profundidadeSvg !== 0 || fechouRaizAntesDoFim) {
    throw new Error('SVG inválido: deve conter exatamente um elemento raiz <svg>...</svg>.');
  }

  // Inspeciona todas as tags e atributos
  const tagRe = /<\s*(\/?)\s*([A-Za-z_:][A-Za-z0-9_.:-]*)([^>]*?)(\/?)\s*>/g;
  let tagMatch;
  while ((tagMatch = tagRe.exec(limpo)) !== null) {
    const ehFechamento = tagMatch[1] === '/';
    const nomeCompleto = tagMatch[2];
    const nomeLocal = nomeCompleto.includes(':') ? nomeCompleto.split(':').pop().toLowerCase() : nomeCompleto.toLowerCase();

    if (TAGS_PROIBIDAS.has(nomeLocal)) {
      throw new Error(`SVG rejeitado: elemento <${nomeCompleto}> não é permitido.`);
    }
    if (ehFechamento) continue;

    const attrs = parseAtributos(tagMatch[3]);
    for (const { nome, valor } of attrs) {
      const nomeLower = nome.toLowerCase();
      const nomeSemNs = nomeLower.includes(':') ? nomeLower.split(':').pop() : nomeLower;

      if (/^on[a-z]/i.test(nomeSemNs)) {
        throw new Error(`SVG rejeitado: atributo de evento "${nome}" não é permitido.`);
      }

      const decodificado = decodificarEntidades(valor).trim();
      const compacto = removerControles(decodificado).toLowerCase();

      if (nomeSemNs === 'src') {
        throw new Error(`SVG rejeitado: atributo "${nome}" não é permitido.`);
      }

      if (nomeSemNs === 'href') {
        if (!/^#[A-Za-z0-9_.:-]+$/.test(decodificado)) {
          throw new Error(`SVG rejeitado: "${nome}" deve apontar apenas para referência interna #id (recebido "${valor}").`);
        }
        continue;
      }

      if (nomeSemNs === 'style') {
        validarUrlsCss(valor, `atributo style em <${nomeCompleto}>`);
        continue;
      }

      if (
        compacto.includes('javascript:') ||
        compacto.includes('vbscript:') ||
        compacto.includes('data:text/html')
      ) {
        throw new Error(`SVG rejeitado: valor proibido no atributo "${nome}".`);
      }

      if (/url\s*\(/i.test(decodificado)) {
        validarUrlsCss(valor, `atributo "${nome}" em <${nomeCompleto}>`);
      }
    }
  }

  // Valida blocos <style>...</style>
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let styleMatch;
  while ((styleMatch = styleRe.exec(limpo)) !== null) {
    validarUrlsCss(styleMatch[1], '<style>');
  }

  // Extrai dimensões e normaliza atributos do <svg> raiz
  const attrsRaizStr = raizMatch[1] ?? '';
  const attrsRaiz = parseAtributos(attrsRaizStr);
  const buscarAttr = nome => attrsRaiz.find(a => a.nome.toLowerCase() === nome.toLowerCase())?.valor;

  const wAttr = parseDimensaoSvg(buscarAttr('width'));
  const hAttr = parseDimensaoSvg(buscarAttr('height'));
  const vb = parseViewBox(buscarAttr('viewBox'));

  let largura;
  let altura;
  if (wAttr && hAttr) {
    largura = wAttr;
    altura = hAttr;
  } else if (wAttr && vb) {
    largura = wAttr;
    altura = arred(wAttr * (vb.height / vb.width), 2);
  } else if (hAttr && vb) {
    largura = arred(hAttr * (vb.width / vb.height), 2);
    altura = hAttr;
  } else if (vb) {
    largura = vb.width;
    altura = vb.height;
  } else if (wAttr) {
    largura = wAttr;
    altura = wAttr;
  } else if (hAttr) {
    largura = hAttr;
    altura = hAttr;
  } else {
    largura = 512;
    altura = 512;
  }

  const proporcao = largura / altura;

  const extrasRaiz = [];
  if (!buscarAttr('xmlns')) extrasRaiz.push('xmlns="http://www.w3.org/2000/svg"');
  if (/\bxlink:/i.test(limpo) && !buscarAttr('xmlns:xlink')) {
    extrasRaiz.push('xmlns:xlink="http://www.w3.org/1999/xlink"');
  }
  if (!vb) extrasRaiz.push(`viewBox="0 0 ${largura} ${altura}"`);
  if (!wAttr && !buscarAttr('width')) extrasRaiz.push(`width="${largura}"`);
  if (!hAttr && !buscarAttr('height')) extrasRaiz.push(`height="${altura}"`);

  const aberturaAtualizada = extrasRaiz.length
    ? `<svg${attrsRaizStr} ${extrasRaiz.join(' ')}>`
    : `<svg${attrsRaizStr}>`;

  const svgLimpo = `${aberturaAtualizada}${corpoRaiz}</svg>`;

  return { svgLimpo, largura, altura, proporcao };
}

const FILTRO_TREMOR_SVG =
  '<defs><filter id="hand-ink" x="-5%" y="-5%" width="110%" height="110%">' +
  '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="noise"/>' +
  '<feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G"/>' +
  '</filter></defs>';

/**
 * Aplica metadados de renderização de tinta no papel a um SVG já sanitizado
 * e, opcionalmente, injeta filtro leve de tremor manual (`tremor: true`).
 */
export function estilizarSvgComoTinta(svgLimpo, { estilo = 'tinta', cor, tremor = false } = {}) {
  if (typeof svgLimpo !== 'string' || !svgLimpo.trim()) {
    throw new Error('SVG inválido para estilização.');
  }
  const chaveEstilo = norm(estilo);
  const spec = ESTILOS_SVG[chaveEstilo];
  if (!spec) {
    throw new Error(`Estilo de SVG "${estilo}" não existe. Use ${lista(Object.keys(ESTILOS_SVG))}.`);
  }

  const corResolvida = resolverCor(cor, null);
  let tint = null;
  if (chaveEstilo === 'limpo') {
    tint = null;
  } else if (chaveEstilo === 'tinta') {
    tint = corResolvida ? { color: corResolvida, amount: 1 } : null;
  } else {
    tint = { color: corResolvida || spec.tintPadrao, amount: spec.tintAmount };
  }

  let svg = svgLimpo;
  let tremorAplicado = false;
  if (tremor === true && chaveEstilo !== 'limpo') {
    const jaTemFiltro = /id\s*=\s*["']hand-ink["']|<feDisplacementMap\b/i.test(svg);
    if (!jaTemFiltro) {
      const m = /^(<svg\b[^>]*>)([\s\S]*)(<\/svg>)$/i.exec(svg.trim());
      if (m) {
        svg = `${m[1]}${FILTRO_TREMOR_SVG}<g filter="url(#hand-ink)">${m[2]}</g>${m[3]}`;
        tremorAplicado = true;
      }
    }
  }

  return {
    svg,
    estilo: chaveEstilo,
    blend: spec.blend,
    removeLightBg: spec.removeLightBg,
    tint,
    opacity: spec.opacity,
    tremor: tremorAplicado,
  };
}

// --- Traços de pincel nativos (shape: path) ---

function validarPontoRel(pt, rotulo) {
  if (!Array.isArray(pt) || (pt.length !== 2 && pt.length !== 3)) {
    throw new Error(`${rotulo} deve ser [xRel, yRel] ou [xRel, yRel, pressao].`);
  }
  const [x, y, p] = pt;
  if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1) {
    throw new Error(`${rotulo}: x deve estar entre 0 e 1.`);
  }
  if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > 1) {
    throw new Error(`${rotulo}: y deve estar entre 0 e 1.`);
  }
  if (p !== undefined && (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > 1)) {
    throw new Error(`${rotulo}: pressao deve estar entre 0 e 1.`);
  }
  return [x, y, p ?? 0.5];
}

function resolverAncoraRel(valor, doc, rotulo, { campos, medir }) {
  if (typeof valor === 'string') {
    const texto = valor.trim();
    if (texto.startsWith('sobre:')) {
      const alvo = texto.slice(6).trim();
      const campo = campos.find(c => c.rotulo === alvo) ?? campos.find(c => norm(c.rotulo) === norm(alvo));
      if (!campo) throw new Error(`${rotulo}: campo "${alvo}" não encontrado.`);
      return [(campo.x + campo.width / 2) / doc.page.width, (campo.y + campo.height / 2) / doc.page.height, 0.5];
    }
    if (texto.startsWith('perto:')) {
      const trecho = texto.slice(6).trim();
      const caixa = caixaDoTrecho(doc, trecho, { medir });
      if (!caixa) throw new Error(`${rotulo}: trecho "${trecho}" não encontrado no texto.`);
      return [(caixa.x + caixa.width / 2) / doc.page.width, (caixa.y + caixa.height / 2) / doc.page.height, 0.5];
    }
  }
  return validarPontoRel(valor, rotulo);
}

function gerarTracoLivre(pedido, page) {
  const { width: pw, height: ph } = page;
  const pts = [];

  if (Array.isArray(pedido.tracos) && pedido.tracos.length) {
    pedido.tracos.forEach((traco, idx) => {
      if (!Array.isArray(traco) || !traco.length) throw new Error(`tracos[${idx}] deve ser uma lista não vazia de pontos.`);
      if (pts.length) pts.push(null);
      traco.forEach((p, j) => {
        const [x, y, pressao] = validarPontoRel(p, `tracos[${idx}][${j}]`);
        pts.push([x * pw, y * ph, pressao]);
      });
    });
  } else if (Array.isArray(pedido.pontos) && pedido.pontos.length) {
    pedido.pontos.forEach((p, i) => {
      if (p === null) {
        if (pts.length && pts[pts.length - 1] !== null) pts.push(null);
        return;
      }
      const [x, y, pressao] = validarPontoRel(p, `pontos[${i}]`);
      pts.push([x * pw, y * ph, pressao]);
    });
  } else {
    throw new Error('Traço "livre" precisa de "pontos" ou "tracos".');
  }

  while (pts.length && pts[pts.length - 1] === null) pts.pop();
  if (!pts.some(Boolean)) throw new Error('Traço "livre" precisa de ao menos um ponto.');
  return { pts, descricao: `livre (${pts.filter(Boolean).length} pts)` };
}

function gerarTracoSeta(pedido, doc, espessura, rand, contexto) {
  const { width: pw, height: ph } = doc.page;
  const deRel = resolverAncoraRel(pedido.de, doc, 'seta.de', contexto);
  const paraRel = resolverAncoraRel(pedido.para, doc, 'seta.para', contexto);
  const a = [deRel[0] * pw, deRel[1] * ph];
  const b = [paraRel[0] * pw, paraRel[1] * ph];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const comp = Math.hypot(dx, dy);
  if (comp < 4) throw new Error('seta: os pontos "de" e "para" são próximos demais.');

  if (pedido.curvatura !== undefined && (typeof pedido.curvatura !== 'number' || !Number.isFinite(pedido.curvatura) || Math.abs(pedido.curvatura) > 1.5)) {
    throw new Error('seta: "curvatura" deve ser um número entre -1,5 e 1,5.');
  }

  const nx = -dy / comp;
  const ny = dx / comp;
  const curv = pedido.curvatura !== undefined
    ? pedido.curvatura * comp
    : (rand() < 0.5 ? -1 : 1) * comp * (0.1 + rand() * 0.14);
  const c = [a[0] + dx * 0.48 + nx * curv, a[1] + dy * 0.48 + ny * curv];
  const tremor = () => (rand() * 2 - 1) * Math.max(1.2, espessura * 0.35);

  const pts = [];
  const n = Math.max(14, Math.min(48, Math.round(comp / 12)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t ** 2 * b[0];
    const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t ** 2 * b[1];
    const pressao = clamp(0.48 + Math.sin(Math.PI * Math.min(1, t * 1.25)) * 0.32 - t * 0.12, 0.2, 1);
    pts.push([x + (i && i < n ? tremor() : 0), y + (i && i < n ? tremor() : 0), pressao]);
  }

  // Ponta em V seguindo a tangente no fim da curva
  const tx = b[0] - c[0];
  const ty = b[1] - c[1];
  const tl = Math.hypot(tx, ty) || 1;
  const ang = Math.atan2(ty, tx);
  const asa = Math.min(comp * 0.28, Math.max(espessura * 5.5, Math.min(comp * 0.18, espessura * 10)));
  const abertura = (24 + rand() * 10) * (Math.PI / 180);
  const ponta = [b[0] + (tx / tl) * espessura * 0.35, b[1] + (ty / tl) * espessura * 0.35];
  const asaDe = s => [
    ponta[0] - Math.cos(ang + s * abertura) * asa * (0.88 + rand() * 0.24) + tremor() * 0.5,
    ponta[1] - Math.sin(ang + s * abertura) * asa * (0.88 + rand() * 0.24) + tremor() * 0.5,
  ];
  pts.push(null, [...asaDe(-1), 0.45], [ponta[0], ponta[1], 0.78], [...asaDe(1), 0.42]);

  return { pts, descricao: `seta [${arred(deRel[0], 2)},${arred(deRel[1], 2)}]→[${arred(paraRel[0], 2)},${arred(paraRel[1], 2)}]` };
}

function gerarTracoCirculo(pedido, doc, espessura, rand, contexto) {
  const { width: pw, height: ph } = doc.page;
  const centroRel = resolverAncoraRel(pedido.centro, doc, 'circulo.centro', contexto);
  const raioXRel = pedido.raioX ?? pedido.raio;
  if (typeof raioXRel !== 'number' || !Number.isFinite(raioXRel) || raioXRel <= 0 || raioXRel > 0.6) {
    throw new Error('circulo: "raioX" deve ser um número entre 0 e 0,6.');
  }
  const raioYRel = pedido.raioY;
  if (raioYRel !== undefined && (typeof raioYRel !== 'number' || !Number.isFinite(raioYRel) || raioYRel <= 0 || raioYRel > 0.6)) {
    throw new Error('circulo: "raioY" deve ser um número entre 0 e 0,6.');
  }
  const voltas = pedido.voltas ?? 1.15;
  if (typeof voltas !== 'number' || !Number.isFinite(voltas) || voltas < 0.25 || voltas > 4) {
    throw new Error('circulo: "voltas" deve estar entre 0,25 e 4.');
  }

  const cx = centroRel[0] * pw;
  const cy = centroRel[1] * ph;
  const rx = raioXRel * pw;
  const ry = raioYRel !== undefined ? raioYRel * ph : rx;
  const passos = Math.max(28, Math.min(180, Math.round(voltas * 48)));
  const inicio = -Math.PI / 2 + (rand() * 2 - 1) * 0.5;
  const fase1 = rand() * Math.PI * 2;
  const fase2 = rand() * Math.PI * 2;
  const amp = Math.min(rx, ry) * 0.035;
  const tremor = () => (rand() * 2 - 1) * Math.max(0.8, espessura * 0.28);

  const pts = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const a = inicio + t * voltas * Math.PI * 2;
    const onda = Math.sin(a * 2 + fase1) * amp + Math.cos(a * 3 + fase2) * amp * 0.5;
    // Leve deslocamento na sobra da volta para parecer feito à mão
    const espiral = (t - 0.5) * Math.min(rx, ry) * 0.04;
    const x = cx + Math.cos(a) * (rx + onda + espiral) + tremor();
    const y = cy + Math.sin(a) * (ry + onda - espiral * 0.5) + tremor();
    const pressao = clamp(0.45 + Math.sin(Math.PI * t) * 0.35 + (rand() - 0.5) * 0.1, 0.25, 0.95);
    pts.push([x, y, pressao]);
  }

  return { pts, descricao: `círculo em [${arred(centroRel[0], 2)},${arred(centroRel[1], 2)}]` };
}

function gerarTracoX(pedido, doc, espessura, rand, contexto) {
  const { width: pw, height: ph } = doc.page;
  const menor = Math.min(pw, ph);
  const centroRel = resolverAncoraRel(pedido.centro, doc, 'x.centro', contexto);
  const raioRel = pedido.raio ?? 0.035;
  if (typeof raioRel !== 'number' || !Number.isFinite(raioRel) || raioRel <= 0 || raioRel > 0.5) {
    throw new Error('x: "raio" deve ser um número entre 0 e 0,5.');
  }

  const cx = centroRel[0] * pw;
  const cy = centroRel[1] * ph;
  const r = raioRel * menor;
  const tremor = () => (rand() * 2 - 1) * Math.max(1, espessura * 0.3);

  const perna = (a, b) => {
    const out = [];
    const midX = (a[0] + b[0]) / 2 + (rand() * 2 - 1) * r * 0.08;
    const midY = (a[1] + b[1]) / 2 + (rand() * 2 - 1) * r * 0.08;
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * midX + t ** 2 * b[0] + tremor();
      const y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * midY + t ** 2 * b[1] + tremor();
      const pressao = clamp(0.55 + Math.sin(Math.PI * t) * 0.28, 0.25, 0.95);
      out.push([x, y, pressao]);
    }
    return out;
  };

  const f1 = 0.92 + rand() * 0.16;
  const f2 = 0.92 + rand() * 0.16;
  const p1 = perna([cx - r * f1, cy - r * f1], [cx + r * f1, cy + r * f1]);
  const p2 = perna([cx + r * f2, cy - r * f2], [cx - r * f2, cy + r * f2]);
  return { pts: [...p1, null, ...p2], descricao: `X em [${arred(centroRel[0], 2)},${arred(centroRel[1], 2)}]` };
}

function gerarTracoContagem(pedido, page, espessura, rand) {
  const { width: pw, height: ph } = page;
  const xRel = pedido.x;
  const yRel = pedido.y;
  if (typeof xRel !== 'number' || !Number.isFinite(xRel) || xRel < 0 || xRel > 1) {
    throw new Error('contagem: "x" deve estar entre 0 e 1.');
  }
  if (typeof yRel !== 'number' || !Number.isFinite(yRel) || yRel < 0 || yRel > 1) {
    throw new Error('contagem: "y" deve estar entre 0 e 1.');
  }
  const quantidade = pedido.quantidade;
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
    throw new Error('contagem: "quantidade" deve ser um inteiro entre 1 e 100.');
  }
  const alturaRel = pedido.altura ?? 0.045;
  if (typeof alturaRel !== 'number' || !Number.isFinite(alturaRel) || alturaRel <= 0.005 || alturaRel > 0.35) {
    throw new Error('contagem: "altura" deve estar entre 0,005 e 0,35.');
  }

  const h = alturaRel * ph;
  const passoBarra = Math.max(espessura * 2.4, h * 0.24);
  const larguraGrupo = passoBarra * 3;
  const folgaGrupo = passoBarra * 2.4;
  const passoLinha = h * 1.45;
  const margemDir = pw * 0.94;
  const baseX = xRel * pw;
  const baseY = yRel * ph;
  const tremor = () => (rand() * 2 - 1) * Math.max(0.8, espessura * 0.25);

  const linhaOrganica = (ax, ay, bx, by) => {
    const out = [];
    const n = 6;
    const curvaX = (rand() * 2 - 1) * Math.max(1.2, h * 0.03);
    const curvaY = (rand() * 2 - 1) * Math.max(1.2, h * 0.03);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const mx = (ax + bx) / 2 + curvaX;
      const my = (ay + by) / 2 + curvaY;
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t ** 2 * bx + tremor();
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t ** 2 * by + tremor();
      out.push([x, y, clamp(0.52 + Math.sin(Math.PI * t) * 0.28, 0.25, 0.95)]);
    }
    return out;
  };

  const pts = [];
  const totalGrupos = Math.ceil(quantidade / 5);
  let gx = baseX;
  let gy = baseY;

  for (let g = 0; g < totalGrupos; g++) {
    if (g > 0 && gx + larguraGrupo > margemDir) {
      gx = baseX;
      gy += passoLinha;
    }
    const noGrupo = Math.min(5, quantidade - g * 5);
    const verticais = Math.min(4, noGrupo);

    for (let k = 0; k < verticais; k++) {
      const bx = gx + k * passoBarra + (rand() * 2 - 1) * passoBarra * 0.1;
      const incl = (rand() * 2 - 1) * h * 0.07;
      const topY = gy + (rand() * 2 - 1) * h * 0.06;
      const botY = gy + h + (rand() * 2 - 1) * h * 0.06;
      if (pts.length) pts.push(null);
      pts.push(...linhaOrganica(bx + incl, topY, bx - incl * 0.6, botY));
    }

    if (noGrupo === 5) {
      if (pts.length) pts.push(null);
      pts.push(...linhaOrganica(
        gx - passoBarra * 0.55,
        gy + h * (0.78 + rand() * 0.1),
        gx + larguraGrupo + passoBarra * 0.55,
        gy + h * (0.14 + rand() * 0.1),
      ));
    }

    gx += larguraGrupo + folgaGrupo;
  }

  return { pts, descricao: `contagem (${quantidade})` };
}

function gerarTracoLinha(pedido, doc, espessura, rand, contexto) {
  const { width: pw, height: ph } = doc.page;
  const deRel = resolverAncoraRel(pedido.de, doc, 'linha.de', contexto);
  const paraRel = resolverAncoraRel(pedido.para, doc, 'linha.para', contexto);
  const a = [deRel[0] * pw, deRel[1] * ph];
  const b = [paraRel[0] * pw, paraRel[1] * ph];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const comp = Math.hypot(dx, dy);
  if (comp < 2) throw new Error('linha: os pontos "de" e "para" são próximos demais.');

  const pontilhada = pedido.pontilhada === true;
  const tremor = () => (rand() * 2 - 1) * Math.max(0.9, espessura * 0.3);
  const nx = -dy / comp;
  const ny = dx / comp;
  const fase = rand() * Math.PI * 2;
  const ampOnda = Math.min(comp * 0.015, Math.max(1.5, espessura * 0.6));

  const pontoEm = t => {
    const onda = Math.sin(t * Math.PI * 3 + fase) * ampOnda;
    return [
      a[0] + dx * t + nx * onda + tremor(),
      a[1] + dy * t + ny * onda + tremor(),
      clamp(0.48 + Math.sin(Math.PI * t) * 0.25 + (rand() - 0.5) * 0.08, 0.25, 0.95),
    ];
  };

  const pts = [];
  if (!pontilhada) {
    const n = Math.max(10, Math.min(60, Math.round(comp / 14)));
    for (let i = 0; i <= n; i++) pts.push(pontoEm(i / n));
  } else {
    const passo = Math.max(espessura * 4.5, 16);
    const ciclos = Math.max(2, Math.floor(comp / passo));
    for (let c = 0; c < ciclos; c++) {
      const t0 = c / ciclos;
      const t1 = Math.min(1, (c + 0.58) / ciclos);
      if (pts.length) pts.push(null);
      const segs = 4;
      for (let s = 0; s <= segs; s++) {
        pts.push(pontoEm(t0 + (t1 - t0) * (s / segs)));
      }
    }
  }

  return { pts, descricao: `linha${pontilhada ? ' pontilhada' : ''} [${arred(deRel[0], 2)},${arred(deRel[1], 2)}]→[${arred(paraRel[0], 2)},${arred(paraRel[1], 2)}]` };
}

/**
 * Converte pedidos de traços de alto nível ou polilinhas normalizadas (0..1)
 * em camadas nativas `shape: path` do Ateliê, inserindo abaixo do acabamento/corte.
 */
export function tracosParaCamadas(doc, pedidosDeTraco, { semente = 1, medir = medidaAproximada } = {}) {
  if (!Array.isArray(pedidosDeTraco) || pedidosDeTraco.length === 0) {
    throw new Error('"tracos" deve ser uma lista com ao menos um pedido.');
  }
  if (pedidosDeTraco.length > MAXIMO_DE_TRACOS) {
    throw new Error(`No máximo ${MAXIMO_DE_TRACOS} traços por chamada.`);
  }

  const rand = mulberry32(semente);
  const handout = structuredClone(doc);
  const page = handout.page;
  const menor = Math.min(page.width, page.height);
  const campos = caixasDosCampos(handout);
  const contexto = { campos, medir };

  const novasCamadas = [];
  const camadasCriadas = [];
  const ids = [];

  pedidosDeTraco.forEach((pedido, idx) => {
    try {
      if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) {
        throw new Error('deve ser um objeto.');
      }
      const tipo = norm(pedido.tipo);
      if (!TIPOS_DE_TRACO.includes(tipo)) {
        throw new Error(`"tipo" deve ser ${lista(TIPOS_DE_TRACO)}.`);
      }

      const ponta = pedido.ponta !== undefined ? norm(pedido.ponta) : 'pen';
      if (!PONTAS_DE_TRACO.includes(ponta)) {
        throw new Error(`"ponta" deve ser ${lista(PONTAS_DE_TRACO)}.`);
      }

      const luz = pedido.luz !== undefined ? norm(pedido.luz) : 'both';
      if (!LUZES_DE_TRACO.includes(luz)) {
        throw new Error(`"luz" deve ser ${lista(LUZES_DE_TRACO)}.`);
      }

      const info = brushInfo(ponta);
      const cor = resolverCor(pedido.cor, info.defaults?.color ?? '#1a1a1a');

      let espessura;
      if (pedido.espessura !== undefined) {
        if (typeof pedido.espessura !== 'number' || !Number.isFinite(pedido.espessura) || pedido.espessura <= 0 || pedido.espessura > 200) {
          throw new Error('"espessura" deve ser um número positivo até 200 (px ou fração < 1).');
        }
        espessura = pedido.espessura < 1 ? Math.max(1, Math.round(pedido.espessura * menor)) : arred(pedido.espessura, 2);
      } else {
        espessura = info.defaults?.width ?? Math.max(3, Math.round(menor * 0.0035));
      }

      const opacidadePadrao = ponta === 'marker' ? 0.45 : ponta === 'pencil' ? 0.82 : ponta === 'pen' || ponta === 'nib' ? 1 : 0.9;
      const opacidade = pedido.opacidade ?? opacidadePadrao;
      if (typeof opacidade !== 'number' || !Number.isFinite(opacidade) || opacidade < 0.05 || opacidade > 1) {
        throw new Error('"opacidade" deve estar entre 0,05 e 1.');
      }

      const grao = pedido.grao ?? 0.5;
      if (typeof grao !== 'number' || !Number.isFinite(grao) || grao < 0 || grao > 1) {
        throw new Error('"grao" deve estar entre 0 e 1.');
      }

      let blend;
      if (pedido.blend !== undefined) {
        if (!BLEND_IDS.has(pedido.blend)) throw new Error(`"blend" inválido: "${pedido.blend}".`);
        blend = pedido.blend;
      } else if (luz === 'uv') {
        blend = 'normal';
      } else {
        blend = ponta === 'pen' || ponta === 'nib' ? 'normal' : 'multiply';
      }

      let gerado;
      if (tipo === 'livre') gerado = gerarTracoLivre(pedido, page);
      else if (tipo === 'seta') gerado = gerarTracoSeta(pedido, handout, espessura, rand, contexto);
      else if (tipo === 'circulo') gerado = gerarTracoCirculo(pedido, handout, espessura, rand, contexto);
      else if (tipo === 'x') gerado = gerarTracoX(pedido, handout, espessura, rand, contexto);
      else if (tipo === 'contagem') gerado = gerarTracoContagem(pedido, page, espessura, rand);
      else gerado = gerarTracoLinha(pedido, handout, espessura, rand, contexto);

      if (gerado.pts.length > MAX_PATH_POINTS) {
        throw new Error(`o traço excede o limite de ${MAX_PATH_POINTS} pontos.`);
      }

      const traco = normalizeStroke(gerado.pts, espessura);
      if (!traco) throw new Error('não gerou pontos válidos.');

      const nome = typeof pedido.nome === 'string' && pedido.nome.trim()
        ? pedido.nome.trim().slice(0, 80)
        : `Traço (${tipo})`.slice(0, 80);

      const camada = shapeLayer({
        id: newLayerId(),
        name: nome,
        ...traco.box,
        opacity: opacidade,
        blend,
        light: luz,
        shape: {
          type: 'path',
          points: traco.points,
          fill: null,
          stroke: cor,
          strokeWidth: espessura,
          radius: 0,
          dash: [],
          brush: {
            kind: ponta,
            grain: grao,
            seed: 1 + Math.floor(rand() * 99998),
          },
        },
      });

      novasCamadas.push(camada);
      ids.push(camada.id);
      camadasCriadas.push(`${gerado.descricao} (${ponta}${luz === 'uv' ? ', UV' : ''})`);
    } catch (erro) {
      throw new Error(`Traço ${idx + 1} (${pedido?.tipo ?? 'sem tipo'}): ${erro.message}`);
    }
  });

  handout.layers.splice(indiceDeCima(handout.layers), 0, ...novasCamadas);
  return { handout, camadasCriadas, ids };
}

// --- Inserção / substituição de camadas de imagem ---

function girarPonto(x, y, cx, cy, graus) {
  const r = (graus * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(r) - dy * Math.sin(r), cy + dx * Math.sin(r) + dy * Math.cos(r)];
}

function pecaBiblioteca(id, nome, cx, cy, w, h, rotation, extra = {}) {
  return imageLayer({
    id: newLayerId(),
    name: nome.slice(0, 80),
    x: Math.round(cx - w / 2),
    y: Math.round(cy - h / 2),
    width: Math.max(1, Math.round(w)),
    height: Math.max(1, Math.round(h)),
    rotation: giro(rotation),
    ...extra,
    image: { src: { library: id }, fit: 'contain', ...(extra.image || {}) },
  });
}

function criarFixacoes(presa, caixa, rot, rand, catalogo = []) {
  if (!presa || presa === 'nenhuma') return [];
  if (!FIXACOES.includes(presa)) throw new Error(`Fixação "${presa}" não existe. Use ${lista(FIXACOES)}.`);
  const id = FIXACAO_PECA[presa];
  const item = (catalogo || []).find(i => i.id === id);
  const prop = proporcaoDe(item);
  const cx = caixa.x + caixa.width / 2;
  const cy = caixa.y + caixa.height / 2;
  const em = (fx, fy) => girarPonto(caixa.x + caixa.width * fx, caixa.y + caixa.height * fy, cx, cy, rot);
  const menor = Math.min(caixa.width, caixa.height);
  const nome = `Fixação (${presa})`;

  if (presa === 'fita') {
    const { w, h } = caixaDe(Math.max(caixa.width * 0.42, 60), prop);
    return [[0, -38], [1, 38]].map(([fx, ang]) => {
      const [px, py] = em(fx, 0);
      return pecaBiblioteca(id, nome, px, py, w, h, rot + ang + (rand() * 2 - 1) * 6, { opacity: 0.92 });
    });
  }
  if (presa === 'clipe') {
    const { w, h } = caixaDe(Math.max(caixa.height * 0.38, 80), prop);
    const [px, py] = em(0.22 + rand() * 0.12, 0.06);
    return [pecaBiblioteca(id, nome, px, py, w, h, rot + (rand() * 2 - 1) * 4)];
  }
  if (presa === 'alfinete') {
    const { w, h } = caixaDe(Math.max(menor * 0.32, 60), prop);
    const [px, py] = em(0.5 + (rand() * 2 - 1) * 0.08, 0.04);
    return [pecaBiblioteca(id, nome, px, py - h * 0.4, w, h, (rand() * 2 - 1) * 10)];
  }
  const lado = Math.max(menor * 0.2, 36);
  return [[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]].map(([fx, fy, ang]) => {
    const dentro = lado * 0.4;
    const [px, py] = girarPonto(
      fx ? caixa.x + caixa.width - dentro : caixa.x + dentro,
      fy ? caixa.y + caixa.height - dentro : caixa.y + dentro,
      cx, cy, rot,
    );
    return pecaBiblioteca(id, nome, px, py, lado, lado, rot + ang);
  });
}

function calcularCaixaRelativa(page, { xRel, yRel, larguraRel, alturaRel, tamanho, proporcao }) {
  const { width: pw, height: ph } = page;
  const menor = Math.min(pw, ph);
  const prop = proporcao > 0 && Number.isFinite(proporcao) ? proporcao : 1;

  const validarRel = (v, nome, positivo) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`"${nome}" deve ser um número.`);
    if (positivo && (v <= 0 || v > 1)) throw new Error(`"${nome}" deve estar entre 0 (exclusivo) e 1.`);
  };

  if (xRel !== undefined) validarRel(xRel, 'xRel', false);
  if (yRel !== undefined) validarRel(yRel, 'yRel', false);
  if (larguraRel !== undefined) validarRel(larguraRel, 'larguraRel', true);
  if (alturaRel !== undefined) validarRel(alturaRel, 'alturaRel', true);

  let w;
  let h;
  if (larguraRel !== undefined && alturaRel !== undefined) {
    w = Math.max(1, Math.round(larguraRel * pw));
    h = Math.max(1, Math.round(alturaRel * ph));
  } else if (larguraRel !== undefined) {
    w = Math.max(1, Math.round(larguraRel * pw));
    h = Math.max(1, Math.round(w / prop));
  } else if (alturaRel !== undefined) {
    h = Math.max(1, Math.round(alturaRel * ph));
    w = Math.max(1, Math.round(h * prop));
  } else {
    const c = caixaDe(menor * fracaoDoTamanho(tamanho ?? 'medio'), prop);
    w = Math.max(1, Math.round(c.w));
    h = Math.max(1, Math.round(c.h));
  }

  const x = xRel !== undefined ? Math.round(xRel * pw) : Math.round((pw - w) / 2);
  const y = yRel !== undefined ? Math.round(yRel * ph) : Math.round((ph - h) / 2);
  return { x, y, width: w, height: h };
}

/**
 * Insere uma nova camada de imagem (upload) ou substitui/recria a imagem de um `layerId`/`campo` existente,
 * com suporte opcional a `tintaNoPapel` (`removeLightBg: true` + `blend: 'multiply'`), moldura, fixação e luz UV.
 */
export function inserirCamadaDeImagem(doc, opcoes = {}) {
  const {
    uploadId,
    layerId,
    campo,
    nome,
    onde,
    xRel,
    yRel,
    tamanho,
    larguraRel,
    alturaRel,
    proporcao = 1,
    rotacao,
    opacidade,
    tintaNoPapel,
    cor,
    tint: tintExplicito,
    blend: blendExplicito,
    moldura = 'nenhuma',
    presa = 'nenhuma',
    luz,
    sobreTexto = false,
    semente = 1,
    catalogo = [],
    medir = medidaAproximada,
  } = opcoes;

  if (typeof uploadId !== 'string' || !uploadId.trim()) {
    throw new Error('"uploadId" é obrigatório.');
  }
  if (opacidade !== undefined && (typeof opacidade !== 'number' || !Number.isFinite(opacidade) || opacidade < 0.05 || opacidade > 1)) {
    throw new Error('"opacidade" deve estar entre 0,05 e 1.');
  }
  if (rotacao !== undefined && (typeof rotacao !== 'number' || !Number.isFinite(rotacao) || rotacao < -360 || rotacao > 360)) {
    throw new Error('"rotacao" deve estar entre -360 e 360 graus.');
  }
  if (luz !== undefined && !LUZES_DE_TRACO.includes(luz)) {
    throw new Error(`"luz" deve ser ${lista(LUZES_DE_TRACO)}.`);
  }
  if (blendExplicito !== undefined && !BLEND_IDS.has(blendExplicito)) {
    throw new Error(`"blend" inválido: "${blendExplicito}".`);
  }
  if (!MOLDURAS.includes(moldura)) {
    throw new Error(`Moldura "${moldura}" não existe. Use ${lista(MOLDURAS)}.`);
  }
  if (!FIXACOES.includes(presa)) {
    throw new Error(`Fixação "${presa}" não existe. Use ${lista(FIXACOES)}.`);
  }

  const corResolvida = resolverCor(cor, null);
  const tintResolvido = tintExplicito !== undefined
    ? tintExplicito
    : corResolvida
      ? { color: corResolvida, amount: 1 }
      : undefined;

  const handout = structuredClone(doc);
  const rand = mulberry32(semente);
  const campos = caixasDosCampos(handout);

  // Modo substituição/recriação de camada existente (`layerId` ou `campo`)
  if (layerId !== undefined || campo !== undefined) {
    let alvo = null;
    let rotuloAlvo = null;

    if (layerId !== undefined) {
      alvo = handout.layers.find(l => l.id === layerId) ?? null;
      if (!alvo) throw new Error(`Camada "${layerId}" não existe no documento.`);
      if (alvo.kind !== 'image') throw new Error(`Camada "${layerId}" não é de imagem (tipo "${alvo.kind}").`);
      rotuloAlvo = alvo.name || alvo.id;
    } else {
      const deImagem = campos.filter(c => c.kind === 'image');
      const achado = deImagem.find(c => c.layerId === campo || c.rotulo === campo)
        ?? deImagem.find(c => norm(c.rotulo) === norm(campo));
      if (!achado) {
        const disponiveis = deImagem.length ? lista(deImagem.map(c => c.rotulo)) : '(nenhum)';
        throw new Error(`O documento não tem o campo de imagem "${campo}". Campos de imagem: ${disponiveis}.`);
      }
      alvo = handout.layers.find(l => l.id === achado.layerId);
      rotuloAlvo = achado.rotulo;
    }

    alvo.image = {
      ...alvo.image,
      src: { upload: uploadId.trim() },
      filter: {
        ...(alvo.image?.filter || {}),
        ...(tintaNoPapel !== undefined ? { removeLightBg: Boolean(tintaNoPapel) } : {}),
      },
      ...(tintResolvido !== undefined ? { tint: tintResolvido } : {}),
    };

    if (blendExplicito !== undefined) {
      alvo.blend = blendExplicito;
    } else if (tintaNoPapel === true) {
      alvo.blend = 'multiply';
    } else if (tintaNoPapel === false) {
      alvo.blend = 'normal';
    }

    if (opacidade !== undefined) alvo.opacity = opacidade;
    if (rotacao !== undefined) alvo.rotation = giro(rotacao);
    if (luz !== undefined) alvo.light = luz;
    if (typeof nome === 'string' && nome.trim()) alvo.name = nome.trim().slice(0, 80);

    if (xRel !== undefined || yRel !== undefined || larguraRel !== undefined || alturaRel !== undefined) {
      const novaCaixa = calcularCaixaRelativa(handout.page, {
        xRel: xRel ?? alvo.x / handout.page.width,
        yRel: yRel ?? alvo.y / handout.page.height,
        larguraRel: larguraRel ?? alvo.width / handout.page.width,
        alturaRel: alturaRel ?? alvo.height / handout.page.height,
        proporcao: alvo.width / alvo.height,
      });
      alvo.x = novaCaixa.x;
      alvo.y = novaCaixa.y;
      alvo.width = novaCaixa.width;
      alvo.height = novaCaixa.height;
    }

    const fixacoes = criarFixacoes(presa, alvo, alvo.rotation || 0, rand, catalogo);
    if (fixacoes.length) {
      const idxAlvo = handout.layers.findIndex(l => l.id === alvo.id);
      handout.layers.splice(idxAlvo + 1, 0, ...fixacoes);
    }

    const resumo = `imagem substituída em "${rotuloAlvo}"${tintaNoPapel ? ' (tinta no papel)' : ''}${presa !== 'nenhuma' ? ` presa com ${presa}` : ''}`;
    return { handout, layerId: alvo.id, ids: [alvo.id, ...fixacoes.map(f => f.id)], resumo };
  }

  // Modo nova camada
  const m = MOLDURA_PECA[moldura];
  const propEfetiva = m ? m.proporcao : (proporcao > 0 && Number.isFinite(proporcao) ? proporcao : 1);
  const usaRelativo = xRel !== undefined || yRel !== undefined || larguraRel !== undefined || alturaRel !== undefined;

  let caixa;
  if (usaRelativo) {
    caixa = calcularCaixaRelativa(handout.page, { xRel, yRel, larguraRel, alturaRel, tamanho, proporcao: propEfetiva });
  } else {
    const lugarPedido = onde ?? 'centro';
    const perto = String(lugarPedido).startsWith('perto:')
      ? caixaDoTrecho(handout, String(lugarPedido).slice(6).trim(), { medir })
      : null;
    const obstaculos = sobreTexto ? [] : [...linhasDaPagina(handout, medir), ...pecasDoDocumento(handout)];
    caixa = posicionar(handout.page, lugarPedido, tamanho ?? 'medio', propEfetiva, rand, { campos, perto, obstaculos });
  }

  const rot = rotacao ?? (m ? (rand() * 2 - 1) * 4 : 0);
  const tintaAtiva = Boolean(tintaNoPapel);
  const blendFinal = blendExplicito ?? (tintaAtiva ? 'multiply' : 'normal');
  const opacidadeFinal = opacidade ?? (tintaAtiva ? 0.92 : 1);
  const nomeCamada = (typeof nome === 'string' && nome.trim() ? nome.trim() : 'Ilustração').slice(0, 80);

  const novas = [];
  let principal;

  if (m) {
    novas.push(pecaBiblioteca(
      m.id,
      `Moldura (${moldura})`,
      caixa.x + caixa.width / 2,
      caixa.y + caixa.height / 2,
      caixa.width,
      caixa.height,
      rot,
      luz ? { light: luz } : {},
    ));
    const jw = caixa.width * m.janela.w;
    const jh = caixa.height * m.janela.h;
    const [jx, jy] = girarPonto(
      caixa.x + caixa.width * (m.janela.x + m.janela.w / 2),
      caixa.y + caixa.height * (m.janela.y + m.janela.h / 2),
      caixa.x + caixa.width / 2,
      caixa.y + caixa.height / 2,
      rot,
    );
    principal = imageLayer({
      id: newLayerId(),
      name: nomeCamada,
      x: Math.round(jx - jw / 2),
      y: Math.round(jy - jh / 2),
      width: Math.max(1, Math.round(jw)),
      height: Math.max(1, Math.round(jh)),
      rotation: giro(rot),
      opacity: opacidadeFinal,
      blend: blendFinal,
      light: luz ?? 'both',
      image: {
        src: { upload: uploadId.trim() },
        fit: 'cover',
        tint: tintResolvido ?? null,
        filter: { removeLightBg: tintaAtiva },
      },
    });
    novas.push(principal);
  } else {
    principal = imageLayer({
      id: newLayerId(),
      name: nomeCamada,
      ...caixa,
      rotation: giro(rot),
      opacity: opacidadeFinal,
      blend: blendFinal,
      light: luz ?? 'both',
      image: {
        src: { upload: uploadId.trim() },
        fit: 'contain',
        tint: tintResolvido ?? null,
        filter: { removeLightBg: tintaAtiva },
      },
    });
    novas.push(principal);
  }

  novas.push(...criarFixacoes(presa, caixa, rot, rand, catalogo));
  handout.layers.splice(indiceDeCima(handout.layers), 0, ...novas);

  const lugarTexto = usaRelativo ? 'posição personalizada' : (onde ?? 'centro');
  const resumo = `camada "${nomeCamada}" em ${lugarTexto}${tintaAtiva ? ' (tinta no papel)' : ''}${m ? ` com moldura ${moldura}` : ''}${presa !== 'nenhuma' ? ` presa com ${presa}` : ''}`;
  return { handout, layerId: principal.id, ids: novas.map(l => l.id), resumo };
}
