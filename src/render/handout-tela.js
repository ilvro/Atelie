/**
 * Render da camada `tela`: diagrama os dados (T2) com a medida real do canvas e pinta as primitivas,
 * nítidas como um print (sem tinta irregular), com as bordas encaixadas no pixel do aparelho.
 *
 * Roda igual no navegador e no worker de assado: só usa canvas, Path2D e a fonte de interface da casa,
 * que o `renderHandout` carrega antes (ver `TELA_FONTES`).
 */
import { diagramarTela } from '../domain/telas/diagramar.js';
import { FONTE_UI, FONTE_MONO, FONTE_PIXEL, FONTE_TITULO, FONTE_SERIFA } from '../domain/telas/peles.js';
import { ICONES, ICONE_GRADE } from '../domain/telas/icones.js';
import { createOffscreenCanvas } from './offscreen.js';

/** A família real da fonte lógica de interface, com as reservas do sistema. */
const PILHA_UI = '"Inter", "Noto Sans", "Roboto", "Segoe UI", system-ui, sans-serif';
const PILHAS = {
  [FONTE_UI]: PILHA_UI,
  [FONTE_MONO]: '"Share Tech Mono", "Cutive Mono", ui-monospace, monospace',
  [FONTE_PIXEL]: '"VT323", ui-monospace, monospace',
  [FONTE_TITULO]: '"Playfair Display", Georgia, serif',
  [FONTE_SERIFA]: '"Libre Baskerville", Georgia, serif',
};

const F = {
  ui: { family: 'Inter', library: 'casa-font-inter-regular', weight: '100 900', italic: false },
  mono: { family: 'Share Tech Mono', library: 'casa-font-sharetechmono-regular', weight: 400, italic: false },
  pixel: { family: 'VT323', library: 'casa-font-vt323-regular', weight: 400, italic: false },
  titulo: { family: 'Playfair Display', library: 'casa-font-playfairdisplay-regular', weight: '400 900', italic: false },
  serifa: { family: 'Libre Baskerville', library: 'casa-font-librebaskerville-regular', weight: '400 700', italic: false },
};

/** Fontes da casa que as telas usam; o `renderHandout` as carrega como as das camadas de texto. */
export const TELA_FONTES = Object.freeze(Object.values(F));

/** As fontes que uma tela precisa: a de interface sempre, e as próprias do tipo (pixel, mono, serifa). */
export function fontesDaTela(tela) {
  switch (tela?.tipo) {
    case 'noticia-web': return [F.ui, F.titulo, F.serifa];
    case 'sms-retro': case 'pager': case 'terminal': case 'cctv': return [F.ui, F.pixel];
    case 'irc': return [F.ui, F.mono];
    default: return [F.ui];
  }
}

const fonteCss = (fonte, px, peso = 400, italico = false) => `${italico ? 'italic ' : ''}${peso} ${px}px ${PILHAS[fonte] ?? PILHA_UI}`;

// ── Medida ───────────────────────────────────────────────────────────────────

let medidor = null;
const medidas = new Map();
const MAX_MEDIDAS = 6000;

/** `medir(texto, px, peso)` pelo canvas; em Node sem canvas, a aproximação da largura média da letra. */
// sem valores padrão na assinatura: `medir.length` diz à diagramação que esta medida sabe o peso e a fonte
function medirCanvas(texto, px, pesoDado, fonteDada) {
  const peso = pesoDado ?? 400;
  const fonte = fonteDada ?? FONTE_UI;
  if (medidor === null) medidor = createOffscreenCanvas(1, 1)?.getContext('2d') ?? false;
  if (!medidor) return String(texto).length * px * (peso >= 600 ? 0.56 : 0.52);
  const chave = `${fonte}|${peso}|${px}|${texto}`;
  let w = medidas.get(chave);
  if (w === undefined) {
    medidor.font = fonteCss(fonte, px, peso);
    w = medidor.measureText(String(texto)).width;
    if (medidas.size >= MAX_MEDIDAS) medidas.clear();
    medidas.set(chave, w);
  }
  return w;
}

/** A medida muda quando a fonte termina de carregar: quem carrega fontes limpa o cache. */
export function limparMedidasTela() {
  medidas.clear();
  diagramas.clear();
}

// ── Imagens ──────────────────────────────────────────────────────────────────

const chaveDaImagem = src => (src?.library ? `library:${src.library}` : src?.upload ? `upload:${src.upload}` : null);

/** Toda imagem citada nos dados da tela (`{ library }` ou `{ upload }`), para o pré-carregamento. */
export function imagensParaCarregar(tela) {
  const out = [];
  const visita = v => {
    if (Array.isArray(v)) v.forEach(visita);
    else if (v && typeof v === 'object') {
      const ks = Object.keys(v);
      if (ks.length && ks.every(k => k === 'library' || k === 'upload') && (typeof v.library === 'string' || typeof v.upload === 'string')) out.push(v);
      else Object.values(v).forEach(visita);
    }
  };
  visita(tela?.dados);
  return out;
}

// ── Diagrama em cache ────────────────────────────────────────────────────────

const diagramas = new Map();
const MAX_DIAGRAMAS = 48;

function diagramaDe(tela, w, h) {
  const chave = `${w}x${h}|${JSON.stringify(tela)}`;
  let d = diagramas.get(chave);
  if (!d) {
    d = diagramarTela(tela, { x: 0, y: 0, w, h }, medirCanvas);
    if (diagramas.size >= MAX_DIAGRAMAS) diagramas.delete(diagramas.keys().next().value);
    diagramas.set(chave, d);
  }
  return d;
}

// ── Pintura ──────────────────────────────────────────────────────────────────

function cantosDe(p, w, h) {
  const lim = Math.min(w, h) / 2;
  if (Array.isArray(p.cantos)) return p.cantos.map(r => Math.max(0, Math.min(lim, r)));
  return Math.max(0, Math.min(lim, p.raio || 0));
}

function tracarRet(ctx, x, y, w, h, cantos) {
  ctx.beginPath();
  const zero = Array.isArray(cantos) ? cantos.every(r => r === 0) : cantos === 0;
  if (zero || typeof ctx.roundRect !== 'function') ctx.rect(x, y, w, h);
  else ctx.roundRect(x, y, w, h, cantos);
}

/** Papel de parede próprio: folhas soltas (Tucano) ou grade fina de losangos (Correio Azul). */
function pintarPadrao(ctx, p, u) {
  if (!p.corPadrao) return;
  ctx.save();
  tracarRet(ctx, p.x, p.y, p.w, p.h, 0);
  ctx.clip();
  ctx.fillStyle = p.corPadrao;
  ctx.strokeStyle = p.corPadrao;
  if (p.padrao === 'folhas') {
    const passo = 132 * u;
    let semente = 7;
    const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
    for (let gy = p.y - passo; gy < p.y + p.h + passo; gy += passo) {
      for (let gx = p.x - passo; gx < p.x + p.w + passo; gx += passo) {
        for (let k = 0; k < 3; k++) {
          const cx = gx + rnd() * passo;
          const cy = gy + rnd() * passo;
          const comp = (16 + rnd() * 12) * u;
          const ang = rnd() * Math.PI * 2;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(-comp, 0);
          ctx.quadraticCurveTo(0, -comp * 0.55, comp, 0);
          ctx.quadraticCurveTo(0, comp * 0.55, -comp, 0);
          ctx.fill();
          ctx.lineWidth = 2 * u;
          ctx.beginPath();
          ctx.moveTo(-comp * 1.35, 0);
          ctx.lineTo(comp * 0.7, 0);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  } else if (p.padrao === 'mapa') {
    // um pedaço de cidade: avenidas largas, ruas finas, um parque e, às vezes, um rio; a semente é a da mensagem
    let semente = ((p.semente ?? 11) % 2147483646) + 1;
    const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#9fc79a';
    const px = 0.05 + rnd() * 0.6;
    const py = 0.05 + rnd() * 0.5;
    ctx.fillRect(p.x + p.w * px, p.y + p.h * py, p.w * (0.14 + rnd() * 0.12), p.h * (0.22 + rnd() * 0.16));
    if (rnd() < 0.45) {
      ctx.strokeStyle = '#8ec3e6';
      ctx.lineWidth = 22 * u;
      const y0 = p.y + p.h * (rnd() < 0.5 ? 0.12 : 0.88);
      ctx.beginPath();
      ctx.moveTo(p.x - 10 * u, y0);
      ctx.bezierCurveTo(p.x + p.w * 0.3, y0 + (rnd() - 0.5) * p.h * 0.4, p.x + p.w * 0.7, y0 + (rnd() - 0.5) * p.h * 0.4, p.x + p.w + 10 * u, y0);
      ctx.stroke();
      ctx.strokeStyle = p.corPadrao;
    }
    ctx.globalAlpha = 1;
    const ruas = (n, larg, inclinada) => {
      ctx.lineWidth = larg * u;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.3 + rnd() * 0.4) / n;
        const d = (rnd() - 0.5) * 0.25;
        ctx.beginPath();
        if (inclinada) { ctx.moveTo(p.x + p.w * (t - d), p.y); ctx.lineTo(p.x + p.w * (t + d), p.y + p.h); } else { ctx.moveTo(p.x, p.y + p.h * (t - d)); ctx.lineTo(p.x + p.w, p.y + p.h * (t + d)); }
        ctx.stroke();
      }
    };
    ruas(5, 3, true);
    ruas(4, 3, false);
    ruas(2, 9, true);
    ruas(1, 9, false);
  } else if (p.padrao === 'linhas') {
    // linhas de varredura de tubo: uma faixa escura a cada `passo`
    const passo = Math.max(2, p.passo ?? 4 * u);
    const esp = Math.max(1, passo * 0.45);
    for (let yy = p.y; yy < p.y + p.h; yy += passo) ctx.fillRect(p.x, yy, p.w, esp);
  } else if (p.padrao === 'lcd') {
    // a grade entre os pontos do cristal líquido: frestas claras e finas nas duas direções
    const passo = Math.max(2, p.passo ?? 6 * u);
    const esp = Math.max(0.5, passo * 0.14);
    for (let yy = p.y; yy < p.y + p.h; yy += passo) ctx.fillRect(p.x, yy, p.w, esp);
    for (let xx = p.x; xx < p.x + p.w; xx += passo) ctx.fillRect(xx, p.y, esp, p.h);
  } else if (p.padrao === 'ruido') {
    // granulado de vídeo: pontos claros espalhados pela semente
    let semente = ((p.semente ?? 3) % 2147483646) + 1;
    const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
    const passo = Math.max(1, p.passo ?? 2 * u);
    const n = Math.min(60000, Math.round((p.w * p.h) / (passo * passo * 6)));
    for (let i = 0; i < n; i++) ctx.fillRect(p.x + rnd() * p.w, p.y + rnd() * p.h, passo, passo * (0.5 + rnd()));
  } else if (p.padrao === 'losangos') {
    const passo = 44 * u;
    const r = 4.5 * u;
    let linha = 0;
    for (let gy = p.y; gy < p.y + p.h + passo; gy += passo * 0.5, linha++) {
      const desloc = linha % 2 ? passo / 2 : 0;
      for (let gx = p.x - passo + desloc; gx < p.x + p.w + passo; gx += passo) {
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.lineTo(gx + r, gy);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r, gy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function pintarRet(ctx, p, encaixe, u) {
  const x = encaixe(p.x);
  const y = encaixe(p.y);
  const w = Math.max(0, encaixe(p.x + p.w) - x) || p.w;
  const h = Math.max(0, encaixe(p.y + p.h) - y) || p.h;
  const cantos = cantosDe(p, w, h);
  ctx.save();
  if (p.opacidade !== undefined) ctx.globalAlpha *= p.opacidade;
  if (p.sombra) {
    // a sombra de um balão de print é uma linha de 1 pt colada embaixo, sem desfoque
    ctx.fillStyle = p.sombra;
    tracarRet(ctx, x, y + Math.max(1, u), w, h, cantos);
    ctx.fill();
  }
  if (p.preenche) {
    ctx.fillStyle = p.preenche;
    tracarRet(ctx, x, y, w, h, cantos);
    ctx.fill();
  }
  if (p.gradiente?.cores?.length > 1) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    let g;
    if (p.gradiente.tipo === 'radial') {
      // do centro até os cantos (vinheta, luz do visor, brilho do vidro)
      g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) / 2);
    } else {
      // degradê linear pelo ângulo (0 = de cima para baixo, 90 = da esquerda para a direita)
      const a = ((p.gradiente.angulo ?? 0) * Math.PI) / 180;
      const dx = Math.sin(a);
      const dy = Math.cos(a);
      const meio = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
      g = ctx.createLinearGradient(cx - dx * meio, cy - dy * meio, cx + dx * meio, cy + dy * meio);
    }
    const n = p.gradiente.cores.length;
    p.gradiente.cores.forEach((cor, i) => g.addColorStop(i / (n - 1), cor));
    ctx.fillStyle = g;
    tracarRet(ctx, x, y, w, h, cantos);
    ctx.fill();
  }
  if (p.padrao) pintarPadrao(ctx, { ...p, x, y, w, h }, u);
  if (p.traco && (p.larguraTraco ?? 1) > 0) {
    ctx.strokeStyle = p.traco;
    ctx.lineWidth = (p.larguraTraco ?? 1) * u;
    tracarRet(ctx, x, y, w, h, cantos);
    ctx.stroke();
  }
  ctx.restore();
}

const path2dCache = new Map();
function path2d(d) {
  if (typeof Path2D === 'undefined') return null;
  let p = path2dCache.get(d);
  if (!p) {
    p = new Path2D(d);
    if (path2dCache.size > 512) path2dCache.clear();
    path2dCache.set(d, p);
  }
  return p;
}

/** Caminho em coordenadas absolutas: preenchido (rabinho do balão) e/ou traçado (trajeto no mapa). */
function pintarCaminho(ctx, p) {
  const caminho = path2d(p.d);
  if (!caminho || (!p.preenche && !p.traco)) return;
  ctx.save();
  if (p.opacidade !== undefined) ctx.globalAlpha *= p.opacidade;
  if (p.preenche) {
    ctx.fillStyle = p.preenche;
    ctx.fill(caminho);
  }
  if (p.traco) {
    ctx.strokeStyle = p.traco;
    ctx.lineWidth = p.larguraTraco ?? 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (p.tracejado) ctx.setLineDash(p.tracejado);
    ctx.stroke(caminho);
  }
  ctx.restore();
}

function pintarIcone(ctx, p) {
  const ic = ICONES[p.nome];
  const caminho = ic && path2d(ic.d);
  if (!caminho) return;
  const k = p.w / ICONE_GRADE;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(k, k);
  if (ic.modo === 'traco') {
    ctx.strokeStyle = p.cor;
    ctx.lineWidth = ic.largura;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(caminho);
  } else {
    ctx.fillStyle = p.cor;
    ctx.fill(caminho, 'evenodd');
  }
  ctx.restore();
}

function pintarTexto(ctx, p) {
  ctx.save();
  ctx.font = fonteCss(p.fonte, p.tamanho, p.peso, p.italico);
  ctx.fillStyle = p.cor;
  if (p.sombra) {
    // texto claro sobre foto (relógio do bloqueio): um halo escuro e macio, como o sistema faz
    ctx.shadowColor = p.sombra;
    ctx.shadowBlur = p.tamanho * 0.22;
    ctx.shadowOffsetY = p.tamanho * 0.02;
  }
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  if (p.contorno) {
    // texto queimado na imagem (câmera): contorno escuro por baixo do preenchimento
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = p.contorno.cor;
    ctx.lineWidth = p.contorno.largura;
    ctx.lineJoin = 'round';
    for (const l of p.linhas) ctx.strokeText(l.texto, p.x + l.x, p.y + l.y);
    ctx.restore();
  }
  for (const l of p.linhas) ctx.fillText(l.texto, p.x + l.x, p.y + l.y);
  ctx.restore();
}

/** Um vazio de imagem com cara de miniatura carregando: o tom da pele e o ícone no meio. */
function pintarVazio(ctx, p, u) {
  if (!p.preenche) return;
  ctx.save();
  if (p.opacidade !== undefined) ctx.globalAlpha *= p.opacidade;
  ctx.fillStyle = p.preenche;
  tracarRet(ctx, p.x, p.y, p.w, p.h, cantosDe(p, p.w, p.h));
  ctx.fill();
  const lado = Math.min(p.w, p.h);
  if (lado > 60 * u && p.rotulo !== 'avatar') {
    const tam = Math.min(72 * u, lado * 0.32);
    ctx.globalAlpha = 0.35;
    pintarIcone(ctx, { nome: p.rotulo === 'link' ? 'documento' : 'imagem', x: p.x + (p.w - tam) / 2, y: p.y + (p.h - tam) / 2, w: tam, h: tam, cor: '#000000' });
  }
  ctx.restore();
}

function pintarImagem(ctx, p, imagens, faltando, u) {
  const chave = chaveDaImagem(p.src);
  const img = chave ? imagens.get(chave) : null;
  if (!img) {
    if (p.src) faltando.push(p.src);
    pintarVazio(ctx, p, u);
    return;
  }
  const iw = img.width;
  const ih = img.height;
  ctx.save();
  if (p.opacidade !== undefined) ctx.globalAlpha *= p.opacidade;
  const filtrada = p.filtro ? imagemFiltrada(ctx, p, img, iw, ih) : null;
  if (filtrada) ctx.drawImage(filtrada, p.x, p.y, p.w, p.h);
  else pintarImagemCarregada(ctx, p, img, iw, ih);
  ctx.restore();
}

const filtradas = new Map();

/**
 * A foto lavada da câmera de segurança: recortada como `cover`, reduzida (`resolucao`), em cinza com um tom,
 * contraste, brilho e ruído pela semente. Feita uma vez por tamanho de saída e guardada.
 */
function imagemFiltrada(ctx, p, img, iw, ih) {
  const t = ctx.getTransform?.();
  const escala = t ? Math.hypot(t.a, t.b) : 1;
  const W = Math.max(1, Math.round(p.w * escala));
  const H = Math.max(1, Math.round(p.h * escala));
  const f = p.filtro;
  const chave = `${img.width}x${img.height}|${W}x${H}|${JSON.stringify(f)}`;
  let saida = filtradas.get(chave);
  if (saida) return saida;
  const r = Math.max(0.05, Math.min(1, f.resolucao ?? 1));
  const pw = Math.max(1, Math.round(W * r));
  const ph = Math.max(1, Math.round(H * r));
  const pequeno = createOffscreenCanvas(pw, ph);
  const pc = pequeno?.getContext('2d', { willReadFrequently: true });
  if (!pc) return null;
  const k = Math.max(pw / iw, ph / ih);
  const sw = pw / k;
  const sh = ph / k;
  pc.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, pw, ph);
  let dados;
  try {
    dados = pc.getImageData(0, 0, pw, ph);
  } catch {
    return null; // imagem de outra origem: desenha sem o filtro
  }
  const d = dados.data;
  const tom = /^#[0-9a-f]{6}$/i.test(f.tom ?? '') ? [1, 3, 5].map(i => parseInt(f.tom.slice(i, i + 2), 16) / 255) : [1, 1, 1];
  const contraste = f.contraste ?? 1;
  const brilho = f.brilho ?? 1;
  const ruido = f.ruido ?? 0;
  const cinza = f.cinza ?? 0;
  let semente = ((f.semente ?? 7) % 2147483646) + 1;
  const rnd = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    const n = (rnd() - 0.5) * ruido;
    for (let ch = 0; ch < 3; ch++) {
      const base = (d[i + ch] / 255) * (1 - cinza) + l * cinza * tom[ch];
      const v = ((base - 0.5) * contraste + 0.5) * brilho + n;
      d[i + ch] = Math.max(0, Math.min(255, v * 255));
    }
  }
  pc.putImageData(dados, 0, 0);
  saida = createOffscreenCanvas(W, H);
  const sc = saida?.getContext('2d');
  if (!sc) return null;
  sc.imageSmoothingEnabled = true;
  sc.imageSmoothingQuality = 'low';
  sc.drawImage(pequeno, 0, 0, W, H);
  if (filtradas.size > 12) filtradas.clear();
  filtradas.set(chave, saida);
  return saida;
}

function pintarImagemCarregada(ctx, p, img, iw, ih) {
  if (p.ajuste === 'conter') {
    // figurinha: a imagem inteira, centrada, sem recorte (como `object-fit: contain`)
    const k = Math.min(p.w / iw, p.h / ih);
    ctx.drawImage(img, p.x + (p.w - iw * k) / 2, p.y + (p.h - ih * k) / 2, iw * k, ih * k);
    return;
  }
  // cobre a caixa (como `object-fit: cover`), recortada nos cantos
  const k = Math.max(p.w / iw, p.h / ih);
  const sw = p.w / k;
  const sh = p.h / k;
  ctx.save();
  tracarRet(ctx, p.x, p.y, p.w, p.h, cantosDe(p, p.w, p.h));
  ctx.clip();
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, p.x, p.y, p.w, p.h);
  ctx.restore();
}

/**
 * Desenha a camada `tela` com o contexto já no centro da camada (como o `drawLayer` deixa).
 * `escala` é a do documento; `imagens` é o mapa de imagens carregadas e `faltando` recebe as que não vieram.
 */
export function drawTelaLayer(ctx, layer, escala = 1, { imagens = new Map(), faltando = [] } = {}) {
  const tela = layer.tela;
  if (!tela) return;
  const W = layer.width;
  const H = layer.height;
  let diagrama;
  try {
    diagrama = diagramaDe(tela, W, H);
  } catch {
    return; // dados inválidos não derrubam o desenho do documento (a validação já avisa no editor)
  }
  const u = tela.escala ?? 1;

  ctx.save();
  // o canto da camada cai num pixel inteiro do canvas quando a camada não está girada
  let ox = (-W / 2) * escala;
  let oy = (-H / 2) * escala;
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  const reto = m && Math.abs(m.b) < 1e-9 && Math.abs(m.c) < 1e-9 && m.a > 0 && m.d > 0;
  if (reto) {
    ox += (Math.round(m.e + m.a * ox) - (m.e + m.a * ox)) / m.a;
    oy += (Math.round(m.f + m.d * oy) - (m.f + m.d * oy)) / m.d;
  }
  ctx.translate(ox, oy);
  ctx.scale(escala, escala);
  const px = reto ? m.a * escala : escala;
  const encaixe = v => Math.round(v * px) / px;

  // a tela é um retângulo: nada sai dela
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  for (const p of diagrama.primitivas) {
    if (p.tipo === 'rect') pintarRet(ctx, p, encaixe, u);
    else if (p.tipo === 'texto') pintarTexto(ctx, p);
    else if (p.tipo === 'icone') pintarIcone(ctx, p);
    else if (p.tipo === 'caminho') pintarCaminho(ctx, p);
    else if (p.tipo === 'imagem') pintarImagem(ctx, p, imagens, faltando, u);
  }
  ctx.restore();
}
