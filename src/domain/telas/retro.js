/**
 * Telas retrô (T8): o SMS do celular de teclas, o pager, o canal de IRC, o terminal de fósforo, a janela de
 * sistema dos anos 90 (erro, aviso e explorador de arquivos) e o quadro de uma câmera de segurança.
 *
 * O visor de cristal líquido (SMS e pager) desenha os ícones em pontos, com a fonte de pixels da casa e uma
 * grade fina por cima; o terminal brilha na cor do fósforo, com linhas de varredura e vinheta; a câmera lava a
 * foto (cinza, contraste, baixa resolução, ruído) e queima a data e a hora por cima.
 *
 * Conversas (SMS, IRC, terminal) mostram o FIM, como um print rolado; o pager mostra a última mensagem.
 * `cortadas` conta mensagens, linhas e arquivos que ficaram de fora.
 */
import { rect, icone, circulo, bloco, centrado, horaDoPrint, sementeDe, sorteio } from './base.js';
import { FONTE_MONO, FONTE_UI } from './peles.js';

// ── Pontos do visor ──────────────────────────────────────────────────────────

/** Um desenho em pontos (`#` aceso) vira retângulos, juntando os pontos vizinhos de cada linha. */
export function pontos(mapa, x, y, dot, cor) {
  const out = [];
  mapa.forEach((linhaMapa, j) => {
    let i = 0;
    while (i < linhaMapa.length) {
      if (linhaMapa[i] !== '#') { i++; continue; }
      let k = i;
      while (k < linhaMapa.length && linhaMapa[k] === '#') k++;
      out.push(rect(x + i * dot, y + j * dot, (k - i) * dot, dot, cor));
      i = k;
    }
  });
  return out;
}

const ANTENA = ['#.#.#', '.###.', '..#..', '..#..', '..#..', '..#..', '..#..'];
const ENVELOPE = ['#########', '##.....##', '#.#...#.#', '#..#.#..#', '#...#...#', '#.......#', '#########'];

/** Sinal: a antena e quatro barras que sobem. Devolve a largura em pontos. */
function sinalLcd(x, y, dot, cor, barras = 4) {
  const out = pontos(ANTENA, x, y, dot, cor);
  for (let i = 0; i < barras; i++) {
    const h = 2 + i * 1.5;
    out.push(rect(x + (6 + i * 3) * dot, y + (7 - h) * dot, 2 * dot, h * dot, cor));
  }
  return { w: 17 * dot, prims: out };
}

/** Bateria deitada: contorno, o polo e três gomos (`carga` de 0 a 3). */
function bateriaLcd(xDireita, y, dot, cor, carga = 3) {
  const w = 13 * dot;
  const x = xDireita - w;
  const out = [
    rect(x, y, 12 * dot, dot, cor), rect(x, y + 6 * dot, 12 * dot, dot, cor),
    rect(x, y, dot, 7 * dot, cor), rect(x + 11 * dot, y, dot, 7 * dot, cor),
    rect(x + 12 * dot, y + 2 * dot, dot, 3 * dot, cor),
  ];
  for (let i = 0; i < carga; i++) out.push(rect(x + (2 + i * 3) * dot, y + 2 * dot, 2 * dot, 3 * dot, cor));
  return { w, prims: out };
}

/** Linha pontilhada de separação. */
function pontilhado(x, y, w, dot, cor) {
  const out = [];
  for (let xx = x; xx + dot <= x + w; xx += 2 * dot) out.push(rect(xx, y, dot, dot, cor));
  return out;
}

/** O fundo do visor: a luz mais forte no meio. A grade de pontos vai por cima, no fim (`gradeLcd`). */
function fundoLcd(ctx, caixa) {
  const { c } = ctx;
  return rect(caixa.x, caixa.y, caixa.w, caixa.h, c.lcd, 0, { gradiente: { tipo: 'radial', cores: [c.lcdCentro, c.lcd] } });
}

const gradeLcd = (ctx, caixa, dot) => rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { padrao: 'lcd', corPadrao: ctx.c.lcdGrade, passo: dot });

// ── SMS do celular de teclas ─────────────────────────────────────────────────

export function diagramarSmsRetro(ctx, dados, caixa) {
  const { u, c } = ctx;
  const tinta = c.lcdTinta;
  const dot = 6 * u;
  const m = 3 * dot;
  const prims = [fundoLcd(ctx, caixa)];
  const X = caixa.x + m;
  const W = caixa.w - 2 * m - 4 * dot; // a barra de rolagem fica à direita
  let y = caixa.y + 2 * dot;

  // topo: sinal, operadora e bateria
  const s = sinalLcd(X, y, dot, tinta);
  prims.push(...s.prims);
  const bat = bateriaLcd(caixa.x + caixa.w - m, y, dot, tinta, 2);
  prims.push(...bat.prims);
  if (dados.operadora) {
    const op = bloco(ctx, dados.operadora.toUpperCase(), { w: W - s.w - bat.w - 4 * dot, tamanho: 44 * u, cor: tinta, maxLinhas: 1, lh: 1 });
    prims.push(centrado(op, caixa.x, caixa.w, y - 2 * u));
  }
  y += 9 * dot;
  // o nome do contato em faixa invertida
  const tam = ctx.p.tamanho * u;
  const nomeH = tam * 1.02;
  prims.push(rect(caixa.x + m - dot, y, caixa.w - 2 * m + 2 * dot, nomeH, tinta));
  prims.push(centrado(bloco(ctx, dados.contato, { w: caixa.w - 2 * m, tamanho: tam, cor: c.lcd, maxLinhas: 1, lh: 1 }), caixa.x, caixa.w, y));
  y += nomeH + dot;

  // pé: as teclas de função
  const peH = tam * 1.05;
  const yPe = caixa.y + caixa.h - peH - dot;
  const op = bloco(ctx, 'Opções', { w: W / 2, tamanho: tam, cor: tinta, maxLinhas: 1, lh: 1 });
  const vt = bloco(ctx, 'Voltar', { w: W / 2, tamanho: tam, cor: tinta, maxLinhas: 1, lh: 1 });
  prims.push(op.fazer(X, yPe), vt.fazer(caixa.x + caixa.w - m - vt.w, yPe));

  // mensagens: as últimas que cabem, de baixo para cima
  const area = { y0: y + dot, y1: yPe - dot };
  const blocos = dados.mensagens.map(msg => {
    const quem = msg.de === 'eu' ? 'Eu' : msg.de;
    const cab = bloco(ctx, quem, { w: W * 0.62, tamanho: tam * 0.8, cor: tinta, maxLinhas: 1, lh: 1 });
    const hr = msg.hora ? bloco(ctx, msg.hora, { w: W * 0.36, tamanho: tam * 0.8, cor: tinta, maxLinhas: 1, lh: 1 }) : null;
    const corpo = bloco(ctx, msg.texto, { w: W, tamanho: tam, cor: tinta, lh: 1 });
    const h = cab.h + corpo.h + 3 * dot;
    return { cab, hr, corpo, h, msg };
  });
  let yy = area.y1;
  let cortadas = 0;
  const postos = [];
  for (let i = blocos.length - 1; i >= 0; i--) {
    const b = blocos[i];
    if (yy - b.h < area.y0 - 1e-6) {
      if (!postos.length) {
        // nem a última cabe: mostra o começo dela, cortado
        const n = Math.max(0, Math.floor((area.y1 - area.y0 - b.cab.h - 2 * dot) / tam));
        const corpo = bloco(ctx, b.msg.texto, { w: W, tamanho: tam, cor: tinta, lh: 1, maxLinhas: n });
        postos.push({ ...b, corpo, y: area.y0 });
        cortadas += corpo.cortadas ? 1 : 0;
        cortadas += i;
      } else cortadas += i + 1;
      break;
    }
    yy -= b.h;
    postos.push({ ...b, y: yy });
  }
  for (const b of postos) {
    prims.push(b.cab.fazer(X, b.y));
    if (b.hr) prims.push(b.hr.fazer(X + W - b.hr.w, b.y));
    if (b.corpo.linhas) prims.push(b.corpo.fazer(X, b.y + b.cab.h + dot));
    prims.push(...pontilhado(X, b.y + b.cab.h + dot + b.corpo.h + dot, W, dot, tinta));
  }
  // barra de rolagem: trilho pontilhado e o cursor no fim
  const sx = caixa.x + caixa.w - m - dot;
  const trilho = area.y1 - area.y0;
  for (let t = area.y0; t + dot <= area.y1; t += 2 * dot) prims.push(rect(sx, t, dot, dot, tinta));
  const fr = blocos.length ? Math.max(0.15, postos.length / blocos.length) : 1;
  prims.push(rect(sx - dot, area.y1 - trilho * fr, 3 * dot, trilho * fr, tinta));
  prims.push(gradeLcd(ctx, caixa, dot));
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── Pager ────────────────────────────────────────────────────────────────────

export function diagramarPager(ctx, dados, caixa) {
  const { u, c } = ctx;
  const tinta = c.lcdTinta;
  const dot = 6 * u;
  const m = 3 * dot;
  const prims = [fundoLcd(ctx, caixa)];
  const msgs = dados.mensagens;
  const ultima = msgs[msgs.length - 1];
  const tamCab = 44 * u;
  let y = caixa.y + 2 * dot;
  // cabeçalho: hora, envelope com a posição e a bateria
  const hr = bloco(ctx, ultima?.hora ?? horaDoPrint(), { w: caixa.w / 3, tamanho: tamCab, cor: tinta, maxLinhas: 1, lh: 1 });
  prims.push(hr.fazer(caixa.x + m, y - 2 * u));
  if (msgs.length) {
    const pos = bloco(ctx, `${msgs.length}/${msgs.length}`, { w: caixa.w / 3, tamanho: tamCab, cor: tinta, maxLinhas: 1, lh: 1 });
    const ew = 9 * dot;
    const total = ew + 2 * dot + pos.w;
    const ex = caixa.x + (caixa.w - total) / 2;
    prims.push(...pontos(ENVELOPE, ex, y, dot, tinta), pos.fazer(ex + ew + 2 * dot, y - 2 * u));
  }
  prims.push(...bateriaLcd(caixa.x + caixa.w - m, y, dot, tinta, 1).prims);
  y += 8 * dot + dot;
  prims.push(...pontilhado(caixa.x + m, y, caixa.w - 2 * m, dot, tinta));
  y += 3 * dot;

  let cortadas = Math.max(0, msgs.length - 1);
  if (ultima) {
    const texto = [ultima.de ? `DE: ${ultima.de}` : '', ultima.texto].filter(Boolean).join('\n').toUpperCase();
    // o visor do pager é pequeno: a fonte desce até a mensagem inteira caber (com um piso legível)
    const livre = caixa.y + caixa.h - 2 * dot - y;
    let tam = ctx.p.tamanho * u;
    while (tam > 36 * u && bloco(ctx, texto, { w: caixa.w - 2 * m, tamanho: tam, lh: 1 }).h > livre) tam -= 4 * u;
    const n = Math.max(1, Math.floor(livre / tam + 1e-6));
    const b = bloco(ctx, texto, { w: caixa.w - 2 * m, tamanho: tam, cor: tinta, lh: 1, maxLinhas: n });
    if (b.linhas) prims.push(b.fazer(caixa.x + m, y));
    cortadas += b.cortadas;
  } else {
    prims.push(centrado(bloco(ctx, 'SEM MENSAGENS', { w: caixa.w, tamanho: ctx.p.tamanho * u, cor: tinta, maxLinhas: 1, lh: 1 }), caixa.x, caixa.w, y));
  }
  prims.push(gradeLcd(ctx, caixa, dot));
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── IRC ──────────────────────────────────────────────────────────────────────

const CORES_NICK = {
  claro: ['#b3261e', '#1f6f2b', '#1d4fa0', '#8a4b08', '#7a1f86', '#0b6f6f', '#a0185a', '#4b5d16'],
  escuro: ['#ff8a80', '#8fe388', '#8ab4ff', '#ffcc66', '#e5a1f0', '#6fe0e0', '#ff8fbf', '#c8e06b'],
};

function corDoNick(nick, tema) {
  let h = 0;
  for (const ch of String(nick).replace(/^[@+%~&]/, '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pal = CORES_NICK[tema] ?? CORES_NICK.claro;
  return pal[h % pal.length];
}

const ORDEM_NICK = n => ({ '~': 0, '&': 1, '@': 2, '%': 3, '+': 4 })[n[0]] ?? 5;

export function diagramarIrc(ctx0, dados, caixa) {
  const ctx = { ...ctx0, p: { ...ctx0.p, fonte: FONTE_MONO } };
  const { u, c, tela } = ctx;
  const tam = 23 * u;
  const lh = 1.32;
  const alt = tam * lh;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.ircFundo)];
  let y = caixa.y;
  // abas da janela: o servidor e o canal (ativo)
  const abasH = 54 * u;
  prims.push(rect(caixa.x, y, caixa.w, abasH, c.ircTopo), rect(caixa.x, y + abasH - Math.max(1, u), caixa.w, Math.max(1, u), c.ircLinha));
  let ax = caixa.x + 10 * u;
  for (const [rot, ativa] of [[dados.servidor || 'Status', false], [dados.canal, true]]) {
    const b = bloco(ctx, rot, { w: 360 * u, tamanho: 21 * u, cor: ativa ? c.ircTextoSelecao : c.ircTexto, maxLinhas: 1, lh: 1.2 });
    const w = b.w + 36 * u;
    if (ativa) prims.push(rect(ax, y + 8 * u, w, abasH - 16 * u, c.ircSelecao, 3 * u));
    prims.push(b.fazer(ax + 18 * u, y + (abasH - b.h) / 2));
    ax += w + 8 * u;
  }
  y += abasH;
  // tópico
  const topH = 48 * u;
  const top = bloco(ctx, `Tópico: ${dados.topico || '(sem tópico)'}`, { w: caixa.w - 32 * u, tamanho: 20 * u, cor: c.ircSuave, maxLinhas: 1, lh: 1.2 });
  prims.push(rect(caixa.x, y, caixa.w, topH, c.ircPainel), top.fazer(caixa.x + 16 * u, y + (topH - top.h) / 2), rect(caixa.x, y + topH - Math.max(1, u), caixa.w, Math.max(1, u), c.ircLinha));
  y += topH;
  // entrada de texto
  const entH = 56 * u;
  const yEnt = caixa.y + caixa.h - entH;
  const prompt = bloco(ctx, `[${dados.canal}]`, { w: caixa.w / 2, tamanho: tam, cor: c.ircSuave, maxLinhas: 1, lh: 1.2 });
  prims.push(rect(caixa.x, yEnt, caixa.w, entH, c.ircPainel), rect(caixa.x, yEnt, caixa.w, Math.max(1, u), c.ircLinha));
  prims.push(prompt.fazer(caixa.x + 16 * u, yEnt + (entH - prompt.h) / 2));
  prims.push(rect(caixa.x + 16 * u + prompt.w + ctx.larg(' ', tam, 400, ctx.p.fonte), yEnt + (entH - tam) / 2, ctx.larg('M', tam, 400, ctx.p.fonte), tam, c.ircTexto));

  // lista de nicks (só em janela larga)
  const largo = caixa.w / u >= 900;
  const listaW = largo ? Math.min(240 * u, caixa.w * 0.2) : 0;
  if (largo) {
    const lx = caixa.x + caixa.w - listaW;
    prims.push(rect(lx, y, listaW, yEnt - y, c.ircPainel), rect(lx, y, Math.max(1, u), yEnt - y, c.ircLinha));
    const nicks = [...dados.nicks].sort((a, b) => ORDEM_NICK(a) - ORDEM_NICK(b) || a.replace(/^[@+%~&]/, '').localeCompare(b.replace(/^[@+%~&]/, '')));
    const cab = bloco(ctx, `${nicks.length} usuários`, { w: listaW - 24 * u, tamanho: 19 * u, cor: c.ircSuave, maxLinhas: 1, lh: 1.2 });
    prims.push(cab.fazer(lx + 14 * u, y + 12 * u));
    let ny = y + 12 * u + cab.h + 10 * u;
    for (const n of nicks) {
      if (ny + alt > yEnt - 8 * u) break;
      const op = /^[~&@%+]/.test(n) ? n[0] : '';
      const pre = op ? bloco(ctx, op, { w: 40 * u, tamanho: 21 * u, peso: 700, cor: c.ircOp, maxLinhas: 1, lh: 1.2 }) : null;
      const nb = bloco(ctx, n.slice(op.length), { w: listaW - 50 * u, tamanho: 21 * u, cor: c.ircTexto, maxLinhas: 1, lh: 1.2 });
      if (pre) prims.push(pre.fazer(lx + 14 * u, ny));
      prims.push(nb.fazer(lx + 14 * u + ctx.larg('@', 21 * u, 400, ctx.p.fonte), ny));
      ny += 21 * u * 1.4;
    }
  }

  // as linhas do canal, com recuo pendurado depois do nick
  const x0 = caixa.x + 16 * u;
  const W = caixa.w - listaW - 32 * u;
  const linhas = [];
  for (const l of dados.linhas) {
    const tipo = l.tipo ?? 'msg';
    const pre = [];
    if (l.hora) pre.push([`${l.hora} `, c.ircSuave, 400]);
    let cor = c.ircTexto;
    if (tipo === 'msg') pre.push([`<${l.nick}> `, corDoNick(l.nick, tela.tema), 400]);
    else if (tipo === 'acao') { pre.push([`* ${l.nick} `, c.ircAcao, 400]); cor = c.ircAcao; }
    else if (tipo === 'entrada') { pre.push([`--> ${l.nick} `, c.ircEntrada, 400]); cor = c.ircEntrada; }
    else if (tipo === 'saida') { pre.push([`<-- ${l.nick} `, c.ircSaida, 400]); cor = c.ircSaida; }
    else { pre.push(['-!- ', c.ircSuave, 400]); cor = c.ircSuave; }
    const prefW = pre.reduce((a, [t, , p]) => a + ctx.larg(t, tam, p, ctx.p.fonte), 0);
    const recuo = Math.min(prefW, W * 0.45);
    const b = bloco(ctx, l.texto, { w: W - recuo, tamanho: tam, cor, lh, italico: tipo === 'acao' });
    if (!b.linhas) continue;
    const t = b.fazer(0, 0);
    t.linhas.forEach((ln, i) => linhas.push({ i, pre, recuo, ln, t }));
  }
  const area0 = y + 10 * u;
  const area1 = yEnt - 10 * u;
  const cabem = Math.max(0, Math.floor((area1 - area0) / alt));
  const visiveis = linhas.slice(Math.max(0, linhas.length - cabem));
  const cortadas = linhas.length - visiveis.length;
  let yy = area1 - visiveis.length * alt;
  for (const v of visiveis) {
    if (v.i === 0) {
      let px = x0;
      for (const [txt, cor, peso] of v.pre) {
        const pb = bloco(ctx, txt.trimEnd(), { w: W, tamanho: tam, peso, cor, maxLinhas: 1, lh });
        if (pb.linhas) prims.push(pb.fazer(px, yy));
        px += ctx.larg(txt, tam, peso, ctx.p.fonte);
      }
    }
    prims.push({ ...v.t, x: x0 + v.recuo, y: yy, h: alt, linhas: [{ texto: v.ln.texto, x: v.ln.x, y: v.t.linhas[0].y }] });
    yy += alt;
  }
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── Terminal ─────────────────────────────────────────────────────────────────

const FOSFORO = {
  verde: { tinta: '#46ff7e', fundo: '#03100a', brilho: 'rgba(70, 255, 126, 0.55)', vidro: '70, 255, 126' },
  ambar: { tinta: '#ffb53a', fundo: '#120a02', brilho: 'rgba(255, 181, 58, 0.55)', vidro: '255, 181, 58' },
  branco: { tinta: '#e4ecff', fundo: '#07080c', brilho: 'rgba(228, 236, 255, 0.45)', vidro: '228, 236, 255' },
};

export function diagramarTerminal(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const f = FOSFORO[dados.fosforo] ?? FOSFORO.verde;
  const tam = p.tamanho * u;
  const lh = p.alturaLinha;
  const alt = tam * lh;
  const m = p.margem * u;
  const prims = [
    rect(caixa.x, caixa.y, caixa.w, caixa.h, f.fundo),
    rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { gradiente: { tipo: 'radial', cores: [`rgba(${f.vidro}, ${c.vidro})`, `rgba(${f.vidro}, 0)`] } }),
  ];
  let y = caixa.y + m * 0.7;
  if (dados.titulo) {
    prims.push(rect(caixa.x, y, caixa.w, alt, f.tinta));
    prims.push(centrado(bloco(ctx, dados.titulo, { w: caixa.w - 2 * m, tamanho: tam, cor: f.fundo, maxLinhas: 1, lh }), caixa.x, caixa.w, y));
    y += alt + tam * 0.5;
  }
  const W = caixa.w - 2 * m;
  // o terminal quebra na coluna, não na palavra, e guarda todos os espaços (as colunas do `dir` se alinham)
  const colW = ctx.larg('M', tam, 400, ctx.p.fonte);
  const colunas = Math.max(8, Math.floor(W / colW));
  const modelo = bloco(ctx, 'M', { w: W, tamanho: tam, cor: f.tinta, lh }).fazer(0, 0);
  const linhas = [];
  for (const txt of dados.linhas) {
    const cru = [...String(txt ?? '').replace(/\t/g, '    ').trimEnd()];
    if (!cru.length) { linhas.push(null); continue; }
    for (let i = 0; i < cru.length; i += colunas) linhas.push(cru.slice(i, i + colunas).join(''));
  }
  const promptTxt = dados.cursor ? `${dados.prompt ?? '$'} ` : null;
  const reservado = promptTxt !== null ? 1 : 0;
  const cabem = Math.max(0, Math.floor((caixa.y + caixa.h - m * 0.7 - y) / alt) - reservado);
  const visiveis = linhas.slice(Math.max(0, linhas.length - cabem));
  const cortadas = linhas.length - visiveis.length;
  for (const v of visiveis) {
    if (v) prims.push({ ...modelo, x: caixa.x + m, y, h: alt, w: Math.min(W, v.length * colW), sombra: f.brilho, linhas: [{ texto: v, x: 0, y: modelo.linhas[0].y }] });
    y += alt;
  }
  if (promptTxt !== null) {
    const pb = bloco(ctx, promptTxt.trimEnd(), { w: W, tamanho: tam, cor: f.tinta, maxLinhas: 1, lh });
    if (pb.linhas) prims.push({ ...pb.fazer(caixa.x + m, y), sombra: f.brilho });
    const cx = caixa.x + m + ctx.larg(promptTxt, tam, 400, ctx.p.fonte);
    const cw = ctx.larg('M', tam, 400, ctx.p.fonte);
    if (cx + cw <= caixa.x + caixa.w) prims.push(rect(cx, y + tam * 0.12, cw, tam * 0.78, f.tinta));
  }
  // linhas de varredura, vinheta e um reflexo leve no vidro
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { padrao: 'linhas', corPadrao: c.linhas, passo: 4 * u }));
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { gradiente: { tipo: 'radial', cores: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.55)'] } }));
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { gradiente: { cores: ['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0)'], angulo: 150 } }));
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── Janela dos anos 90 ───────────────────────────────────────────────────────

/** Borda chanfrada: luz em cima e à esquerda, sombra embaixo e à direita (ou o contrário, afundada). */
function bisel(ctx, x, y, w, h, { afundado = false, face = null, grossa = true } = {}) {
  const { u, c } = ctx;
  const e = Math.max(1, 2 * u);
  const claro = afundado ? c.janSombra : c.janLuz;
  const escuro = afundado ? c.janLuz : c.janEscura;
  const meio = afundado ? c.janEscura : c.janSombra;
  const out = [];
  if (face) out.push(rect(x, y, w, h, face));
  out.push(rect(x, y, w, e, claro), rect(x, y, e, h, claro), rect(x, y + h - e, w, e, escuro), rect(x + w - e, y, e, h, escuro));
  if (grossa) out.push(rect(x + e, y + h - 2 * e, w - 2 * e, e, meio), rect(x + w - 2 * e, y + e, e, h - 2 * e, meio));
  return out;
}

function botaoJanela(ctx, rotulo, x, y, w, h, foco = false) {
  const { u, c } = ctx;
  const out = [];
  if (foco) out.push(rect(x - 2 * u, y - 2 * u, w + 4 * u, h + 4 * u, c.janEscura));
  out.push(...bisel(ctx, x, y, w, h, { face: c.janFace }));
  const b = bloco(ctx, rotulo, { w: w - 16 * u, tamanho: 21 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
  out.push(centrado(b, x, w, y + (h - b.h) / 2));
  if (foco) out.push(rect(x + 8 * u, y + 7 * u, w - 16 * u, h - 14 * u, null, 0, { traco: c.janTexto, larguraTraco: 1, tracejado: [2, 2] }));
  return out;
}

/** Barra de título em degradê, com o texto e os botões da janela. */
function barraTitulo(ctx, x, y, w, titulo, { icone: ic = null, so = false } = {}) {
  const { u, c } = ctx;
  const h = 40 * u;
  const out = [rect(x, y, w, h, c.janTitulo[0], 0, { gradiente: { cores: c.janTitulo, angulo: 90 } })];
  let tx = x + 10 * u;
  if (ic) { out.push(...ic(tx, y + 7 * u, 26 * u)); tx += 34 * u; }
  const b = bloco(ctx, titulo, { w: w - (tx - x) - 140 * u, tamanho: 21 * u, peso: 700, cor: c.janTextoTitulo, maxLinhas: 1, lh: 1.2 });
  out.push(b.fazer(tx, y + (h - b.h) / 2));
  const bw = 32 * u;
  const bh = 28 * u;
  const nomes = so ? ['fechar'] : ['fechar', 'maximizar', 'minimizar'];
  nomes.forEach((nome, i) => {
    const bx = x + w - 8 * u - bw - i * (bw + 4 * u) - (i > 0 ? 6 * u : 0);
    out.push(...bisel(ctx, bx, y + (h - bh) / 2, bw, bh, { face: c.janFace }));
    out.push(icone(nome, bx + (bw - 18 * u) / 2, y + (h - 18 * u) / 2, 18 * u, c.janTexto));
  });
  return { h, prims: out };
}

/** Ícones da época, desenhados com retângulos e caminhos (sem copiar nenhum sistema). */
const ICONES_RETRO = {
  erro: (x, y, s) => [
    circulo(x, y, s, '#d42a1e'),
    { tipo: 'caminho', x, y, w: s, h: s, traco: '#ffffff', larguraTraco: s * 0.13, d: `M${x + s * 0.32} ${y + s * 0.32} L${x + s * 0.68} ${y + s * 0.68} M${x + s * 0.68} ${y + s * 0.32} L${x + s * 0.32} ${y + s * 0.68}` },
  ],
  aviso: (x, y, s) => [
    { tipo: 'caminho', x, y, w: s, h: s, preenche: '#f5d000', traco: '#1a1a1a', larguraTraco: s * 0.04, d: `M${x + s / 2} ${y + s * 0.06} L${x + s * 0.96} ${y + s * 0.9} L${x + s * 0.04} ${y + s * 0.9} Z` },
    rect(x + s * 0.455, y + s * 0.32, s * 0.09, s * 0.34, '#1a1a1a'),
    rect(x + s * 0.455, y + s * 0.72, s * 0.09, s * 0.09, '#1a1a1a'),
  ],
  pasta: (x, y, s) => [
    rect(x + s * 0.06, y + s * 0.18, s * 0.38, s * 0.14, '#c99a1c'),
    rect(x + s * 0.06, y + s * 0.28, s * 0.88, s * 0.58, '#f2c94c', 0, { traco: '#8a6a10', larguraTraco: Math.max(0.5, s / 40) }),
    rect(x + s * 0.06, y + s * 0.28, s * 0.88, s * 0.08, '#ffe08a'),
  ],
  documento: (x, y, s, faixa = null) => {
    const out = [
      { tipo: 'caminho', x, y, w: s, h: s, preenche: '#ffffff', traco: '#5a5a5a', larguraTraco: s / 26, d: `M${x + s * 0.18} ${y + s * 0.06} H${x + s * 0.62} L${x + s * 0.82} ${y + s * 0.26} V${y + s * 0.94} H${x + s * 0.18} Z` },
      { tipo: 'caminho', x, y, w: s, h: s, preenche: '#d6d6d6', traco: '#5a5a5a', larguraTraco: s / 26, d: `M${x + s * 0.62} ${y + s * 0.06} V${y + s * 0.26} H${x + s * 0.82} Z` },
    ];
    if (faixa === 'imagem') out.push(rect(x + s * 0.27, y + s * 0.38, s * 0.46, s * 0.34, '#6fa8dc'), { tipo: 'caminho', x, y, w: s, h: s, preenche: '#3f8f3f', d: `M${x + s * 0.27} ${y + s * 0.72} L${x + s * 0.42} ${y + s * 0.52} L${x + s * 0.54} ${y + s * 0.64} L${x + s * 0.62} ${y + s * 0.56} L${x + s * 0.73} ${y + s * 0.72} Z` });
    else if (faixa === 'app') out.push(rect(x + s * 0.27, y + s * 0.4, s * 0.46, s * 0.36, '#ffffff', 0, { traco: '#1a1a1a', larguraTraco: s / 40 }), rect(x + s * 0.27, y + s * 0.4, s * 0.46, s * 0.09, '#14306e'));
    else for (let i = 0; i < 4; i++) out.push(rect(x + s * 0.27, y + s * (0.38 + i * 0.12), s * (i === 3 ? 0.28 : 0.46), s * 0.04, '#8c8c8c'));
    return out;
  },
  corrompido: (x, y, s) => [
    { tipo: 'caminho', x, y, w: s, h: s, preenche: '#f4f4f4', traco: '#5a5a5a', larguraTraco: s / 26, d: `M${x + s * 0.18} ${y + s * 0.06} H${x + s * 0.62} L${x + s * 0.82} ${y + s * 0.26} V${y + s * 0.5} L${x + s * 0.7} ${y + s * 0.58} L${x + s * 0.78} ${y + s * 0.68} L${x + s * 0.64} ${y + s * 0.78} L${x + s * 0.7} ${y + s * 0.94} H${x + s * 0.18} Z` },
    rect(x + s * 0.27, y + s * 0.36, s * 0.3, s * 0.04, '#8c8c8c'), rect(x + s * 0.34, y + s * 0.48, s * 0.22, s * 0.04, '#8c8c8c'), rect(x + s * 0.24, y + s * 0.6, s * 0.18, s * 0.04, '#8c8c8c'),
    circulo(x + s * 0.48, y + s * 0.5, s * 0.5, '#d42a1e'),
    { tipo: 'caminho', x, y, w: s, h: s, traco: '#ffffff', larguraTraco: s * 0.08, d: `M${x + s * 0.63} ${y + s * 0.65} L${x + s * 0.83} ${y + s * 0.85} M${x + s * 0.83} ${y + s * 0.65} L${x + s * 0.63} ${y + s * 0.85}` },
  ],
  computador: (x, y, s) => [
    rect(x + s * 0.1, y + s * 0.08, s * 0.8, s * 0.58, '#d8d4c6', 0, { traco: '#4a4a4a', larguraTraco: s / 40 }),
    rect(x + s * 0.18, y + s * 0.15, s * 0.64, s * 0.42, '#2f7473'),
    rect(x + s * 0.32, y + s * 0.66, s * 0.36, s * 0.1, '#bdb8a8'),
    rect(x + s * 0.12, y + s * 0.76, s * 0.76, s * 0.16, '#d8d4c6', 0, { traco: '#4a4a4a', larguraTraco: s / 40 }),
  ],
  lixeira: (x, y, s) => [
    rect(x + s * 0.2, y + s * 0.14, s * 0.6, s * 0.1, '#bdbdbd', 0, { traco: '#4a4a4a', larguraTraco: s / 40 }),
    { tipo: 'caminho', x, y, w: s, h: s, preenche: '#d9d9d9', traco: '#4a4a4a', larguraTraco: s / 40, d: `M${x + s * 0.24} ${y + s * 0.26} H${x + s * 0.76} L${x + s * 0.7} ${y + s * 0.92} H${x + s * 0.3} Z` },
    rect(x + s * 0.4, y + s * 0.34, s * 0.04, s * 0.5, '#8a8a8a'), rect(x + s * 0.56, y + s * 0.34, s * 0.04, s * 0.5, '#8a8a8a'),
  ],
};

const TIPOS_ARQUIVO = [
  [/\.(txt|log|ini|cfg)$/i, 'Documento de texto', 'documento'],
  [/\.(doc|rtf|wri)$/i, 'Documento', 'documento'],
  [/\.(jpe?g|bmp|gif|png|tif)$/i, 'Imagem', 'imagem'],
  [/\.(wav|mid|mp3)$/i, 'Som', 'documento'],
  [/\.(exe|com|bat)$/i, 'Aplicativo', 'app'],
  [/\.(dll|sys|drv)$/i, 'Arquivo de sistema', 'documento'],
  [/\.(zip|arj|rar)$/i, 'Arquivo compactado', 'documento'],
];

/** O tipo e o desenho de um arquivo pelo nome; sem extensão nem tamanho, é pasta. */
export function tipoDoArquivo(a) {
  if (a.corrompido) return { tipo: 'Arquivo corrompido', desenho: 'corrompido' };
  for (const [re, tipo, desenho] of TIPOS_ARQUIVO) if (re.test(a.nome)) return { tipo, desenho };
  if (!/\.[a-z0-9]{1,4}$/i.test(a.nome) && !a.tamanho) return { tipo: 'Pasta de arquivos', desenho: 'pasta' };
  return { tipo: 'Arquivo', desenho: 'documento' };
}

function iconeArquivo(desenho, x, y, s) {
  if (desenho === 'pasta' || desenho === 'corrompido') return ICONES_RETRO[desenho](x, y, s);
  return ICONES_RETRO.documento(x, y, s, desenho === 'documento' ? null : desenho);
}

/** A barra de tarefas: botão com o nome do sistema e o relógio afundado. */
function barraDeTarefas(ctx, caixa, sistema, hora, janelaAberta) {
  const { u, c } = ctx;
  const h = 56 * u;
  const y = caixa.y + caixa.h - h;
  const out = [rect(caixa.x, y, caixa.w, h, c.janBarra), rect(caixa.x, y, caixa.w, Math.max(1, 2 * u), c.janLuz)];
  const nome = bloco(ctx, sistema || 'Início', { w: 260 * u, tamanho: 21 * u, peso: 700, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
  const bw = nome.w + 64 * u;
  const bh = h - 14 * u;
  out.push(...bisel(ctx, caixa.x + 6 * u, y + 7 * u, bw, bh, { face: c.janFace }));
  // o selo do sistema fictício: um losango em quatro cores
  const lx = caixa.x + 18 * u;
  const ly = y + h / 2;
  const r = 12 * u;
  const cx = lx + r;
  const vert = [[cx, ly - r], [cx + r, ly], [cx, ly + r], [cx - r, ly]];
  ['#d84a2b', '#2f9e44', '#f2b705', '#2f6fde'].forEach((cor, i) => {
    const [a1, a2] = [vert[i], vert[(i + 1) % 4]];
    out.push({ tipo: 'caminho', x: lx, y: ly - r, w: 2 * r, h: 2 * r, preenche: cor, d: `M${cx} ${ly} L${a1[0]} ${a1[1]} L${a2[0]} ${a2[1]} Z` });
  });
  out.push(nome.fazer(caixa.x + 6 * u + 44 * u, y + (h - nome.h) / 2));
  if (janelaAberta) {
    const jb = bloco(ctx, janelaAberta, { w: 300 * u, tamanho: 20 * u, peso: 700, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
    const jx = caixa.x + 6 * u + bw + 12 * u;
    const jw = Math.min(340 * u, caixa.w - jx + caixa.x - 170 * u);
    if (jw > 80 * u) out.push(...bisel(ctx, jx, y + 7 * u, jw, bh, { afundado: true, face: c.janLuz }), bloco(ctx, janelaAberta, { w: jw - 24 * u, tamanho: 20 * u, peso: 700, cor: c.janTexto, maxLinhas: 1, lh: 1.2 }).fazer(jx + 12 * u, y + (h - jb.h) / 2));
  }
  const hb = bloco(ctx, hora, { w: 120 * u, tamanho: 20 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
  const tw = hb.w + 36 * u;
  out.push(...bisel(ctx, caixa.x + caixa.w - 6 * u - tw, y + 7 * u, tw, bh, { afundado: true, grossa: false }), hb.fazer(caixa.x + caixa.w - 6 * u - tw + 18 * u, y + (h - hb.h) / 2));
  return { h, prims: out };
}

/** Caixa de diálogo de erro ou aviso, centrada em `area`. */
function dialogo(ctx, dados, area, tipo) {
  const { u, c } = ctx;
  const dw = Math.min(area.w - 60 * u, 660 * u);
  const pad = 26 * u;
  const ic = 64 * u;
  const msg = bloco(ctx, dados.mensagem || (tipo === 'aviso' ? 'Tem certeza de que deseja continuar?' : 'Ocorreu um erro inesperado.'), { w: dw - 3 * pad - ic, tamanho: 21 * u, cor: c.janTexto, maxLinhas: 12, lh: 1.38 });
  const botoes = dados.botoes.length ? dados.botoes : ['OK'];
  const bh = 46 * u;
  const tb = barraTitulo(ctx, 0, 0, dw, dados.titulo, { so: true });
  const corpoH = Math.max(ic, msg.h) + 2 * pad + bh + pad;
  const dh = 6 * u + tb.h + corpoH;
  const dx = area.x + (area.w - dw) / 2;
  const dy = area.y + Math.max(20 * u, (area.h - dh) / 2 - 30 * u);
  const out = [...bisel(ctx, dx, dy, dw, dh, { face: c.janFace })];
  out.push(...barraTitulo(ctx, dx + 3 * u, dy + 3 * u, dw - 6 * u, dados.titulo, { so: true }).prims);
  const cy = dy + 3 * u + tb.h + pad;
  out.push(...ICONES_RETRO[tipo === 'aviso' ? 'aviso' : 'erro'](dx + pad, cy, ic));
  out.push(msg.fazer(dx + 2 * pad + ic, cy + Math.max(0, (ic - msg.h) / 2)));
  const bws = botoes.map(b => Math.max(150 * u, ctx.larg(b, 21 * u, 400, ctx.p.fonte) + 48 * u));
  const total = bws.reduce((a, b) => a + b, 0) + 14 * u * (botoes.length - 1);
  let bx = dx + (dw - total) / 2;
  const by = cy + Math.max(ic, msg.h) + pad;
  botoes.forEach((b, i) => { out.push(...botaoJanela(ctx, b, bx, by, bws[i], bh, i === 0)); bx += bws[i] + 14 * u; });
  return { prims: out, cortadas: msg.cortadas, y: dy, h: dh };
}

export function diagramarJanelaRetro(ctx0, dados, caixa) {
  const ctx = { ...ctx0, p: { ...ctx0.p, fonte: FONTE_UI } };
  const { u, c } = ctx;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.janDesktop)];
  const hora = horaDoPrint(dados.mensagem, ...dados.arquivos.map(a => a.data));
  const barra = barraDeTarefas(ctx, caixa, dados.sistema, hora, dados.tipo === 'arquivos' ? dados.titulo : null);
  const area = { x: caixa.x, y: caixa.y, w: caixa.w, h: caixa.h - barra.h };
  let cortadas = 0;

  if (dados.tipo === 'arquivos') {
    const m = 18 * u;
    const wx = area.x + m;
    const wy = area.y + m;
    const ww = area.w - 2 * m;
    const wh = area.h - 2 * m;
    prims.push(...bisel(ctx, wx, wy, ww, wh, { face: c.janFace }));
    const tb = barraTitulo(ctx, wx + 3 * u, wy + 3 * u, ww - 6 * u, dados.titulo, { icone: (x, y, s) => ICONES_RETRO.pasta(x, y, s) });
    prims.push(...tb.prims);
    let y = wy + 3 * u + tb.h + 6 * u;
    // menu e endereço
    let mx = wx + 16 * u;
    for (const item of ['Arquivo', 'Editar', 'Exibir', 'Ir', 'Favoritos', 'Ajuda']) {
      const b = bloco(ctx, item, { w: 200 * u, tamanho: 20 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
      if (mx + b.w > wx + ww - 16 * u) break;
      prims.push(b.fazer(mx, y + 4 * u), rect(mx, y + 4 * u + b.h - 2 * u, ctx.larg(item[0], 20 * u, 400, ctx.p.fonte), Math.max(1, 1.5 * u), c.janTexto));
      mx += b.w + 30 * u;
    }
    y += 40 * u;
    prims.push(rect(wx + 6 * u, y, ww - 12 * u, Math.max(1, u), c.janSombra), rect(wx + 6 * u, y + Math.max(1, u), ww - 12 * u, Math.max(1, u), c.janLuz));
    y += 10 * u;
    const end = bloco(ctx, 'Endereço', { w: 200 * u, tamanho: 20 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 });
    prims.push(end.fazer(wx + 16 * u, y + (42 * u - end.h) / 2));
    const fx = wx + 32 * u + end.w;
    prims.push(...bisel(ctx, fx, y, wx + ww - 12 * u - fx, 42 * u, { afundado: true, face: c.janCampo }));
    prims.push(...ICONES_RETRO.pasta(fx + 8 * u, y + 8 * u, 26 * u));
    prims.push(bloco(ctx, dados.titulo, { w: wx + ww - fx - 80 * u, tamanho: 20 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 }).fazer(fx + 42 * u, y + (42 * u - end.h) / 2));
    y += 54 * u;
    // a lista, afundada, com o cabeçalho das colunas
    const statusH = 38 * u;
    const lx = wx + 10 * u;
    const lw = ww - 20 * u;
    const lh = wy + wh - 10 * u - statusH - 8 * u - y;
    prims.push(...bisel(ctx, lx, y, lw, lh, { afundado: true, face: c.janCampo }));
    const largo = lw / u >= 760;
    const cols = largo ? [['Nome', 0.44], ['Tamanho', 0.14], ['Tipo', 0.2], ['Modificado', 0.22]] : [['Nome', 0.56], ['Tamanho', 0.18], ['Modificado', 0.26]];
    const iw = lw - 8 * u;
    let cx = lx + 4 * u;
    const ch = 36 * u;
    const xs = [];
    for (const [rot, fr] of cols) {
      const w = iw * fr;
      xs.push(cx);
      prims.push(...bisel(ctx, cx, y + 4 * u, w, ch, { face: c.janFace, grossa: false }), bloco(ctx, rot, { w: w - 20 * u, tamanho: 19 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 }).fazer(cx + 10 * u, y + 4 * u + (ch - 23 * u) / 2));
      cx += w;
    }
    let ry = y + 4 * u + ch + 6 * u;
    const rh = 44 * u;
    const fim = y + lh - 6 * u;
    const selecionado = dados.arquivos.findIndex(a => a.corrompido);
    dados.arquivos.forEach((a, i) => {
      if (ry + rh > fim) { cortadas += 1; return; }
      const { tipo, desenho } = tipoDoArquivo(a);
      const sel = i === selecionado;
      const corT = sel ? c.janTextoSelecao : c.janTexto;
      const nb = bloco(ctx, a.nome, { w: iw * cols[0][1] - 60 * u, tamanho: 20 * u, cor: corT, maxLinhas: 1, lh: 1.2 });
      prims.push(...iconeArquivo(desenho, xs[0] + 8 * u, ry + (rh - 30 * u) / 2, 30 * u));
      if (sel) prims.push(rect(xs[0] + 46 * u, ry + (rh - nb.h) / 2 - 2 * u, nb.w + 8 * u, nb.h + 4 * u, c.janSelecao));
      prims.push(nb.fazer(xs[0] + 50 * u, ry + (rh - nb.h) / 2));
      const vals = largo ? [a.tamanho ?? (desenho === 'pasta' ? '' : a.corrompido ? '0 KB' : ''), tipo, a.data ?? ''] : [a.tamanho ?? (a.corrompido ? '0 KB' : ''), a.data ?? ''];
      vals.forEach((v, k) => {
        if (!v) return;
        const w = iw * cols[k + 1][1];
        const b = bloco(ctx, v, { w: w - 20 * u, tamanho: 20 * u, cor: a.corrompido && v === tipo ? '#b3261e' : c.janTexto, maxLinhas: 1, lh: 1.2, align: k === 0 ? 'right' : 'left' });
        prims.push(b.fazer(k === 0 ? xs[k + 1] + w - 14 * u - b.w : xs[k + 1] + 10 * u, ry + (rh - b.h) / 2));
      });
      ry += rh;
    });
    // barra de status
    const sy = wy + wh - 10 * u - statusH;
    const nCorr = dados.arquivos.filter(a => a.corrompido).length;
    const nObj = dados.arquivos.length;
    const partes = [`${nObj} ${nObj === 1 ? 'objeto' : 'objetos'}`, nCorr === 1 ? '1 arquivo não pôde ser lido' : nCorr ? `${nCorr} arquivos não puderam ser lidos` : ''];
    const pw = [lw * 0.35, lw * 0.65 - 6 * u];
    let sx = lx;
    partes.forEach((t, i) => {
      prims.push(...bisel(ctx, sx, sy, pw[i], statusH, { afundado: true, grossa: false }));
      if (t) prims.push(bloco(ctx, t, { w: pw[i] - 20 * u, tamanho: 18 * u, cor: c.janTexto, maxLinhas: 1, lh: 1.2 }).fazer(sx + 10 * u, sy + (statusH - 22 * u) / 2));
      sx += pw[i] + 6 * u;
    });
    if (dados.mensagem) {
      const d = dialogo(ctx, { ...dados, titulo: dados.arquivos[selecionado]?.nome ?? dados.titulo }, area, 'erro');
      prims.push(...d.prims);
      cortadas += d.cortadas;
    }
  } else {
    // a área de trabalho com dois ícones e o diálogo por cima
    const ic = 64 * u;
    [['computador', 'Meu computador'], ['lixeira', 'Lixeira']].forEach(([des, rot], i) => {
      const iy = area.y + 30 * u + i * 150 * u;
      if (iy + ic + 50 * u > area.y + area.h) return;
      prims.push(...ICONES_RETRO[des](area.x + 40 * u, iy, ic));
      const b = bloco(ctx, rot, { w: 150 * u, tamanho: 18 * u, cor: '#ffffff', maxLinhas: 2, lh: 1.2, align: 'center' });
      prims.push(centrado(b, area.x + 40 * u + ic / 2 - 75 * u, 150 * u, iy + ic + 8 * u));
    });
    const d = dialogo(ctx, dados, area, dados.tipo);
    prims.push(...d.prims);
    cortadas += d.cortadas;
  }
  prims.push(...barra.prims);
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── Câmera de segurança ──────────────────────────────────────────────────────

export function diagramarCctv(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const semente = sementeDe(`${dados.camera}|${dados.data}|${dados.hora}|${dados.local}`);
  const rnd = sorteio(semente);
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const filtro = { cinza: 1, contraste: 1.35, brilho: 0.92, resolucao: Math.min(1, 360 / caixa.w * u * 1.4), ruido: 0.16, tom: c.tom, semente };
  if (dados.imagem) prims.push({ tipo: 'imagem', x: caixa.x, y: caixa.y, w: caixa.w, h: caixa.h, src: dados.imagem, raio: 0, rotulo: 'cctv', preenche: '#1d201e', filtro });
  else prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, '#1d201e', 0, { gradiente: { tipo: 'radial', cores: ['#3a3f3b', '#141615'] } }));
  // ruído, faixas de interferência, linhas de varredura e vinheta
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { padrao: 'ruido', corPadrao: 'rgba(255, 255, 255, 0.07)', semente, passo: 2 * u }));
  for (let i = 0; i < 2; i++) {
    const hb = (6 + rnd() * 16) * u;
    const yb = caixa.y + rnd() * (caixa.h - hb);
    prims.push(rect(caixa.x, yb, caixa.w, hb, i ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.09)'));
  }
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { padrao: 'linhas', corPadrao: c.linhas, passo: 3 * u }));
  prims.push(rect(caixa.x, caixa.y, caixa.w, caixa.h, null, 0, { gradiente: { tipo: 'radial', cores: ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.12)', 'rgba(0, 0, 0, 0.6)'] } }));

  // o texto queimado
  const m = p.margem * u;
  const tam = p.tamanho * u;
  const osd = (txt, x, y, { tamanho = tam, align = 'left', w = caixa.w / 2 } = {}) => {
    const b = bloco(ctx, txt, { w, tamanho, cor: c.texto, maxLinhas: 1, lh: 1.05 });
    if (!b.linhas) return { w: 0, h: 0, prims: [] };
    const xx = align === 'right' ? x - b.w : x;
    return { w: b.w, h: b.h, prims: [{ ...b.fazer(xx, y), contorno: { cor: c.contorno, largura: tamanho * 0.14 } }] };
  };
  const cam = osd(dados.camera, caixa.x + m, caixa.y + m * 0.8);
  prims.push(...cam.prims);
  if (dados.local) prims.push(...osd(dados.local.toUpperCase(), caixa.x + m, caixa.y + m * 0.8 + cam.h, { tamanho: tam * 0.72, w: caixa.w * 0.6 }).prims);
  if (dados.gravando) {
    const rec = osd('REC', caixa.x + caixa.w - m, caixa.y + m * 0.8, { align: 'right' });
    const d = tam * 0.5;
    prims.push(circulo(caixa.x + caixa.w - m - rec.w - d - 12 * u, caixa.y + m * 0.8 + (rec.h - d) / 2, d, c.gravando), ...rec.prims);
  }
  const quando = [dados.data, dados.hora].filter(Boolean).join('  ');
  prims.push(...osd(quando, caixa.x + m, caixa.y + caixa.h - m * 0.8 - tam * 1.05, { w: caixa.w - 2 * m }).prims);
  return { primitivas: prims, alturaUsada: caixa.h, cortadas: 0, suportado: true };
}

