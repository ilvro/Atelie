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
    status: p.alturaStatus > 0 ? Math.max(p.alturaStatus, tela.seguro?.topo ?? 0) * u : 0,
    /** Recuo extra da barra de status nos cantos arredondados do aparelho. */
    lados: (tela.seguro?.lados ?? 0) * u,
    /** Largura de um texto; `fonte` (lógica, de `peles.js`) só vale para quem mede de verdade (o canvas). */
    larg: sabePeso ? (s, px, peso = 400, fonte) => medir(s, px, peso, fonte) : (s, px, peso = 400) => medir(s, px) * fator(peso),
  };
}

export const rect = (x, y, w, h, preenche, raio = 0, extra = {}) => ({ tipo: 'rect', x, y, w, h, raio, preenche, ...extra });
export const icone = (nome, x, y, tam, cor) => ({ tipo: 'icone', nome, x, y, w: tam, h: tam, cor });
export const circulo = (x, y, d, preenche) => rect(x, y, d, d, preenche, d / 2);

/**
 * Texto diagramado numa largura. Devolve `{ w, h, linhas, cortadas, fazer(x, y) }`, onde `w` é a largura real
 * da linha mais larga e `h` a altura (a do texto, sem folga). `maxLinhas` corta com reticências.
 */
export function bloco(ctx, str, { w, tamanho, peso = 400, cor, align = 'left', italico = false, lh, maxLinhas = Infinity, fonte }) {
  const alturaLinha = lh ?? ctx.p.alturaLinha;
  const familia = fonte ?? ctx.p.fonte;
  const vazio = { w: 0, h: 0, linhas: 0, cortadas: 0, ultima: 0, fazer: () => null };
  if (!str || w <= 0) return vazio;
  const larg = (s, px) => ctx.larg(s, px, peso, familia);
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
      tipo: 'texto', x, y, w: real, h, tamanho, peso, italico, cor, fonte: familia, align,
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
  out.push(b.fazer(caixa.x + 32 * u + (ctx.lados ?? 0), caixa.y + (h - b.h) / 2));
  const ic = 26 * u;
  let x = caixa.x + caixa.w - 28 * u - (ctx.lados ?? 0);
  for (const nome of ['bateria', 'wifi', 'sinal']) {
    x -= ic;
    out.push(icone(nome, x, caixa.y + (h - ic) / 2, ic, cor));
    x -= 6 * u;
  }
  return out;
}

/** Número curto como as redes mostram: 980, 12,4 mil, 1,2 mi. */
export function abreviaNumero(n) {
  const v = Number(n) || 0;
  const corta = (x, suf) => `${(Math.floor(x * 10) / 10).toFixed(x < 100 ? 1 : 0).replace('.', ',').replace(/,0$/, '')} ${suf}`;
  if (v >= 1e9) return corta(v / 1e9, 'bi');
  if (v >= 1e6) return corta(v / 1e6, 'mi');
  if (v >= 1e4) return corta(v / 1e3, 'mil');
  return formataNumero(v);
}

export const semAcento = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Leitura de cima para baixo dentro de `[y, fim]`: o que não cabe entra em `cortadas` e, a partir daí,
 * nada mais é posto (a página termina ali, como num print).
 *   `texto(str, opcoes, depois)`  um bloco de texto em `x`/`w`, cortado em linhas com reticências;
 *   `peca(h, fazer, depois)`      algo de altura fixa: `fazer(y)` devolve as primitivas; não cabe, conta 1;
 *   `pular(h)`                    espaço vazio (não conta como corte).
 */
export function fluxo(ctx, { x, w, y, fim }) {
  const f = { x, w, y, fim, prims: [], cortadas: 0, cheio: false };
  f.texto = (str, opcoes, depois = 0, { x: xx = f.x, w: ww = f.w } = {}) => {
    if (!str) return null;
    const lh = opcoes.lh ?? ctx.p.alturaLinha;
    const n = f.cheio ? 0 : linhasQueCabem(f.fim - f.y, opcoes.tamanho, lh);
    const b = bloco(ctx, str, { ...opcoes, w: ww, maxLinhas: n });
    f.cortadas += b.cortadas;
    if (b.cortadas) f.cheio = true;
    if (!b.linhas) return null;
    const t = b.fazer(xx, f.y);
    f.prims.push(t);
    f.y += b.h + depois;
    return t;
  };
  f.peca = (h, fazer, depois = 0) => {
    if (f.cheio || f.y + h > f.fim + 1e-6) {
      f.cheio = true;
      f.cortadas += 1;
      return false;
    }
    f.prims.push(...fazer(f.y));
    f.y += h + depois;
    return true;
  };
  f.pular = h => { f.y = Math.min(f.y + h, f.fim); };
  f.cabe = h => !f.cheio && f.y + h <= f.fim + 1e-6;
  return f;
}

/**
 * Parte um texto já diagramado em pedaços, com as ocorrências de `termo` (sem acento nem caixa) em outro peso,
 * como o buscador destaca. A largura de cada pedaço é medida no seu peso.
 */
export function comTermo(ctx, t, termo, { peso = 700, cor } = {}) {
  if (!t) return [];
  const palavras = semAcento(termo ?? '').split(/\s+/).filter(p => p.length > 2);
  if (!palavras.length) return [t];
  const out = [];
  for (const l of t.linhas) {
    const chars = [...l.texto];
    const base = chars.map(ch => semAcento(ch)[0] ?? ch).join('');
    const marca = new Array(chars.length).fill(false);
    for (const p of palavras) {
      let i = base.indexOf(p);
      while (i >= 0) {
        for (let k = i; k < i + p.length; k++) marca[k] = true;
        i = base.indexOf(p, i + p.length);
      }
    }
    let x = t.x + l.x;
    let i = 0;
    while (i < chars.length) {
      const m = marca[i];
      let j = i;
      while (j < chars.length && marca[j] === m) j++;
      const pedaco = chars.slice(i, j).join('');
      const pp = m ? peso : t.peso;
      const w = ctx.larg(pedaco, t.tamanho, pp, t.fonte);
      out.push({ ...t, x, w, peso: pp, cor: m && cor ? cor : t.cor, linhas: [{ texto: pedaco, x: 0, y: l.y }] });
      x += w;
      i = j;
    }
  }
  return out;
}
