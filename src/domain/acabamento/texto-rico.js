/**
 * Texto rico inline para composição de handouts: converte marcações leves no texto
 * (`==marca-texto==`, `((círculo))`, `__sublinhado__`, `~~riscado~~`, `[[[caixa]]]`,
 * `██tarja██` / `##tarja##`, com cor opcional `[cor]`) em `{ textoLimpo, marks }`
 * compatível com `layer.text.marks` de `text-marks.js`. Puro e determinístico.
 */
import { makeMark, MAX_MARKS } from '../text-marks.js';
import { mulberry32 } from '../noise.js';

const HEX_RE = /^#[0-9a-f]{6}$/i;

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Cores suaves para marca-texto (`highlight`). */
export const CORES_MARCA_TEXTO = Object.freeze({
  amarelo: '#f5e050',
  verde: '#9ad46a',
  rosa: '#f39ac4',
  azul: '#8cc8f0',
  vermelho: '#f08a8a',
  laranja: '#f5a742',
  lilas: '#c9a8ef',
});

/** Cores de tinta para traços (círculo, sublinhado, risco, caixa, tarja). */
export const CORES_TRACO = Object.freeze({
  amarelo: '#c9a227',
  verde: '#2b580c',
  rosa: '#b8326a',
  azul: '#1f3a8a',
  vermelho: '#b1222b',
  laranja: '#c45b18',
  lilas: '#6b3fa0',
  roxo: '#4b2a6b',
  preto: '#141414',
  grafite: '#4a4a4f',
  sepia: '#5b3a1e',
});

const PADRAO_COR = Object.freeze({
  highlight: '#f5e050',
  circle: '#b1222b',
  underline: '#b3262e',
  strike: '#1d1d1f',
  box: '#1f3a8a',
  redact: '#141414',
});

/** Delimitadores suportados (testados do mais longo para o mais curto). */
const DELIMITADORES = Object.freeze([
  { id: 'box', open: '[[[', close: ']]]', kind: 'box', simetrico: false },
  { id: 'highlight', open: '==', close: '==', kind: 'highlight', simetrico: true },
  { id: 'circle', open: '((', close: '))', kind: 'circle', simetrico: false },
  { id: 'underline', open: '__', close: '__', kind: 'underline', simetrico: true },
  { id: 'strike', open: '~~', close: '~~', kind: 'strike', simetrico: true },
  { id: 'redact-block', open: '██', close: '██', kind: 'redact', simetrico: true },
  { id: 'redact-hash', open: '##', close: '##', kind: 'redact', simetrico: true },
]);

function resolverCor(espec, kind) {
  if (!espec) return null;
  const limpo = espec.trim();
  if (HEX_RE.test(limpo)) return { color: limpo.toLowerCase(), uvReveals: false };
  const chave = norm(limpo).replace(/\s+/g, '-');
  if (kind === 'redact' && (chave === 'uv' || chave === 'uv-revela')) {
    return { color: PADRAO_COR.redact, uvReveals: true };
  }
  const mapa = kind === 'highlight' ? CORES_MARCA_TEXTO : CORES_TRACO;
  if (mapa[chave]) return { color: mapa[chave], uvReveals: false };
  return null;
}

/** Acha o delimitador de abertura na posição `pos` dentro de `[pos, end)`, ignorando os já abertos na pilha. */
function acharAbertura(str, pos, end, abertos) {
  for (const d of DELIMITADORES) {
    if (abertos.has(d.id)) continue;
    if (pos + d.open.length <= end && str.startsWith(d.open, pos)) return d;
  }
  return null;
}

/**
 * Encontra a posição do fechamento de `delim` a partir de `from` (após `delim.open`) até `end`.
 * - Delimitadores assimétricos (`((...))`, `[[[...]]]`) respeitam profundidade.
 * - Delimitadores simétricos (`==`, `__`, `~~`, `██`, `##`) fecham no próximo par, pulando
 *   sequências puras do mesmo caractere (como `________` de linhas em branco de formulário).
 */
function acharFechamento(str, from, end, delim) {
  if (!delim.simetrico) {
    let depth = 1;
    let i = from;
    while (i < end) {
      if (i + delim.open.length <= end && str.startsWith(delim.open, i)) {
        depth++;
        i += delim.open.length;
        continue;
      }
      if (i + delim.close.length <= end && str.startsWith(delim.close, i)) {
        depth--;
        if (depth === 0) return i;
        i += delim.close.length;
        continue;
      }
      i++;
    }
    return -1;
  }

  // Para simétricos: ignora sequências de 3+ caracteres repetidos (ex.: `________` em formulários)
  // tanto na abertura quanto no fechamento.
  const ch = delim.open[0];
  if (from < end && str[from] === ch) return -1;

  let busca = from;
  while (busca < end) {
    const idx = str.indexOf(delim.close, busca);
    if (idx < 0 || idx + delim.close.length > end) return -1;
    const antesIgual = idx > from && str[idx - 1] === ch;
    const depoisIgual = idx + delim.close.length < end && str[idx + delim.close.length] === ch;
    if (antesIgual || depoisIgual) {
      let fimSeq = idx + delim.close.length;
      while (fimSeq < end && str[fimSeq] === ch) fimSeq++;
      busca = fimSeq;
      continue;
    }
    const interno = str.slice(from, idx);
    if (!interno || [...interno].every(c => c === ch)) return -1;
    return idx;
  }
  return -1;
}

/**
 * Converte texto com marcações inline em `{ textoLimpo, marks }`.
 * Marcadores sem par ou sem texto interno são preservados literalmente.
 */
export function parseTextoRico(texto, { semente = 1 } = {}) {
  const src = String(texto ?? '');
  if (!src) return { textoLimpo: '', marks: [] };

  const rand = mulberry32(semente);
  const saida = [];
  let len = 0;
  const marks = [];

  const escrever = s => {
    if (!s) return;
    saida.push(s);
    len += s.length;
  };

  function percorrer(inicio, fim, abertos) {
    let i = inicio;
    while (i < fim) {
      const delim = acharAbertura(src, i, fim, abertos);
      if (!delim) {
        escrever(src[i]);
        i++;
        continue;
      }

      const corpoInicio = i + delim.open.length;
      const corpoFim = acharFechamento(src, corpoInicio, fim, delim);
      if (corpoFim < 0) {
        // Sem fechamento correspondente: mantém literal.
        escrever(src[i]);
        i++;
        continue;
      }

      // Cor opcional `[cor]` logo após a abertura.
      let innerStart = corpoInicio;
      let color = PADRAO_COR[delim.kind];
      let uvReveals = false;
      const sub = src.slice(corpoInicio, corpoFim);
      const mCor = /^\[([a-zA-ZÀ-ÿ-]+|#[0-9a-fA-F]{6})\]/.exec(sub);
      if (mCor) {
        const resolvida = resolverCor(mCor[1], delim.kind);
        if (resolvida) {
          color = resolvida.color;
          uvReveals = resolvida.uvReveals;
          innerStart = corpoInicio + mCor[0].length;
        }
      }

      // Se não sobrou nada dentro após o `[cor]`, preserva o trecho original literalmente.
      if (innerStart >= corpoFim) {
        escrever(src.slice(i, corpoFim + delim.close.length));
        i = corpoFim + delim.close.length;
        continue;
      }

      const markStart = len;
      const slotIndex = marks.length;
      marks.push(null);

      const proximosAbertos = new Set(abertos);
      proximosAbertos.add(delim.id);
      percorrer(innerStart, corpoFim, proximosAbertos);

      const markEnd = len;
      if (markEnd > markStart) {
        const seed = 1 + Math.floor(rand() * 99998);
        marks[slotIndex] = makeMark({
          start: markStart,
          end: markEnd,
          kind: delim.kind,
          color,
          seed,
          ...(uvReveals ? { uvReveals: true } : {}),
        });
      }

      i = corpoFim + delim.close.length;
    }
  }

  percorrer(0, src.length, new Set());

  const textoLimpo = saida.join('');
  const marksValidas = marks.filter(Boolean).slice(0, MAX_MARKS);
  return { textoLimpo, marks: marksValidas };
}
