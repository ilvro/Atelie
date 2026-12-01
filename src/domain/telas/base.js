/**
 * Peças comuns da diagramação das telas: o contexto (pele, escala, medida), as primitivas e o texto em bloco.
 * `diagramar.js` (conversa, post) e `email.js` (leitura, caixa, impresso) montam as telas com elas.
 */
import { layoutText } from '../handout-text-layout.js';
import { peleDe } from './peles.js';

export const medirPadrao = (s, px) => String(s).length * px * 0.5;
export const formataNumero = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** Semente de 32 bits a partir de um texto (forma de onda, mapa): os mesmos dados dão sempre o mesmo desenho. */
export function sementeDe(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h || 1;
}

/** Sorteio determinístico em [0, 1) a partir de uma semente. */
export function sorteio(semente) {
  let s = semente >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export const inicial = nome => (String(nome ?? '?').trim()[0] ?? '?').toUpperCase();

// ── Contexto e blocos de texto ───────────────────────────────────────────────

export function criarContexto(tela, caixa, medir) {
  const p = peleDe(tela.pele, tela.tema);
  const u = tela.escala;
  const fator = peso => (peso >= 600 ? 1.06 : 1);
  const sabePeso = medir.length >= 3;
  return {
    p, u, c: p.cores, caixa, tela,
    /** Altura da barra de status do aparelho (hora, sinal, bateria) no alto da tela. */
    status: (p.alturaStatus ?? 0) * u,
    larg: sabePeso ? (s, px, peso = 400) => medir(s, px, peso) : (s, px, peso = 400) => medir(s, px) * fator(peso),
  };
}

export const rect = (x, y, w, h, preenche, raio = 0, extra = {}) => ({ tipo: 'rect', x, y, w, h, raio, preenche, ...extra });
export const icone = (nome, x, y, tam, cor) => ({ tipo: 'icone', nome, x, y, w: tam, h: tam, cor });
export const circulo = (x, y, d, preenche) => rect(x, y, d, d, preenche, d / 2);

/**
 * Texto diagramado numa largura. Devolve `{ w, h, linhas, cortadas, fazer(x, y) }`, onde `w` é a largura real
 * da linha mais larga e `h` a altura (a do texto, sem folga). `maxLinhas` corta com reticências.
 */
export function bloco(ctx, str, { w, tamanho, peso = 400, cor, align = 'left', italico = false, lh, maxLinhas = Infinity }) {
  const alturaLinha = lh ?? ctx.p.alturaLinha;
  const vazio = { w: 0, h: 0, linhas: 0, cortadas: 0, ultima: 0, fazer: () => null };
  if (!str || w <= 0) return vazio;
  const larg = (s, px) => ctx.larg(s, px, peso);
  const r = layoutText(String(str), { measure: larg, width: w, height: 1e9, size: tamanho, lineHeight: alturaLinha, align, box: 'area' });
  let linhas = r.lines;
  let cortadas = 0;
  if (linhas.length > maxLinhas) {
    cortadas = linhas.length - maxLinhas;
    linhas = linhas.slice(0, Math.max(0, maxLinhas));
    if (linhas.length) {
      const ult = linhas[linhas.length - 1];
      let t = ult.text;
      while (t.length > 1 && larg(`${t}…`, tamanho) > w) t = t.slice(0, -1);
      const lw = larg(`${t.trimEnd()}…`, tamanho);
      linhas[linhas.length - 1] = { ...ult, text: `${t.trimEnd()}…`, width: lw, x: align === 'center' ? (w - lw) / 2 : align === 'right' ? w - lw : 0 };
    }
  }
  if (!linhas.length) return { ...vazio, cortadas };
  const real = Math.min(w, Math.max(...linhas.map(l => l.width)));
  // a caixa do texto tem a largura real; o alinhamento vale dentro dela (quem quiser centrar a caixa o faz por fora)
  const xDe = lw => (align === 'center' ? (real - lw) / 2 : align === 'right' ? real - lw : 0);
  const h = linhas.length * tamanho * alturaLinha;
  return {
    w: real,
    h,
    linhas: linhas.length,
    cortadas,
    ultima: linhas[linhas.length - 1].width,
    fazer: (x, y) => ({
      tipo: 'texto', x, y, w: real, h, tamanho, peso, italico, cor, fonte: ctx.p.fonte, align,
      linhas: linhas.map(l => ({ texto: l.text, x: align === 'left' ? l.x : xDe(l.width), y: l.y })),
    }),
  };
}

/** Texto numa linha, centrado em `[x, x + largura]`. */
export const centrado = (b, x, largura, y) => b.fazer(x + (largura - b.w) / 2, y);

/** Linhas que cabem em `altura` (pelo menos uma, se couber alguma). */
export const linhasQueCabem = (altura, tamanho, lh) => Math.max(0, Math.floor(altura / (tamanho * lh)));

/** A hora do print: a primeira `HH:MM` que aparecer nos textos dados, ou uma hora qualquer da tarde. */
export function horaDoPrint(...fontes) {
  for (const f of fontes) {
    const m = /\b([01]?\d|2[0-3]):[0-5]\d\b/.exec(String(f ?? ''));
    if (m) return m[0];
  }
  return '14:32';
}

/** Barra de status do aparelho: hora à esquerda; sinal, wi-fi e bateria à direita. */
export function barraStatus(ctx, caixa, hora, fundo, cor) {
  const { u } = ctx;
  const h = ctx.status;
  if (!(h > 0)) return [];
  const tam = 22 * u;
  const out = [rect(caixa.x, caixa.y, caixa.w, h, fundo)];
  const b = bloco(ctx, hora, { w: 120 * u, tamanho: tam, peso: 600, cor, maxLinhas: 1, lh: 1.2 });
  out.push(b.fazer(caixa.x + 32 * u, caixa.y + (h - b.h) / 2));
  const ic = 26 * u;
  let x = caixa.x + caixa.w - 28 * u;
  for (const nome of ['bateria', 'wifi', 'sinal']) {
    x -= ic;
    out.push(icone(nome, x, caixa.y + (h - ic) / 2, ic, cor));
    x -= 6 * u;
  }
  return out;
}
