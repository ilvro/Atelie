import { mulberry32 } from '../../../src/domain/noise.js';

/**
 * Generates an organic melted wax puddle outline as a smooth closed quadratic Bezier SVG path.
 */
function makeWaxPuddlePath(cx, cy, baseR, seed) {
  const rand = mulberry32(seed);
  const steps = 32;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;
  const p5 = rand() * Math.PI * 2;
  const bulgeAngle = rand() * Math.PI * 2;
  const bulge2Angle = bulgeAngle + 1.8 + rand() * 1.4;
  const pts = [];

  for (let i = 0; i < steps; i++) {
    const a = (i * 2 * Math.PI) / steps;
    // Smooth harmonic lobes + 2 squeezed wax bulges + gentle irregularity
    const d1 = Math.cos(a - bulgeAngle);
    const d2 = Math.cos(a - bulge2Angle);
    const bulge = Math.max(0, d1) ** 4 * 11 + Math.max(0, d2) ** 5 * 8;
    const harmonic =
      Math.sin(a * 2 + p2) * 4.5 +
      Math.sin(a * 3 + p3) * 5.2 +
      Math.sin(a * 5 + p5) * 2.4;
    const r = baseR + harmonic + bulge + (rand() - 0.5) * 4.2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }

  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[steps - 1], pts[0]);
  let d = `M ${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  for (let i = 0; i < steps; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % steps];
    const m = mid(cur, nxt);
    d += ` Q ${cur[0].toFixed(1)} ${cur[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

/**
 * Subtle slightly imperfect circular ridge around the stamped center.
 */
function makeImperfectRingPath(cx, cy, baseR, seed, amp = 1.6) {
  const rand = mulberry32(seed + 77);
  const steps = 24;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i * 2 * Math.PI) / steps;
    const r = baseR + Math.sin(a * 2 + p2) * amp + Math.sin(a * 3 + p3) * (amp * 0.65) + (rand() - 0.5) * (amp * 0.5);
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[steps - 1], pts[0]);
  let d = `M ${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  for (let i = 0; i < steps; i++) {
    const cur = pts[i];
    const nxt = pts[(i + 1) % steps];
    const m = mid(cur, nxt);
    d += ` Q ${cur[0].toFixed(1)} ${cur[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

function buildWaxSvg(c, prefix, puddlePath, outerRidgePath, innerDishPath, withCrest) {
  const crestMarkup = withCrest
    ? `
  <!-- Embossed heraldic fleur-de-lis crest -->
  <g transform="translate(100, 100)">
    <!-- Cast shadow of raised wax relief -->
    <g transform="translate(1.8, 2.2)" fill="${c.deep}" opacity="0.68">
      <path d="M 0 -27 C 5 -18 11 -10 10 -1 C 9 6 4 10 0 14 C -4 10 -9 6 -10 -1 C -11 -10 -5 -18 0 -27 Z"/>
      <path d="M 3 4 C 11 -10 23 -12 24 -1 C 25 8 15 12 6 10 C 12 7 15 2 14 -2 C 13 -5 8 -2 3 4 Z"/>
      <path d="M -3 4 C -11 -10 -23 -12 -24 -1 C -25 8 -15 12 -6 10 C -12 7 -15 2 -14 -2 C -13 -5 -8 -2 -3 4 Z"/>
      <path d="M -15 8 L 15 8 C 16 10 16 12 15 13 L -15 13 C -16 12 -16 10 -15 8 Z"/>
      <path d="M -4 13 L 4 13 L 8 24 C 3 21 1 23 0 27 C -1 23 -3 21 -8 24 Z"/>
    </g>
    <!-- Upper-left specular catch on embossed crest -->
    <g transform="translate(-0.9, -0.9)" fill="${c.spec}" opacity="0.32">
      <path d="M 0 -27 C 5 -18 11 -10 10 -1 C 9 6 4 10 0 14 C -4 10 -9 6 -10 -1 C -11 -10 -5 -18 0 -27 Z"/>
      <path d="M 3 4 C 11 -10 23 -12 24 -1 C 25 8 15 12 6 10 C 12 7 15 2 14 -2 C 13 -5 8 -2 3 4 Z"/>
      <path d="M -3 4 C -11 -10 -23 -12 -24 -1 C -25 8 -15 12 -6 10 C -12 7 -15 2 -14 -2 C -13 -5 -8 -2 -3 4 Z"/>
      <path d="M -15 8 L 15 8 C 16 10 16 12 15 13 L -15 13 C -16 12 -16 10 -15 8 Z"/>
    </g>
    <!-- Main sculpted crest body -->
    <g fill="url(#${prefix}-crest)" stroke="${c.dark}" stroke-width="0.9" stroke-linejoin="round">
      <path d="M 0 -27 C 5 -18 11 -10 10 -1 C 9 6 4 10 0 14 C -4 10 -9 6 -10 -1 C -11 -10 -5 -18 0 -27 Z"/>
      <path d="M 3 4 C 11 -10 23 -12 24 -1 C 25 8 15 12 6 10 C 12 7 15 2 14 -2 C 13 -5 8 -2 3 4 Z"/>
      <path d="M -3 4 C -11 -10 -23 -12 -24 -1 C -25 8 -15 12 -6 10 C -12 7 -15 2 -14 -2 C -13 -5 -8 -2 -3 4 Z"/>
      <path d="M -15 8 L 15 8 C 16 10 16 12 15 13 L -15 13 C -16 12 -16 10 -15 8 Z"/>
      <path d="M -4 13 L 4 13 L 8 24 C 3 21 1 23 0 27 C -1 23 -3 21 -8 24 Z"/>
    </g>
    <!-- Subtle inner highlight vein on center petal -->
    <path d="M -1.5 -21 C -3 -13 -4 -7 -2 1" fill="none" stroke="${c.spec}" stroke-width="1.2" stroke-linecap="round" opacity="0.38"/>
  </g>`
    : `
  <!-- Subtle stamped swirl and specular sheen on smooth center dish -->
  <ellipse cx="92" cy="92" rx="22" ry="15" transform="rotate(-24 92 92)" fill="url(#${prefix}-spec)" opacity="0.28"/>
  <circle cx="100" cy="100" r="29" fill="none" stroke="${c.dark}" stroke-width="0.9" opacity="0.28" stroke-dasharray="18 7 10 6"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <radialGradient id="${prefix}-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="62%" stop-color="${c.shadowColor}" stop-opacity="0.44"/>
      <stop offset="86%" stop-color="${c.shadowColor}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${c.shadowColor}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${prefix}-body" cx="35%" cy="30%" r="72%" fx="32%" fy="28%">
      <stop offset="0%" stop-color="${c.light}"/>
      <stop offset="46%" stop-color="${c.base}"/>
      <stop offset="84%" stop-color="${c.dark}"/>
      <stop offset="100%" stop-color="${c.deep}"/>
    </radialGradient>
    <linearGradient id="${prefix}-rim" x1="15%" y1="12%" x2="86%" y2="88%">
      <stop offset="0%" stop-color="${c.hi}"/>
      <stop offset="32%" stop-color="${c.light}"/>
      <stop offset="68%" stop-color="${c.base}"/>
      <stop offset="100%" stop-color="${c.deep}"/>
    </linearGradient>
    <radialGradient id="${prefix}-dish" cx="65%" cy="67%" r="68%">
      <stop offset="0%" stop-color="${c.light}" stop-opacity="0.95"/>
      <stop offset="48%" stop-color="${c.base}"/>
      <stop offset="84%" stop-color="${c.dark}"/>
      <stop offset="100%" stop-color="${c.deep}"/>
    </radialGradient>
    <linearGradient id="${prefix}-bevel" x1="18%" y1="15%" x2="82%" y2="85%">
      <stop offset="0%" stop-color="${c.deep}" stop-opacity="0.88"/>
      <stop offset="45%" stop-color="${c.dark}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${c.hi}" stop-opacity="0.58"/>
    </linearGradient>
    <radialGradient id="${prefix}-spec" cx="38%" cy="34%" r="60%">
      <stop offset="0%" stop-color="${c.spec}" stop-opacity="0.85"/>
      <stop offset="55%" stop-color="${c.spec}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${c.spec}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${prefix}-crest" x1="20%" y1="10%" x2="80%" y2="90%">
      <stop offset="0%" stop-color="${c.hi}"/>
      <stop offset="45%" stop-color="${c.light}"/>
      <stop offset="100%" stop-color="${c.dark}"/>
    </linearGradient>
  </defs>

  <!-- Soft contact & cast shadow on paper -->
  <path d="${puddlePath}" fill="url(#${prefix}-shadow)" transform="translate(4.5, 6) scale(1.03) translate(-3, -3)"/>
  <path d="${puddlePath}" fill="${c.shadowColor}" opacity="0.26" transform="translate(2.2, 3.2)"/>

  <!-- Molten wax puddle body -->
  <path d="${puddlePath}" fill="url(#${prefix}-body)" stroke="${c.deep}" stroke-width="1.3"/>

  <!-- Soft glossy upper-left highlight on molten rim -->
  <path d="${puddlePath}" fill="none" stroke="${c.hi}" stroke-width="2.2" opacity="0.32" transform="translate(1.2, 1.4) scale(0.955) translate(3.2, 3.2)"/>
  <path d="M 48 54 C 62 34 86 24 114 27" fill="none" stroke="${c.spec}" stroke-width="4.2" stroke-linecap="round" opacity="0.26"/>
  <path d="M 35 84 C 35 72 39 62 45 55" fill="none" stroke="${c.spec}" stroke-width="2.6" stroke-linecap="round" opacity="0.2"/>

  <!-- Raised outer lip displaced by the brass signet -->
  <path d="${outerRidgePath}" fill="url(#${prefix}-rim)" stroke="${c.deep}" stroke-width="1.2" opacity="0.96"/>

  <!-- Recessed stamp well (inner bevel shadow) -->
  <path d="${innerDishPath}" fill="url(#${prefix}-bevel)"/>
  <circle cx="100" cy="100" r="44.5" fill="url(#${prefix}-dish)"/>
  <!-- Inner stamped ring & recessed shadow crescent -->
  <circle cx="100" cy="100" r="44.5" fill="none" stroke="url(#${prefix}-bevel)" stroke-width="3.4"/>
  <circle cx="100" cy="100" r="39.5" fill="none" stroke="${c.hi}" stroke-width="0.9" opacity="0.32"/>
  <path d="M 65 82 A 39 39 0 0 1 118 65" fill="none" stroke="${c.deep}" stroke-width="2.4" stroke-linecap="round" opacity="0.46"/>
  <path d="M 80 135 A 39 39 0 0 0 136 92" fill="none" stroke="${c.spec}" stroke-width="1.5" stroke-linecap="round" opacity="0.32"/>
${crestMarkup}
</svg>`;
}

export function items() {
  const list = [];

  const WAX_COLORS = [
    {
      slug: 'vermelho',
      name: 'vermelho',
      base: '#9b1818',
      light: '#c92d27',
      hi: '#e65b4c',
      dark: '#630c0c',
      deep: '#380405',
      spec: '#ffd9cf',
      shadowColor: '#260303',
    },
    {
      slug: 'verde',
      name: 'verde',
      base: '#1b5930',
      light: '#2f824b',
      hi: '#57ad72',
      dark: '#0e361b',
      deep: '#061c0d',
      spec: '#d8f5df',
      shadowColor: '#041409',
    },
    {
      slug: 'preto',
      name: 'preto',
      base: '#232428',
      light: '#3e4047',
      hi: '#646770',
      dark: '#131417',
      deep: '#070709',
      spec: '#d4d7e0',
      shadowColor: '#000000',
    },
    {
      slug: 'dourado',
      name: 'dourado',
      base: '#b68d30',
      light: '#dbb54e',
      hi: '#f4d984',
      dark: '#755614',
      deep: '#453007',
      spec: '#fff7d4',
      shadowColor: '#241804',
    },
  ];

  let seedCounter = 4100;

  for (const c of WAX_COLORS) {
    // 1. Liso (Blank wax seal)
    seedCounter++;
    const seed1 = seedCounter;
    const puddle1 = makeWaxPuddlePath(100, 100, 74, seed1);
    const ridge1 = makeImperfectRingPath(100, 100, 56, seed1, 1.9);
    const dish1 = makeImperfectRingPath(100, 100, 48.5, seed1 + 11, 1.1);
    const svgLiso = buildWaxSvg(c, `wax-${c.slug}-l`, puddle1, ridge1, dish1, false);

    list.push({
      id: `casa-lacre-${c.slug}-liso`,
      name: `Lacre de cera · ${c.name} (liso)`,
      category: 'Lacres',
      tags: ['lacre', 'cera', c.name, 'liso', 'carta', 'envelope'],
      width: 200,
      height: 200,
      svg: svgLiso,
    });

    // 2. Com brasão (Wax seal with heraldic crest)
    seedCounter++;
    const seed2 = seedCounter;
    const puddle2 = makeWaxPuddlePath(100, 100, 74, seed2);
    const ridge2 = makeImperfectRingPath(100, 100, 56, seed2, 1.9);
    const dish2 = makeImperfectRingPath(100, 100, 48.5, seed2 + 11, 1.1);
    const svgBrasao = buildWaxSvg(c, `wax-${c.slug}-b`, puddle2, ridge2, dish2, true);

    list.push({
      id: `casa-lacre-${c.slug}-brasao`,
      name: `Lacre de cera · ${c.name} (com brasão)`,
      category: 'Lacres',
      tags: ['lacre', 'cera', c.name, 'brasão', 'flor-de-lis', 'carta', 'oficial'],
      width: 200,
      height: 200,
      svg: svgBrasao,
    });
  }

  return list;
}

