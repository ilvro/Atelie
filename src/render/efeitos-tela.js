/**
 * Efeitos de tela (T4): a tela rachada e a "foto da tela".
 *
 * - `tela-rachada` é uma camada por cima, como as outras: rachaduras radiais a partir de um ponto, com
 *   galhos, anéis de teia, lascas e brilho nas arestas. Desenha linha escura e linha clara juntas, então
 *   aparece tanto numa tela clara quanto numa escura (mesclagem normal).
 * - `foto-de-tela` não cabe numa sobreposição: a foto entorta e desfoca o que está por baixo. O
 *   `renderHandoutSync` recorta o que já foi desenhado sob a caixa da camada e chama `fotografarTela`,
 *   que devolve a foto pronta (perspectiva leve, borda desfocada, pretos levantados, moiré, reflexo,
 *   dedo fora de foco e vinheta). Sozinha (miniatura do painel), a camada desenha só os véus.
 *
 * Tudo determinístico pela semente; nunca Math.random().
 */
import { createOffscreenCanvas } from './offscreen.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, padrao) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao);

// ── Tela rachada ─────────────────────────────────────────────────────────────

/** Um caminho de rachadura a partir de (x, y) no ângulo dado, com passos tortos; devolve a lista de pontos. */
function trilha(x, y, angulo, comprimento, passo, rand, torcao = 0.28) {
  const pts = [[x, y]];
  let a = angulo;
  let andado = 0;
  while (andado < comprimento) {
    const p = passo * (0.55 + rand() * 0.9);
    a += (rand() - 0.5) * torcao * 2;
    // a rachadura volta para a direção original: o vidro quebra quase em linha reta
    a += (angulo - a) * 0.35;
    x += Math.cos(a) * p;
    y += Math.sin(a) * p;
    andado += p;
    pts.push([x, y]);
  }
  return pts;
}

/** Os traços da rachadura (geometria pura, testável): raios, galhos, anéis e o miolo do impacto. */
export function geometriaRachadura(W, H, amt, params, rand, scale = 1) {
  const cx = clamp(num(params.x, 0.68), 0, 1) * W;
  const cy = clamp(num(params.y, 0.3), 0, 1) * H;
  const alcance = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
  const nRaios = Math.round(clamp(num(params.raios, 14), 3, 32) * (0.55 + 0.45 * amt));
  const passo = 26 * scale;
  const raios = [];
  const galhos = [];
  const base = rand() * Math.PI * 2;
  for (let i = 0; i < nRaios; i++) {
    const ang = base + (i / nRaios) * Math.PI * 2 + (rand() - 0.5) * (Math.PI / nRaios) * 1.4;
    // com pouca força, as rachaduras param no meio; com muita, atravessam a tela
    const comp = alcance * (0.25 + 0.85 * amt) * (0.45 + rand() * 0.75);
    const pts = trilha(cx, cy, ang, comp, passo, rand);
    raios.push({ ang, pts });
    // galhos: saem de um ponto do raio, abrindo para um lado
    const nGalhos = Math.floor(rand() * (1 + 3 * amt));
    for (let g = 0; g < nGalhos; g++) {
      const k = 2 + Math.floor(rand() * Math.max(1, pts.length - 3));
      const [gx, gy] = pts[Math.min(k, pts.length - 1)];
      const ga = ang + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.6);
      galhos.push(trilha(gx, gy, ga, comp * (0.12 + rand() * 0.3), passo * 0.8, rand, 0.35));
    }
  }
  // anéis de teia: ligam raios vizinhos perto do impacto
  const aneis = [];
  const nAneis = Math.round(1 + 3 * amt);
  for (let r = 0; r < nAneis; r++) {
    const raio = (22 + r * (34 + rand() * 30)) * scale * (0.8 + amt * 0.6);
    for (let i = 0; i < raios.length; i++) {
      if (rand() > 0.62 + 0.2 * amt) continue;
      const a = raios[i];
      const b = raios[(i + 1) % raios.length];
      const pa = pontoNoRaio(a.pts, raio * (0.85 + rand() * 0.3));
      const pb = pontoNoRaio(b.pts, raio * (0.85 + rand() * 0.3));
      if (!pa || !pb) continue;
      const mx = (pa[0] + pb[0]) / 2 + (rand() - 0.5) * 6 * scale;
      const my = (pa[1] + pb[1]) / 2 + (rand() - 0.5) * 6 * scale;
      aneis.push([pa, [mx, my], pb]);
    }
  }
  // miolo: estilhaços curtos e o ponto esbranquiçado do impacto
  const miolo = [];
  const raioMiolo = (10 + 16 * amt) * scale;
  for (let i = 0; i < 10 + Math.round(16 * amt); i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * raioMiolo;
    const l = (3 + rand() * 9) * scale;
    const b = a + (rand() - 0.5) * 2.4;
    const x0 = cx + Math.cos(a) * d;
    const y0 = cy + Math.sin(a) * d;
    miolo.push([[x0, y0], [x0 + Math.cos(b) * l, y0 + Math.sin(b) * l]]);
  }
  const lasca = [];
  const nl = 9;
  for (let i = 0; i < nl; i++) {
    const a = (i / nl) * Math.PI * 2;
    const d = raioMiolo * (0.35 + rand() * 0.55);
    lasca.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
  }
  return { centro: [cx, cy], raios, galhos, aneis, miolo, lasca, raioMiolo };
}

function pontoNoRaio(pts, distancia) {
  const [x0, y0] = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - x0, pts[i][1] - y0);
    if (d >= distancia) return pts[i];
  }
  return null;
}

function tracar(ctx, pts, dx = 0, dy = 0) {
  ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
}

function caixaArredondada(ctx, W, H, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(0, 0, W, H, r);
  else ctx.rect(0, 0, W, H);
}

export function drawTelaRachada(ctx, W, H, amt, params, rand, scale) {
  if (amt <= 0) return;
  const g = geometriaRachadura(W, H, amt, params, rand, scale);
  const linhas = [...g.raios.map(r => r.pts), ...g.galhos, ...g.aneis];
  ctx.save();
  const raio = Math.max(0, num(params.raio, 0)) * scale;
  if (raio > 0) {
    caixaArredondada(ctx, W, H, raio);
    ctx.clip();
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // lascas: os planos do vidro entre raios vizinhos, perto do impacto, refletem a luz de outro jeito
  for (let i = 0; i < g.raios.length; i++) {
    if (rand() > 0.45) continue;
    const a = g.raios[i].pts;
    const b = g.raios[(i + 1) % g.raios.length].pts;
    const na = Math.min(a.length, 2 + Math.floor(rand() * 4));
    const nb = Math.min(b.length, 2 + Math.floor(rand() * 4));
    ctx.fillStyle = rand() < 0.6 ? `rgba(255, 255, 255, ${0.05 + 0.07 * amt})` : `rgba(0, 0, 0, ${0.05 + 0.06 * amt})`;
    ctx.beginPath();
    ctx.moveTo(g.centro[0], g.centro[1]);
    for (let k = 1; k < na; k++) ctx.lineTo(a[k][0], a[k][1]);
    for (let k = nb - 1; k >= 1; k--) ctx.lineTo(b[k][0], b[k][1]);
    ctx.closePath();
    ctx.fill();
  }

  // brilho: faixas largas e fracas ao longo de alguns raios (luz presa na aresta)
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + 0.12 * amt})`;
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  for (const r of g.raios) if (rand() < 0.4) tracar(ctx, r.pts.slice(0, Math.max(2, Math.ceil(r.pts.length * 0.4))));
  ctx.stroke();

  // a fenda: sombra escura e, deslocada meio pixel, a aresta clara
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.42 + 0.3 * amt})`;
  ctx.lineWidth = Math.max(0.8, 1.5 * scale);
  ctx.beginPath();
  for (const l of linhas) tracar(ctx, l);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 + 0.35 * amt})`;
  ctx.lineWidth = Math.max(0.6, 0.9 * scale);
  ctx.beginPath();
  for (const l of linhas) tracar(ctx, l, 0.9 * scale, 0.7 * scale);
  ctx.stroke();

  // o impacto: estilhaços e o vidro moído, esbranquiçado
  ctx.fillStyle = `rgba(235, 240, 245, ${0.35 + 0.3 * amt})`;
  ctx.beginPath();
  tracar(ctx, g.lasca);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 + 0.25 * amt})`;
  ctx.lineWidth = Math.max(0.6, 1 * scale);
  ctx.beginPath();
  for (const m of g.miolo) tracar(ctx, m);
  ctx.stroke();
  ctx.strokeStyle = `rgba(0, 0, 0, ${0.5 * amt + 0.2})`;
  ctx.lineWidth = Math.max(0.6, 0.8 * scale);
  ctx.beginPath();
  for (const m of g.miolo) if (rand() < 0.5) tracar(ctx, m, -0.8 * scale, -0.6 * scale);
  ctx.stroke();
  ctx.restore();
}

// ── Foto da tela ─────────────────────────────────────────────────────────────

/** Os parâmetros da foto de tela tirados da semente: o ângulo da câmera, o canto do dedo e a cor da luz. */
export function sorteioFotoDeTela(params, rand) {
  const p = params ?? {};
  const eixo = rand() < 0.62 ? 'vertical' : 'horizontal';
  const lado = rand() < 0.5 ? -1 : 1;
  const giro = (rand() - 0.5) * 2.6; // graus
  const dedoCanto = p.dedo === false || p.dedo === 'nenhum' ? null : (typeof p.dedo === 'string' ? p.dedo : (rand() < 0.5 ? 'inferior-esquerdo' : 'inferior-direito'));
  const luz = rand() < 0.5 ? 'fria' : 'quente';
  const reflexoAng = -0.5 - rand() * 0.5;
  const reflexoPos = 0.25 + rand() * 0.5;
  const moireAng = rand() * Math.PI;
  const moireFase = rand() * Math.PI * 2;
  const pele = ['#b07a62', '#8e5b45', '#c99278', '#6e4535'][Math.floor(rand() * 4)];
  return { eixo, lado, giro, dedoCanto, luz, reflexoAng, reflexoPos, moireAng, moireFase, pele };
}

const moireCache = new Map();

/** O moiré: faixas curvas de interferência entre a grade da tela e a do sensor, com franja colorida. */
function canvasMoire(W, H, sorteio, forca) {
  const passo = 3;
  const w = Math.max(1, Math.ceil(W / passo));
  const h = Math.max(1, Math.ceil(H / passo));
  const chave = `${w}x${h}|${sorteio.moireAng.toFixed(4)}|${sorteio.moireFase.toFixed(4)}|${forca.toFixed(3)}`;
  const pronto = moireCache.get(chave);
  if (pronto) return pronto;
  const c = createOffscreenCanvas(w, h);
  if (!c) return null;
  const cx = c.getContext('2d');
  const img = cx.createImageData(w, h);
  const d = img.data;
  const ca = Math.cos(sorteio.moireAng);
  const sa = Math.sin(sorteio.moireAng);
  const esc = 1 / Math.max(w, h);
  const amp = 30 * forca;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x * ca + y * sa) * esc;
      const v = (-x * sa + y * ca) * esc;
      // a frequência cresce para longe do centro (a grade da tela fotografada de viés)
      const fase = sorteio.moireFase + u * 42 + (u * u + v * v * 0.6) * 70;
      const env = 0.55 + 0.45 * Math.sin(v * 9 + u * 3 + sorteio.moireFase);
      const i = (y * w + x) * 4;
      d[i] = 128 + amp * env * Math.sin(fase);
      d[i + 1] = 128 + amp * env * Math.sin(fase + 0.8);
      d[i + 2] = 128 + amp * env * Math.sin(fase + 1.6);
      d[i + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  if (moireCache.size > 8) moireCache.delete(moireCache.keys().next().value);
  moireCache.set(chave, c);
  return c;
}

/** O dedo fora de foco num canto: elipse grande, quente, sem borda nenhuma. */
function desenharDedo(ctx, W, H, sorteio, amt) {
  if (!sorteio.dedoCanto) return;
  const m = Math.min(W, H);
  const esquerda = sorteio.dedoCanto.endsWith('esquerdo');
  const baixo = sorteio.dedoCanto.startsWith('inferior');
  const x = esquerda ? m * 0.03 : W - m * 0.03;
  const y = baixo ? H + m * 0.04 : -m * 0.04;
  const rx = m * 0.2;
  const ry = m * 0.42;
  const giro = (esquerda ? 1 : -1) * (baixo ? 0.5 : -0.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(giro);
  ctx.scale(rx / ry, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  const pele = sorteio.pele;
  g.addColorStop(0, pele);
  g.addColorStop(0.55, pele);
  g.addColorStop(0.8, hexA(pele, 0.55));
  g.addColorStop(1, hexA(pele, 0));
  ctx.globalAlpha = clamp(0.55 + 0.45 * amt, 0, 1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, ry, 0, Math.PI * 2);
  ctx.fill();
  // a luz da tela batendo na ponta do dedo
  const g2 = ctx.createRadialGradient(0, -ry * 0.55, 0, 0, -ry * 0.55, ry * 0.5);
  g2.addColorStop(0, 'rgba(255, 236, 222, 0.28)');
  g2.addColorStop(1, 'rgba(255, 236, 222, 0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(0, -ry * 0.55, ry * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${a})`;
}

/**
 * Os véus da foto (moiré, reflexo, dedo, vinheta). `composto`: mesclados sobre a foto já entortada;
 * solto (miniatura): só por cima, com mesclagem normal.
 */
export function drawVeusFotoDeTela(ctx, W, H, amt, params, rand, scale, { composto = false } = {}) {
  if (amt <= 0) return;
  const p = params ?? {};
  const s = sorteioFotoDeTela(p, rand);
  const moire = clamp(num(p.moire, 0.5), 0, 1) * amt;
  const reflexo = clamp(num(p.reflexo, 0.5), 0, 1) * amt;

  ctx.save();
  if (moire > 0) {
    const m = canvasMoire(W, H, s, Math.min(1, moire * 1.4));
    if (m) {
      ctx.globalCompositeOperation = composto ? 'overlay' : 'source-over';
      ctx.globalAlpha = composto ? 0.85 : 0.25 * moire;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(m, 0, 0, W, H);
    }
  }
  if (reflexo > 0) {
    // a faixa diagonal da janela refletida no vidro
    ctx.globalCompositeOperation = composto ? 'screen' : 'source-over';
    ctx.globalAlpha = 1;
    const L = Math.hypot(W, H);
    const cx = W * s.reflexoPos;
    const cy = H * 0.5;
    const ux = Math.cos(s.reflexoAng);
    const uy = Math.sin(s.reflexoAng);
    const g = ctx.createLinearGradient(cx - uy * L * 0.3, cy + ux * L * 0.3, cx + uy * L * 0.3, cy - ux * L * 0.3);
    const a = 0.16 * reflexo;
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.38, `rgba(255, 255, 255, ${a * 0.4})`);
    g.addColorStop(0.47, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(0.56, `rgba(255, 255, 255, ${a * 0.55})`);
    g.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.7, `rgba(255, 255, 255, ${a * 0.3})`);
    g.addColorStop(0.74, 'rgba(255, 255, 255, 0)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // a lâmpada do cômodo, um borrão claro
    const lx = W * (0.2 + rand() * 0.6);
    const ly = H * (0.12 + rand() * 0.25);
    const lr = Math.min(W, H) * 0.35;
    const g2 = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
    g2.addColorStop(0, `rgba(255, 250, 240, ${0.12 * reflexo})`);
    g2.addColorStop(1, 'rgba(255, 250, 240, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  desenharDedo(ctx, W, H, s, amt);
  if (composto) {
    // vinheta da lente
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(1, `rgba(${Math.round(255 - 120 * amt)}, ${Math.round(255 - 125 * amt)}, ${Math.round(255 - 115 * amt)}, 1)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** Desfoque barato e igual em qualquer canvas (sem `ctx.filter`): reduz e amplia com suavização. */
function borrado(src, W, H, fator) {
  const w = Math.max(1, Math.round(W / fator));
  const h = Math.max(1, Math.round(H / fator));
  const a = createOffscreenCanvas(w, h);
  const b = createOffscreenCanvas(W, H);
  const ac = a.getContext('2d');
  ac.imageSmoothingEnabled = true;
  ac.imageSmoothingQuality = 'high';
  ac.drawImage(src, 0, 0, w, h);
  const bc = b.getContext('2d');
  bc.imageSmoothingEnabled = true;
  bc.imageSmoothingQuality = 'high';
  bc.drawImage(a, 0, 0, W, H);
  return b;
}

/**
 * A foto da tela: recebe o recorte (W × H) do que está sob a camada e devolve outro canvas do mesmo
 * tamanho, já fotografado. `fundo` é o que a câmera pega em volta da tela entortada.
 */
export function fotografarTela(fonte, W, H, effect, scale = 1, createRng) {
  const amt = clamp(num(effect.amount, 0.5), 0, 1);
  const p = effect.params ?? {};
  const rand = createRng(effect.seed ?? 1);
  const s = sorteioFotoDeTela(p, createRng(effect.seed ?? 1));
  const out = createOffscreenCanvas(W, H);
  const ctx = out.getContext('2d');
  ctx.fillStyle = typeof p.fundo === 'string' ? p.fundo : '#141416';
  ctx.fillRect(0, 0, W, H);
  if (amt <= 0) {
    ctx.drawImage(fonte, 0, 0);
    return out;
  }

  // 1. perspectiva leve: a tela fotografada de viés vira um trapézio, e a câmera gira um pouco
  const k = 0.07 * clamp(num(p.perspectiva, 0.5), 0, 1) * amt;
  const encolhe = 1 - 0.035 * amt;
  const entortado = createOffscreenCanvas(W, H);
  const ec = entortado.getContext('2d');
  ec.imageSmoothingEnabled = true;
  const faixa = Math.max(1, Math.round(2 * scale));
  if (s.eixo === 'vertical') {
    for (let y = 0; y < H; y += faixa) {
      const t = (y + faixa / 2) / H;
      const lado = s.lado < 0 ? t : 1 - t;
      const esc = encolhe * (1 - k + k * lado);
      // linhas do lado longe ficam mais juntas (encurtamento)
      const yy = H / 2 + (y - H / 2) * encolhe * (1 - k * 0.35 * (s.lado < 0 ? 1 - t : t));
      const w = W * esc;
      ec.drawImage(fonte, 0, y, W, faixa, (W - w) / 2, yy, w, faixa * encolhe + 0.6);
    }
  } else {
    for (let x = 0; x < W; x += faixa) {
      const t = (x + faixa / 2) / W;
      const lado = s.lado < 0 ? t : 1 - t;
      const esc = encolhe * (1 - k + k * lado);
      const xx = W / 2 + (x - W / 2) * encolhe * (1 - k * 0.35 * (s.lado < 0 ? 1 - t : t));
      const h = H * esc;
      ec.drawImage(fonte, x, 0, faixa, H, xx, (H - h) / 2, faixa * encolhe + 0.6, h);
    }
  }
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((s.giro * amt * Math.PI) / 180);
  ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(entortado, 0, 0);
  ctx.restore();

  // 2. a borda sai do foco (pouca profundidade de campo), o centro continua nítido
  const desfoque = clamp(num(p.desfoque, 0.5), 0, 1) * amt;
  if (desfoque > 0) {
    const b = borrado(out, W, H, 2 + 5 * desfoque * Math.max(1, scale));
    const bc = b.getContext('2d');
    bc.globalCompositeOperation = 'destination-in';
    const g = bc.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.55);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, `rgba(0, 0, 0, ${0.5 + 0.5 * desfoque})`);
    bc.fillStyle = g;
    bc.fillRect(0, 0, W, H);
    ctx.drawImage(b, 0, 0);
    // e tudo perde um fio de nitidez (a tela é luz, não tinta)
    const leve = borrado(out, W, H, 1.6);
    ctx.globalAlpha = 0.35 * desfoque;
    ctx.drawImage(leve, 0, 0);
    ctx.globalAlpha = 1;
  }

  // 3. a cor de uma tela fotografada: pretos levantados, brancos estourando um pouco, luz fria ou quente
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = `rgba(26, 28, 34, ${0.9 * amt})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = s.luz === 'fria' ? `rgba(120, 160, 255, ${0.35 * amt})` : `rgba(255, 190, 120, ${0.35 * amt})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 4. véus: moiré, reflexo, dedo, vinheta
  drawVeusFotoDeTela(ctx, W, H, amt, p, rand, scale, { composto: true });

  // 5. ruído do sensor
  const r = createRng((effect.seed ?? 1) + 7919);
  const ruido = createOffscreenCanvas(Math.max(1, Math.ceil(W / 2)), Math.max(1, Math.ceil(H / 2)));
  const rc = ruido.getContext('2d');
  const img = rc.createImageData(ruido.width, ruido.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() - 0.5) * 90;
    img.data[i] = v + (r() - 0.5) * 30;
    img.data[i + 1] = v;
    img.data[i + 2] = v + (r() - 0.5) * 30;
    img.data[i + 3] = 255;
  }
  rc.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.16 * amt;
  ctx.drawImage(ruido, 0, 0, W, H);
  ctx.restore();
  return out;
}
