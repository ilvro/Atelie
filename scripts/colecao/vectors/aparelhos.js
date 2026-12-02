/**
 * Molduras de aparelho (T4): o print vira objeto. Cada aparelho tem a tela como janela transparente e
 * declara onde ela fica em `meta.tela: { x, y, w, h, raio }` (px do próprio SVG), para o `encaixarTela`
 * pôr a camada `tela` logo abaixo, no lugar certo. Desenho próprio, sem marca nem logotipo.
 */
import { f, svg, shadowDef, linearDef, item } from './svgkit.js';
import { wordPath } from './letters.js';

const CAT = 'Interfaces';

/** Retângulo arredondado como caminho (para recortar a janela da tela com evenodd). */
const rr = (x, y, w, h, r) => {
  const q = Math.min(r, w / 2, h / 2);
  return `M ${f(x + q)} ${f(y)} H ${f(x + w - q)} A ${f(q)} ${f(q)} 0 0 1 ${f(x + w)} ${f(y + q)} V ${f(y + h - q)} A ${f(q)} ${f(q)} 0 0 1 ${f(x + w - q)} ${f(y + h)} H ${f(x + q)} A ${f(q)} ${f(q)} 0 0 1 ${f(x)} ${f(y + h - q)} V ${f(y + q)} A ${f(q)} ${f(q)} 0 0 1 ${f(x + q)} ${f(y)} Z`;
};
const comJanela = (fora, tela) => `${fora} ${rr(tela.x, tela.y, tela.w, tela.h, tela.raio)}`;

/** O brilho do vidro por cima da tela: faixa diagonal quase invisível. */
const brilho = (id, t, forca = 0.07) =>
  `<path d="${rr(t.x, t.y, t.w, t.h, t.raio)}" fill="url(#${id})"/>`;
const brilhoDef = (id, forca = 0.07) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0.7"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.3" stop-color="#fff" stop-opacity="${forca}"/><stop offset="0.42" stop-color="#fff" stop-opacity="${forca * 0.25}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;

/** Um dígito (ou * e #) em traço, centrado em (cx, cy). */
function digito(ch, cx, cy, s, cor, largura = 1.6) {
  const d = ch === '*' ? 'M 2 3 L 2 7 M 0.3 4 L 3.7 6 M 3.7 4 L 0.3 6' : wordPath(ch).d;
  return `<path d="${d}" transform="translate(${f(cx - 2 * s)} ${f(cy - 5 * s)}) scale(${s})" fill="none" stroke="${cor}" stroke-width="${f(largura / s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const aparelho = (id, nome, tags, w, h, corpo, defs, tela) => ({
  ...item(id, nome, CAT, ['interface', 'aparelho', 'moldura', ...tags], svg(w, h, corpo, defs), w, h),
  meta: { tela },
});

// ── Celular moderno ──────────────────────────────────────────────────────────

const CORES = {
  grafite: { nome: 'grafite', aro: '#3a3c41', aroClaro: '#767a82', capinha: { nome: 'verde-musgo', cor: '#56634c', escura: '#3c4636' } },
  prata: { nome: 'prata', aro: '#c4c7cc', aroClaro: '#f4f5f7', capinha: { nome: 'azul-marinho', cor: '#2a3550', escura: '#1b2236' } },
  coral: { nome: 'coral', aro: '#d46f5b', aroClaro: '#f6ae9c', capinha: { nome: 'rosa', cor: '#e2b0b3', escura: '#c48e93' } },
};

function celularModerno(corId, capinha) {
  const c = CORES[corId];
  const o = capinha ? 30 : 0; // a capinha afasta o aparelho da borda
  const W = 600 + o * 2;
  const H = 1220 + o * 2;
  // `seguro`: a ilha desce 60 px abaixo do topo da tela, e os cantos de raio 70 pedem recuo na barra de status
  const tela = { x: 44 + o, y: 46 + o, w: 512, h: 1128, raio: 70, seguro: { topo: 76, lados: 30 } };
  const aro = rr(20 + o, 20 + o, 560, 1180, 96);
  const vidro = rr(29 + o, 29 + o, 542, 1162, 88);
  const defs = shadowDef('s', 7, 8, 0.45)
    + linearDef('aro', [[0, c.aroClaro], [0.06, c.aro], [0.5, c.aro], [0.94, c.aro], [1, c.aroClaro]], 1, 0)
    + brilhoDef('b')
    + (capinha ? linearDef('cap', [[0, c.capinha.cor], [1, c.capinha.escura]], 0.4, 1) : '');
  const botoes = capinha
    ? `<rect x="${W - 22}" y="${330 + o}" width="10" height="160" rx="5" fill="${c.capinha.escura}"/><rect x="12" y="${250 + o}" width="10" height="64" rx="5" fill="${c.capinha.escura}"/><rect x="12" y="${340 + o}" width="10" height="104" rx="5" fill="${c.capinha.escura}"/><rect x="12" y="${462 + o}" width="10" height="104" rx="5" fill="${c.capinha.escura}"/>`
    : `<rect x="577" y="330" width="7" height="150" rx="3" fill="url(#aro)"/><rect x="16" y="250" width="7" height="60" rx="3" fill="url(#aro)"/><rect x="16" y="340" width="7" height="100" rx="3" fill="url(#aro)"/><rect x="16" y="460" width="7" height="100" rx="3" fill="url(#aro)"/>`;
  const ilha = `<rect x="${225 + o}" y="${64 + o}" width="150" height="42" rx="21" fill="#050506"/><circle cx="${350 + o}" cy="${85 + o}" r="9" fill="#11131a"/><circle cx="${347 + o}" cy="${82 + o}" r="3" fill="#2b3550"/>`;
  const vidroComJanela = `<path fill-rule="evenodd" d="${comJanela(vidro, tela)}" fill="#0a0a0c"/><path d="${vidro}" fill="none" stroke="#fff" stroke-opacity="0.08" stroke-width="2"/>`;
  // com capinha, a borda de silicone cobre o aro e avança um fio sobre o vidro
  const borda = rr(57, 57, W - 114, H - 114, 92);
  const corpo = capinha
    ? `<g filter="url(#s)">${vidroComJanela}<path fill-rule="evenodd" d="${rr(14, 14, W - 28, H - 28, 124)} ${borda}" fill="url(#cap)"/><path d="${rr(16, 16, W - 32, H - 32, 122)}" fill="none" stroke="#fff" stroke-opacity="0.14" stroke-width="2"/><path d="${borda}" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="4"/><path d="${rr(61, 61, W - 122, H - 122, 88)}" fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="5"/>${botoes}</g>${ilha}${brilho('b', tela)}`
    : `<g filter="url(#s)">${botoes}<path fill-rule="evenodd" d="${comJanela(aro, tela)}" fill="url(#aro)"/>${vidroComJanela}</g>${ilha}${brilho('b', tela)}`;
  const nome = `Aparelho · celular moderno ${c.nome}${capinha ? ` com capinha ${c.capinha.nome}` : ''}`;
  const id = `casa-aparelho-celular-${corId}${capinha ? '-capinha' : ''}`;
  return aparelho(id, nome, ['celular', 'smartphone', 'moderno', c.nome, ...(capinha ? ['capinha', c.capinha.nome] : [])], W, H, corpo, defs, tela);
}

// ── Celular de abrir ─────────────────────────────────────────────────────────

function celularDeAbrir() {
  const W = 440; const H = 1040;
  const tela = { x: 88, y: 98, w: 264, h: 330, raio: 8 };
  const defs = shadowDef('s', 6, 7, 0.45)
    + linearDef('m', [[0, '#dfe2e6'], [0.5, '#a7adb5'], [1, '#c9cdd3']], 1, 0)
    + linearDef('dob', [[0, '#e9ebee'], [0.45, '#8d939b'], [1, '#5f646b']], 0, 1)
    + linearDef('tecla', [[0, '#41464e'], [1, '#2a2e34']], 0, 1)
    + brilhoDef('b', 0.09);
  const tampa = rr(40, 20, 360, 474, 50);
  const tampaDentro = rr(58, 38, 324, 438, 38);
  const fone = `<rect x="180" y="58" width="80" height="12" rx="6" fill="#0b0c0e"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${192 + i * 14}" cy="64" r="2" fill="#2a2d33"/>`).join('')}`;
  const base = rr(40, 538, 360, 482, 50);
  const baseDentro = rr(58, 550, 324, 452, 38);
  const soft = `<rect x="84" y="578" width="70" height="26" rx="13" fill="url(#tecla)"/><rect x="286" y="578" width="70" height="26" rx="13" fill="url(#tecla)"/>`;
  const nav = `<circle cx="220" cy="626" r="50" fill="url(#tecla)" stroke="#565c65" stroke-width="2"/><circle cx="220" cy="626" r="20" fill="#565c65"/><path d="M 220 584 l -6 8 h 12 Z M 220 668 l -6 -8 h 12 Z M 178 626 l 8 -6 v 12 Z M 262 626 l -8 -6 v 12 Z" fill="#9aa1ab"/>`;
  const tel = (x, cor) => `<rect x="${x}" y="622" width="70" height="40" rx="14" fill="url(#tecla)"/><path d="M ${x + 24} ${636} q 6 -6 12 0 l 4 4 q 2 2 8 0" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round"/>`;
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((ch, i) => {
    const cx = [120, 220, 320][i % 3];
    const cy = 718 + Math.floor(i / 3) * 70;
    return `<rect x="${cx - 44}" y="${cy - 26}" width="88" height="52" rx="16" fill="url(#tecla)"/><path d="M ${cx - 38} ${cy - 24} H ${cx + 38}" stroke="#fff" stroke-opacity="0.1" stroke-width="2"/>${digito(ch, cx, cy, 3.4, '#dfe4ea')}`;
  }).join('');
  const corpo = `<g filter="url(#s)"><path fill-rule="evenodd" d="${comJanela(tampa, tela)}" fill="url(#m)"/><path fill-rule="evenodd" d="${comJanela(tampaDentro, tela)}" fill="#1b1e23"/><path d="${rr(tela.x - 6, tela.y - 6, tela.w + 12, tela.h + 12, 12)} ${rr(tela.x, tela.y, tela.w, tela.h, tela.raio)}" fill-rule="evenodd" fill="#050506"/>${fone}<path d="${base}" fill="url(#m)"/><path d="${baseDentro}" fill="#22252b"/><rect x="28" y="486" width="384" height="60" rx="28" fill="url(#dob)"/><path d="M 40 516 H 400" stroke="#000" stroke-opacity="0.25" stroke-width="2"/>${soft}${nav}${tel(84, '#5fcf7a')}${tel(286, '#e0605a')}${teclas}<circle cx="220" cy="990" r="3" fill="#0b0c0e"/></g>${brilho('b', tela)}`;
  return aparelho('casa-aparelho-celular-de-abrir', 'Aparelho · celular de abrir (aberto)', ['celular', 'flip', 'de abrir', 'anos 2000', 'antigo'], W, H, corpo, defs, tela);
}

// ── Celular de teclas ────────────────────────────────────────────────────────

function celularDeTeclas() {
  const W = 400; const H = 960;
  const tela = { x: 104, y: 142, w: 192, h: 160, raio: 4 };
  const defs = shadowDef('s', 6, 7, 0.45)
    + linearDef('c', [[0, '#3c4a60'], [0.5, '#2c3748'], [1, '#222b39']], 1, 0)
    + linearDef('tc', [[0, '#e4e8ee'], [1, '#b7bec8']], 0, 1)
    + linearDef('lente', [[0, '#2a313c'], [1, '#161a21']], 0, 1)
    + brilhoDef('b', 0.12);
  const fora = rr(30, 20, 340, 920, 96);
  const frente = rr(44, 34, 312, 892, 84);
  const lente = rr(82, 118, 236, 210, 22);
  const fone = `<rect x="160" y="74" width="80" height="10" rx="5" fill="#141922"/>`;
  const nav = `<rect x="140" y="372" width="120" height="70" rx="35" fill="url(#tc)" stroke="#8d96a3" stroke-width="2"/><rect x="72" y="366" width="56" height="36" rx="16" fill="url(#tc)"/><rect x="272" y="366" width="56" height="36" rx="16" fill="url(#tc)"/><rect x="72" y="414" width="56" height="36" rx="16" fill="url(#tc)"/><rect x="272" y="414" width="56" height="36" rx="16" fill="url(#tc)"/><path d="M 88 432 q 6 -6 12 0 l 4 4" fill="none" stroke="#3f9a52" stroke-width="3.5" stroke-linecap="round"/><path d="M 288 432 q 6 -6 12 0 l 4 4" fill="none" stroke="#c4473f" stroke-width="3.5" stroke-linecap="round"/>`;
  const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((ch, i) => {
    const cx = [112, 200, 288][i % 3];
    const cy = 520 + Math.floor(i / 3) * 92;
    return `<rect x="${cx - 38}" y="${cy - 30}" width="76" height="60" rx="26" fill="url(#tc)"/><path d="M ${cx - 26} ${cy - 27} H ${cx + 26}" stroke="#fff" stroke-opacity="0.7" stroke-width="2"/>${digito(ch, cx, cy, 3.2, '#26303c', 1.8)}`;
  }).join('');
  const corpo = `<g filter="url(#s)"><path fill-rule="evenodd" d="${comJanela(fora, tela)}" fill="url(#c)"/><path fill-rule="evenodd" d="${comJanela(frente, tela)}" fill="#33405a" opacity="0.55"/><path fill-rule="evenodd" d="${comJanela(lente, tela)}" fill="url(#lente)"/><path d="${lente}" fill="none" stroke="#000" stroke-opacity="0.4" stroke-width="3"/>${fone}${nav}${teclas}<circle cx="200" cy="900" r="3" fill="#141922"/></g>${brilho('b', { x: 82, y: 118, w: 236, h: 210, raio: 22 }, 0.12)}`;
  return aparelho('casa-aparelho-celular-de-teclas', 'Aparelho · celular de teclas (tela monocromática)', ['celular', 'teclas', 'antigo', 'anos 2000', 'monocromático'], W, H, corpo, defs, tela);
}

// ── Notebook aberto ──────────────────────────────────────────────────────────

function notebook() {
  const W = 1400; const H = 1000;
  const tela = { x: 206, y: 58, w: 988, h: 592, raio: 4 };
  const defs = shadowDef('s', 8, 10, 0.4)
    + linearDef('tampa', [[0, '#b9bdc3'], [1, '#8f9399']], 0, 1)
    + linearDef('deck', [[0, '#c9cdd2'], [1, '#a4a8ae']], 0, 1)
    + brilhoDef('b', 0.06);
  const xL = y => 150 - ((y - 712) * 120) / 238;
  const xR = y => 1250 + ((y - 712) * 120) / 238;
  const linhas = [14, 14, 13, 12, 0];
  let teclas = '';
  for (let r = 0; r < 5; r++) {
    const y0 = 730 + r * 27;
    const y1 = y0 + 22;
    const l0 = xL(y0) + 96; const r0 = xR(y0) - 96;
    const l1 = xL(y1) + 96; const r1 = xR(y1) - 96;
    const n = linhas[r];
    const quad = (a, b) => {
      const ax0 = l0 + (r0 - l0) * a; const bx0 = l0 + (r0 - l0) * b;
      const ax1 = l1 + (r1 - l1) * a; const bx1 = l1 + (r1 - l1) * b;
      return `<path d="M ${f(ax0)} ${y0} L ${f(bx0)} ${y0} L ${f(bx1)} ${y1} L ${f(ax1)} ${y1} Z" fill="#26282c"/>`;
    };
    if (n) for (let k = 0; k < n; k++) teclas += quad(k / n + 0.06 / n, (k + 1) / n - 0.06 / n);
    else teclas += quad(0.005, 0.12) + quad(0.13, 0.22) + quad(0.23, 0.72) + quad(0.73, 0.82) + quad(0.83, 0.995);
  }
  const pad = `<path d="M 560 880 L 840 880 L 856 936 L 544 936 Z" fill="#000" fill-opacity="0.07" stroke="#000" stroke-opacity="0.16" stroke-width="2"/>`;
  const tampa = rr(170, 20, 1060, 694, 26);
  const moldura = rr(182, 32, 1036, 670, 16);
  const corpo = `<g filter="url(#s)"><path d="M 150 712 L 1250 712 L 1370 950 L 30 950 Z" fill="url(#deck)"/><path d="M 30 950 L 1370 950 L 1366 968 Q 1364 976 1352 976 L 48 976 Q 36 976 34 968 Z" fill="#7f838a"/><path d="M 150 712 L 1250 712" stroke="#fff" stroke-opacity="0.5" stroke-width="2"/>${teclas}${pad}<path d="M 620 952 h 160" stroke="#5f636a" stroke-width="3" stroke-linecap="round"/><path fill-rule="evenodd" d="${comJanela(tampa, tela)}" fill="url(#tampa)"/><path fill-rule="evenodd" d="${comJanela(moldura, tela)}" fill="#0d0e10"/><circle cx="700" cy="45" r="5" fill="#1d2230"/><circle cx="699" cy="44" r="1.6" fill="#4a5a80"/><rect x="186" y="706" width="1028" height="10" rx="4" fill="#3b3e43"/></g>${brilho('b', tela, 0.06)}`;
  return aparelho('casa-aparelho-notebook', 'Aparelho · notebook aberto', ['notebook', 'computador', 'laptop', 'moderno'], W, H, corpo, defs, tela);
}

// ── Monitor CRT bege ─────────────────────────────────────────────────────────

function monitorCrt() {
  const W = 1000; const H = 1000;
  const tela = { x: 150, y: 126, w: 700, h: 520, raio: 48 };
  const defs = shadowDef('s', 9, 10, 0.4)
    + linearDef('bege', [[0, '#e6dfc9'], [1, '#c9c0a3']], 0, 1)
    + linearDef('bisel', [[0, '#cfc7ad'], [1, '#e2dbc4']], 0, 1)
    + `<radialGradient id="curva" cx="0.5" cy="0.5" r="0.62"><stop offset="0.62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></radialGradient>`
    + `<radialGradient id="reflexo" cx="0.28" cy="0.2" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
  const caixa = rr(40, 30, 920, 784, 64);
  const bisel = rr(92, 74, 816, 632, 46);
  const fundo = rr(126, 104, 748, 566, 60);
  const respiros = Array.from({ length: 9 }, (_, i) => `<rect x="${600 + i * 20}" y="742" width="8" height="40" rx="4" fill="#a79e82"/>`).join('');
  const corpo = `<g filter="url(#s)"><path d="M 400 812 L 600 812 L 646 872 L 354 872 Z" fill="#c3ba9d"/><rect x="270" y="864" width="460" height="76" rx="32" fill="url(#bege)"/><path d="M 290 870 H 710" stroke="#fff" stroke-opacity="0.35" stroke-width="3"/><path fill-rule="evenodd" d="${comJanela(caixa, tela)}" fill="url(#bege)"/><path fill-rule="evenodd" d="${comJanela(bisel, tela)}" fill="url(#bisel)"/><path d="${bisel}" fill="none" stroke="#a89f83" stroke-width="3"/><path fill-rule="evenodd" d="${comJanela(fundo, tela)}" fill="#26271f"/><path d="${caixa}" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="3"/><rect x="150" y="740" width="150" height="34" rx="6" fill="#d9d2bb" stroke="#a89f83" stroke-width="2"/>${respiros}<rect x="800" y="744" width="64" height="34" rx="8" fill="#d2caaf" stroke="#9c9378" stroke-width="2"/><circle cx="886" cy="761" r="7" fill="#49c15e"/><circle cx="884" cy="759" r="2.5" fill="#c8f5cf"/></g><path d="${rr(tela.x, tela.y, tela.w, tela.h, tela.raio)}" fill="url(#curva)"/><path d="${rr(tela.x, tela.y, tela.w, tela.h, tela.raio)}" fill="url(#reflexo)"/>`;
  return aparelho('casa-aparelho-monitor-crt-bege', 'Aparelho · monitor CRT bege', ['monitor', 'crt', 'computador', 'anos 90', 'retrô', 'bege'], W, H, corpo, defs, tela);
}

// ── Tablet ───────────────────────────────────────────────────────────────────

function tablet() {
  const W = 1040; const H = 1400;
  const tela = { x: 70, y: 72, w: 900, h: 1256, raio: 22 };
  const defs = shadowDef('s', 8, 9, 0.42)
    + linearDef('aro', [[0, '#eef0f2'], [0.04, '#b7bbc1'], [0.96, '#b7bbc1'], [1, '#eef0f2']], 1, 0)
    + brilhoDef('b', 0.06);
  const fora = rr(20, 20, 1000, 1360, 82);
  const vidro = rr(28, 28, 984, 1344, 76);
  const corpo = `<g filter="url(#s)"><rect x="740" y="14" width="120" height="8" rx="3" fill="#b7bbc1"/><path fill-rule="evenodd" d="${comJanela(fora, tela)}" fill="url(#aro)"/><path fill-rule="evenodd" d="${comJanela(vidro, tela)}" fill="#0b0b0d"/><path d="${vidro}" fill="none" stroke="#fff" stroke-opacity="0.07" stroke-width="2"/><circle cx="520" cy="50" r="7" fill="#151822"/><circle cx="518" cy="48" r="2.4" fill="#34405e"/></g>${brilho('b', tela, 0.06)}`;
  return aparelho('casa-aparelho-tablet', 'Aparelho · tablet', ['tablet', 'moderno', 'tela grande'], W, H, corpo, defs, tela);
}

// ── Pager ────────────────────────────────────────────────────────────────────

function pager() {
  const W = 640; const H = 380;
  const tela = { x: 80, y: 98, w: 360, h: 136, raio: 6 };
  const defs = shadowDef('s', 6, 7, 0.45)
    + linearDef('p', [[0, '#34373c'], [1, '#17191c']], 0, 1)
    + linearDef('bt', [[0, '#4a4e55'], [1, '#2c2f34']], 0, 1)
    + brilhoDef('b', 0.1);
  const fora = rr(20, 40, 600, 320, 64);
  const bisel = rr(60, 78, 400, 176, 18);
  const corpo = `<g filter="url(#s)"><rect x="210" y="18" width="220" height="44" rx="14" fill="#2a2c30"/><path fill-rule="evenodd" d="${comJanela(fora, tela)}" fill="url(#p)"/><path d="${fora}" fill="none" stroke="#fff" stroke-opacity="0.1" stroke-width="2"/><path fill-rule="evenodd" d="${comJanela(bisel, tela)}" fill="#0c0d0f"/><path d="${bisel}" fill="none" stroke="#000" stroke-opacity="0.6" stroke-width="3"/>${[112, 172, 232].map(y => `<circle cx="536" cy="${y}" r="24" fill="url(#bt)"/><circle cx="536" cy="${y}" r="24" fill="none" stroke="#000" stroke-opacity="0.5" stroke-width="2"/>`).join('')}<rect x="140" y="282" width="240" height="46" rx="23" fill="url(#bt)"/><path d="M 160 286 H 360" stroke="#fff" stroke-opacity="0.12" stroke-width="2"/><circle cx="500" cy="70" r="6" fill="#d84b3c"/><circle cx="499" cy="69" r="2" fill="#ffb3a8"/></g>${brilho('b', bisel ? { x: 60, y: 78, w: 400, h: 176, raio: 18 } : tela, 0.1)}`;
  return aparelho('casa-aparelho-pager', 'Aparelho · pager', ['pager', 'bipe', 'anos 90', 'retrô'], W, H, corpo, defs, tela);
}

export function items() {
  return [
    ...Object.keys(CORES).flatMap(cor => [celularModerno(cor, false), celularModerno(cor, true)]),
    celularDeAbrir(), celularDeTeclas(), notebook(), monitorCrt(), tablet(), pager(),
  ];
}
