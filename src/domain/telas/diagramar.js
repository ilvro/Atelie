/**
 * Motor de diagramação das telas: dados estruturados → lista de primitivas com alturas calculadas.
 *
 * `diagramarTela(tela, caixa, medir)` devolve `{ primitivas, alturaUsada, cortadas, suportado }`.
 * Não desenha nada: o render (T3) só pinta as primitivas, na ordem, de baixo para cima.
 *
 * Primitivas (coordenadas absolutas, a partir de `caixa.x`/`caixa.y`):
 *   { tipo: 'rect', x, y, w, h, raio, preenche, traco?, larguraTraco?, opacidade?, cantos?, sombra?, padrao?, semente? }
 *   { tipo: 'caminho', x, y, w, h, d, preenche }          `d` em coordenadas absolutas (rabinho do balão)
 *   { tipo: 'texto', x, y, w, h, tamanho, peso, italico, cor, fonte, align, linhas: [{ texto, x, y }] }
 *       `linhas` em coordenadas relativas à caixa do texto; `y` é a linha de base
 *   { tipo: 'icone', nome, x, y, w, h, cor }
 *   { tipo: 'imagem', x, y, w, h, src, raio, rotulo, preenche, ajuste? }   `src` é null | { library } | { upload };
 *       `ajuste: 'conter'` mostra a imagem inteira (figurinha); sem ele, a imagem cobre a caixa
 *
 * `medir(texto, px, peso?)` dá a largura do texto num corpo (canvas no navegador, aproximação nos testes).
 * Um `medir` de dois argumentos não sabe o peso: o negrito ganha 6% de largura.
 *
 * Mensagens: a tela mostra as ÚLTIMAS (um print rolado até o fim). `cortadas` conta o que ficou de fora:
 * mensagens na conversa, linhas e itens nos tipos que leem de cima para baixo (e-mail, post).
 */
import { layoutText } from '../handout-text-layout.js';
import { normalizarTela } from './esquema.js';
import { peleDe, corDoRemetente } from './peles.js';

const medirPadrao = (s, px) => String(s).length * px * 0.5;
const formataNumero = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const inicial = nome => (String(nome ?? '?').trim()[0] ?? '?').toUpperCase();

/** Tipos com diagramação pronta. Os outros devolvem só o fundo (`suportado: false`) até suas fichas. */
export const TIPOS_DIAGRAMADOS = Object.freeze(['conversa', 'email-leitura', 'post']);

// ── Contexto e blocos de texto ───────────────────────────────────────────────

function criarContexto(tela, caixa, medir) {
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

const rect = (x, y, w, h, preenche, raio = 0, extra = {}) => ({ tipo: 'rect', x, y, w, h, raio, preenche, ...extra });
const icone = (nome, x, y, tam, cor) => ({ tipo: 'icone', nome, x, y, w: tam, h: tam, cor });
const circulo = (x, y, d, preenche) => rect(x, y, d, d, preenche, d / 2);

/**
 * Texto diagramado numa largura. Devolve `{ w, h, linhas, cortadas, fazer(x, y) }`, onde `w` é a largura real
 * da linha mais larga e `h` a altura (a do texto, sem folga). `maxLinhas` corta com reticências.
 */
function bloco(ctx, str, { w, tamanho, peso = 400, cor, align = 'left', italico = false, lh, maxLinhas = Infinity }) {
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
const centrado = (b, x, largura, y) => b.fazer(x + (largura - b.w) / 2, y);

/** Linhas que cabem em `altura` (pelo menos uma, se couber alguma). */
const linhasQueCabem = (altura, tamanho, lh) => Math.max(0, Math.floor(altura / (tamanho * lh)));

/** A hora do print: a primeira `HH:MM` que aparecer nos textos dados, ou uma hora qualquer da tarde. */
function horaDoPrint(...fontes) {
  for (const f of fontes) {
    const m = /\b([01]?\d|2[0-3]):[0-5]\d\b/.exec(String(f ?? ''));
    if (m) return m[0];
  }
  return '14:32';
}

/** Barra de status do aparelho: hora à esquerda; sinal, wi-fi e bateria à direita. */
function barraStatus(ctx, caixa, hora, fundo, cor) {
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

// ── Conversa ─────────────────────────────────────────────────────────────────

const ICONE_ESTADO = { enviando: 'relogio', enviada: 'visto', entregue: 'duplo-visto', lida: 'duplo-visto' };

function horaDe(ctx, m, lado) {
  const { p, u, c } = ctx;
  const tam = p.tamanhoHora * u;
  const prefixo = m.editada ? 'editada ' : '';
  const txt = `${prefixo}${m.hora ?? ''}`.trim();
  const estado = lado === 'eu' && m.estado ? m.estado : null;
  const tamIcone = tam * 1.15;
  const wTxt = txt ? ctx.larg(txt, tam) : 0;
  const w = wTxt + (estado ? tamIcone + (txt ? 4 * u : 0) : 0);
  return {
    w,
    h: tam * 1.3,
    /** `cor` troca a cor da hora (por cima de uma foto, numa pílula); o visto lido mantém a sua. */
    fazer(xDireita, yTopo, { cor } = {}) {
      const out = [];
      let x = xDireita;
      if (estado) {
        x -= tamIcone;
        const corIc = cor ? (estado === 'lida' && !c.horaEu ? c.vistoLido : cor) : c.horaEu ? c.horaEu : estado === 'lida' ? c.vistoLido : c.visto;
        out.push(icone(ICONE_ESTADO[estado], x, yTopo + (tam * 1.3 - tamIcone) / 2, tamIcone, corIc));
        x -= txt ? 4 * u : 0;
      }
      if (txt) {
        const b = bloco(ctx, txt, { w: wTxt + 1, tamanho: tam, cor: cor ?? (lado === 'eu' && c.horaEu ? c.horaEu : c.hora), lh: 1.3 });
        out.push(b.fazer(x - wTxt, yTopo));
      }
      return out;
    },
  };
}

/** Semente de 32 bits a partir de um texto (forma de onda, mapa): a mesma mensagem dá sempre o mesmo desenho. */
function sementeDe(str) {
  let h = 2166136261;
  for (const ch of String(str)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h || 1;
}

function sorteio(semente) {
  let s = semente >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const segundosDe = dur => String(dur ?? '0:00').split(':').map(Number).reduce((acc, n) => acc * 60 + (Number.isFinite(n) ? n : 0), 0);

/** Ícone de um aviso de sistema pelo assunto (mensagens temporárias, criptografia). */
function iconeDoSistema(txt) {
  const s = String(txt ?? '').toLowerCase();
  if (/tempor/.test(s)) return 'relogio';
  if (/criptograf|ponta a ponta|segurança/.test(s)) return 'cadeado';
  return null;
}

/** Avatar redondo de quem mandou: a foto do contato, ou a inicial na cor do remetente; o "eu" ganha a silhueta. */
function avatarDe(ctx, de, x, y, d) {
  const { c, tela } = ctx;
  const dados = tela.dados;
  if (de === 'eu') return [circulo(x, y, d, c.avatar ?? c.barraCitacao), icone('pessoa', x + d * 0.2, y + d * 0.2, d * 0.6, '#ffffff')];
  if (!dados.grupo && dados.contato?.avatar) return [{ tipo: 'imagem', x, y, w: d, h: d, src: dados.contato.avatar, raio: d / 2, rotulo: 'avatar', preenche: c.separador }];
  const cor = dados.grupo ? corDoRemetente(de, dados.grupo.membros) : (c.avatar ?? c.barraCitacao);
  return [circulo(x, y, d, cor), centrado(bloco(ctx, inicial(de), { w: d, tamanho: d * 0.44, peso: 700, cor: '#ffffff', lh: 1.1 }), x, d, y + d / 2 - d * 0.24)];
}

/**
 * Conteúdo próprio de cada tipo de mensagem. Devolve `{ w, h, fazer(x, y, largura), ultima?, cortadas? }` e,
 * conforme o tipo:
 *   `justo`      a mídia encosta na borda do balão (folga fina); o texto dentro dela se recua sozinho (`recuo`);
 *   `horaSobre`  sem texto embaixo da mídia, a hora vai por cima dela, numa pílula escura;
 *   `semBalao`   figurinha: só a imagem, com a hora numa pílula embaixo;
 *   `ultima`     largura até o fim da última linha (com o recuo), para a hora caber ao lado.
 */
function conteudoDaMensagem(ctx, m, lado, { larguraMax, alturaMax, recuo, semente }) {
  const { p, u, c } = ctx;
  const cor = lado === 'eu' ? c.textoEu : c.textoEle;
  const suave = lado === 'eu' && c.horaEu ? c.horaEu : c.hora;
  const tam = p.tamanho * u;
  const tipo = m.tipo ?? 'texto';
  const maxLinhas = alturaMax === Infinity ? Infinity : linhasQueCabem(alturaMax, tam, p.alturaLinha);
  const corLink = (lado === 'eu' && c.linkEu) || c.link || c.barraCitacao;
  const raioMidia = Math.max(4 * u, p.raioBalao * u - (p.padMidia ?? 5) * u);
  const fundoMidia = lado === 'eu' ? c.citacaoEu : c.citacaoEle;

  const textoSimples = (str, extra = {}) => bloco(ctx, str, { w: larguraMax, tamanho: tam, cor, maxLinhas, ...extra });

  if (tipo === 'texto') {
    const b = textoSimples(m.texto);
    return { w: b.w, h: b.h, cortadas: b.cortadas, ultima: b.ultima, fazer: (x, y) => [b.fazer(x, y)] };
  }

  if (tipo === 'apagada') {
    const str = m.texto || (lado === 'eu' ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada');
    const ic = tam * 0.95;
    const gap = 8 * u;
    const b = bloco(ctx, str, { w: larguraMax - ic - gap, tamanho: tam, cor: suave, italico: true, maxLinhas: 3 });
    const h = Math.max(b.h, ic);
    return {
      w: ic + gap + b.w, h, ultima: ic + gap + b.ultima,
      fazer: (x, y) => [icone('bloqueado', x, y + (tam * p.alturaLinha - ic) / 2, ic, suave), b.fazer(x + ic + gap, y)],
    };
  }

  if (tipo === 'audio') {
    // [avatar com microfone] [play] [onda ··········]
    //                                 0:47          02:04 ✓✓
    const seg = segundosDe(m.duracao);
    const w = Math.min(larguraMax, (380 + Math.min(100, seg * 1.2)) * u);
    const av = 76 * u;
    const ondaH = 40 * u;
    const corAtiva = lado === 'eu' && c.horaEu ? c.textoEu : c.icone;
    const corBolinha = lado === 'eu' && c.horaEu ? c.textoEu : c.barraCitacao;
    const dur = bloco(ctx, m.duracao ?? '0:00', { w: 120 * u, tamanho: p.tamanhoHora * u, cor: suave, lh: 1.3 });
    const h = Math.max(av, ondaH + 8 * u + dur.h);
    const xPlay = av + 14 * u;
    const xOnda = xPlay + 44 * u;
    return {
      w, h, ultima: xOnda + dur.w,
      fazer: (x, y, iw) => {
        const largura = Math.max(w, iw);
        const ondaW = largura - xOnda - 4 * u;
        const yOnda = y + 6 * u;
        const out = [...avatarDe(ctx, m.de, x, y + (h - av) / 2, av)];
        // selo do microfone no canto do avatar
        const selo = 30 * u;
        const sx = x + av - selo + 4 * u;
        const sy = y + (h - av) / 2 + av - selo + 2 * u;
        out.push(circulo(sx - 2 * u, sy - 2 * u, selo + 4 * u, lado === 'eu' ? c.balaoEu : c.balaoEle));
        out.push(icone('microfone', sx, sy, selo, m.estado === 'lida' ? (c.vistoLido ?? corBolinha) : corBolinha));
        out.push(icone('play', x + xPlay, yOnda + ondaH / 2 - 20 * u, 40 * u, corAtiva));
        // a onda: barras finas, suavizadas, com ataque e cauda; a semente é a da mensagem
        const rnd = sorteio(semente);
        const passo = 7 * u;
        const barra = 3.6 * u;
        const n = Math.max(8, Math.floor(ondaW / passo));
        let v = rnd();
        for (let i = 0; i < n; i++) {
          v = v * 0.45 + rnd() * 0.55;
          const t = i / (n - 1);
          const envelope = Math.min(1, t * 6 + 0.25) * Math.min(1, (1 - t) * 4 + 0.35);
          const amp = Math.max(0.12, Math.pow(v, 1.4) * envelope);
          const bh = Math.max(barra, amp * ondaH);
          out.push(rect(x + xOnda + i * passo, yOnda + (ondaH - bh) / 2, barra, bh, corAtiva, barra / 2, { opacidade: 0.42 }));
        }
        out.push(circulo(x + xOnda - 6 * u, yOnda + ondaH / 2 - 8 * u, 16 * u, corBolinha));
        out.push(dur.fazer(x + xOnda, y + h - dur.h));
        return out;
      },
    };
  }

  if (tipo === 'foto') {
    const w = Math.min(larguraMax, 480 * u);
    const hImg = Math.round(w * 0.78);
    const leg = m.texto ? textoSimples(m.texto, { w: w - 2 * recuo, maxLinhas: Math.min(maxLinhas, 6) }) : null;
    const gap = leg ? 10 * u : 0;
    return {
      w, h: hImg + gap + (leg?.h ?? 0), justo: true, horaSobre: !leg,
      ultima: leg ? recuo + leg.ultima : undefined,
      cortadas: leg?.cortadas ?? 0,
      fazer: (x, y, iw) => [
        { tipo: 'imagem', x, y, w: iw, h: hImg, src: m.imagem ?? null, raio: raioMidia, rotulo: 'foto', preenche: fundoMidia },
        ...(leg ? [leg.fazer(x + recuo, y + hImg + gap)] : []),
      ],
    };
  }

  if (tipo === 'chamada-perdida') {
    const video = /v[íi]deo/i.test(m.texto ?? '');
    const titulo = m.texto || (lado === 'eu' ? 'Chamada de voz não atendida' : 'Chamada de voz perdida');
    const d = 64 * u;
    const gap = 14 * u;
    const tt = bloco(ctx, titulo, { w: larguraMax - d - gap, tamanho: tam * 0.95, peso: 600, cor, maxLinhas: 2, lh: 1.25 });
    const sub = bloco(ctx, lado === 'eu' ? 'Toque para ligar de novo' : 'Toque para retornar', { w: larguraMax - d - gap, tamanho: p.tamanhoHora * u * 1.05, cor: suave, maxLinhas: 1, lh: 1.3 });
    const hTexto = tt.h + 2 * u + sub.h;
    const h = Math.max(d, hTexto);
    return {
      w: d + gap + Math.max(tt.w, sub.w), h, ultima: d + gap + sub.w,
      fazer: (x, y) => [
        circulo(x, y + (h - d) / 2, d, fundoMidia),
        icone(video ? 'video-perdido' : 'telefone-perdido', x + d * 0.22, y + (h - d) / 2 + d * 0.22, d * 0.56, c.perdida ?? '#d93025'),
        tt.fazer(x + d + gap, y + (h - hTexto) / 2),
        sub.fazer(x + d + gap, y + (h - hTexto) / 2 + tt.h + 2 * u),
      ],
    };
  }

  if (tipo === 'localizacao') {
    // primeira linha do texto em negrito quando há mais de uma (nome do lugar + endereço)
    const w = Math.min(larguraMax, 480 * u);
    const hMapa = Math.round(w * 0.52);
    const partes = String(m.texto ?? '').split(/\r\n|\r|\n/).map(s => s.trim()).filter(Boolean);
    const lugar = partes.length > 1 ? bloco(ctx, partes[0], { w: w - 2 * recuo, tamanho: tam, peso: 600, cor, maxLinhas: 2 }) : null;
    const resto = partes.length > 1 ? partes.slice(1).join(' ') : partes[0];
    const end = resto ? bloco(ctx, resto, { w: w - 2 * recuo, tamanho: lugar ? p.tamanhoHora * u * 1.1 : tam, cor: lugar ? suave : cor, maxLinhas: 3, lh: lugar ? 1.3 : p.alturaLinha }) : null;
    const gap = lugar || end ? 10 * u : 0;
    const hTexto = (lugar?.h ?? 0) + (end?.h ?? 0);
    const escuro = p.tema === 'escuro';
    return {
      w, h: hMapa + gap + hTexto, justo: true, horaSobre: !hTexto,
      ultima: end ? recuo + end.ultima : lugar ? recuo + lugar.ultima : undefined,
      fazer: (x, y, iw) => {
        const pino = 52 * u;
        const cx = x + iw / 2;
        const cy = y + hMapa / 2;
        const out = [
          rect(x, y, iw, hMapa, escuro ? '#252b2f' : '#e8ebe3', raioMidia, { padrao: 'mapa', corPadrao: escuro ? '#3a4247' : '#ffffff', semente }),
          rect(cx - 13 * u, cy - 4 * u, 26 * u, 9 * u, '#000000', 5 * u, { opacidade: 0.22 }),
          icone('pino', cx - pino / 2, cy - pino + 4 * u, pino, c.perdida ?? '#d93025'),
        ];
        let yy = y + hMapa + gap;
        if (lugar) { out.push(lugar.fazer(x + recuo, yy)); yy += lugar.h; }
        if (end) out.push(end.fazer(x + recuo, yy));
        return out;
      },
    };
  }

  if (tipo === 'link') {
    const w = Math.min(larguraMax, 480 * u);
    const pad = 14 * u;
    const imgH = m.link?.imagem ? Math.round(w * 0.5) : 0;
    const titulo = m.link?.titulo ? bloco(ctx, m.link.titulo, { w: w - 2 * pad, tamanho: tam * 0.95, peso: 700, cor, maxLinhas: 2, lh: 1.25 }) : null;
    const dominio = m.link?.dominio || (m.link?.url ? m.link.url.replace(/^\w+:\/\//, '').split('/')[0] : '');
    const dom = dominio ? bloco(ctx, dominio, { w: w - 2 * pad, tamanho: p.tamanhoHora * u, cor: suave, maxLinhas: 1, lh: 1.3 }) : null;
    const hCartao = imgH + pad + (titulo?.h ?? 0) + (titulo && dom ? 4 * u : 0) + (dom?.h ?? 0) + pad;
    const corpo = m.texto ? textoSimples(m.texto, { w: w - 2 * recuo, maxLinhas: Math.min(maxLinhas, 5) }) : null;
    const url = m.link?.url && !(m.texto ?? '').includes(m.link.url)
      ? bloco(ctx, m.link.url, { w: w - 2 * recuo, tamanho: tam * 0.92, cor: corLink, maxLinhas: 2 })
      : null;
    const gap = corpo || url ? 10 * u : 0;
    const ult = url ?? corpo;
    return {
      w, h: hCartao + gap + (corpo?.h ?? 0) + (url?.h ?? 0), justo: true,
      ultima: ult ? recuo + ult.ultima : undefined,
      fazer: (x, y, iw) => {
        const out = [rect(x, y, iw, hCartao, fundoMidia, raioMidia)];
        if (imgH) out.push({ tipo: 'imagem', x, y, w: iw, h: imgH, src: m.link.imagem, raio: raioMidia, rotulo: 'link', preenche: c.separador });
        let yy = y + imgH + pad;
        if (titulo) { out.push(titulo.fazer(x + pad, yy)); yy += titulo.h + (dom ? 4 * u : 0); }
        if (dom) out.push(dom.fazer(x + pad, yy));
        yy = y + hCartao + gap;
        if (corpo) { out.push(corpo.fazer(x + recuo, yy)); yy += corpo.h; }
        if (url) out.push(url.fazer(x + recuo, yy));
        return out;
      },
    };
  }

  // figurinha: sem balão, só a imagem (um elemento ou foto da casa).
  const lado2 = Math.min(larguraMax, 220 * u);
  return {
    w: lado2, h: lado2, semBalao: true,
    fazer: (x, y) => [{ tipo: 'imagem', x, y, w: lado2, h: lado2, src: m.imagem ?? null, raio: 0, rotulo: 'figurinha', preenche: null, ajuste: 'conter' }],
  };
}

/** Um balão: `{ w, h, semBalao, cortadas, fazer(x, y) }` com `x` na esquerda do balão. */
function balao(ctx, m, { lado, nomeVisivel, rabinho, continua = false, larguraCorpo, alturaMax, semente }) {
  const { p, u, c } = ctx;
  const padH = p.padH * u;
  const padV = p.padV * u;
  const J = (p.padMidia ?? 5) * u; // folga fina em volta da mídia
  const maxBalao = larguraCorpo * p.larguraBalao;
  const maxInterno = maxBalao - 2 * padH;
  const linhas = []; // cabeçalhos do balão: nome, encaminhada, resposta
  const tamNome = p.tamanhoNome * u;
  const tamHora = p.tamanhoHora * u;
  const grupo = ctx.tela.dados.grupo;

  if (nomeVisivel) {
    const nome = bloco(ctx, m.de, { w: maxInterno, tamanho: tamNome, peso: 700, cor: corDoRemetente(m.de, grupo?.membros), maxLinhas: 1, lh: 1.2 });
    linhas.push({ h: nome.h + 4 * u, w: nome.w, fazer: (x, y) => [nome.fazer(x, y)] });
  }
  if (m.encaminhada) {
    const txt = m.encaminhada === 'frequente' ? 'Encaminhada com frequência' : 'Encaminhada';
    const ic = tamHora * 1.15;
    const corEnc = lado === 'eu' && c.horaEu ? c.horaEu : c.hora;
    const b = bloco(ctx, txt, { w: maxInterno - ic - 4 * u, tamanho: tamHora * 1.05, cor: corEnc, italico: true, lh: 1.25, maxLinhas: 1 });
    linhas.push({
      h: Math.max(b.h, ic) + 4 * u, w: ic + 4 * u + b.w,
      fazer: (x, y) => [icone(m.encaminhada === 'frequente' ? 'encaminhado' : 'encaminhar', x, y + (b.h - ic) / 2, ic, corEnc), b.fazer(x + ic + 4 * u, y)],
    });
  }
  if (m.resposta) {
    // a citação leva a cor de quem foi citado (no grupo, a do membro); "eu" vira "Você"
    const deCitado = m.resposta.de === 'eu' ? 'Você' : m.resposta.de;
    const corCitada = m.resposta.de === 'eu' ? (c.citacaoVoce ?? c.barraCitacao)
      : grupo ? corDoRemetente(m.resposta.de, grupo.membros) : c.barraCitacao;
    const rn = bloco(ctx, deCitado, { w: maxInterno - 24 * u, tamanho: tamNome, peso: 700, cor: lado === 'eu' && c.horaEu ? c.textoEu : corCitada, maxLinhas: 1, lh: 1.2 });
    const rt = bloco(ctx, m.resposta.texto ?? '', { w: maxInterno - 24 * u, tamanho: tamHora * 1.2, cor: lado === 'eu' && c.horaEu ? c.horaEu : c.hora, maxLinhas: 2, lh: 1.25 });
    const h = 10 * u + rn.h + 2 * u + rt.h + 10 * u;
    linhas.push({
      h: h + 8 * u, w: Math.max(rn.w, rt.w) + 24 * u,
      fazer: (x, y, iw) => [
        rect(x, y, iw, h, lado === 'eu' ? c.citacaoEu : c.citacaoEle, 10 * u),
        rect(x, y, 6 * u, h, lado === 'eu' && c.horaEu ? c.textoEu : corCitada, 0, { cantos: [10 * u, 0, 0, 10 * u] }),
        rn.fazer(x + 18 * u, y + 10 * u),
        rt.fazer(x + 18 * u, y + 12 * u + rn.h),
      ],
    });
  }

  const hora = horaDe(ctx, m, lado);
  const folgaFixa = linhas.reduce((s, l) => s + l.h, 0);
  const recuo = padH - J;
  const provavelJusto = ['foto', 'localizacao', 'link'].includes(m.tipo);
  const padC = provavelJusto ? J : padH;
  const alturaConteudo = alturaMax === Infinity ? Infinity : alturaMax - 2 * padV - folgaFixa - hora.h;
  const cont = conteudoDaMensagem(ctx, m, lado, { larguraMax: maxBalao - 2 * padC, alturaMax: alturaConteudo, recuo, semente });
  const gapHora = 6 * u;
  const sobre = Boolean(cont.horaSobre);
  const inline = !sobre && cont.ultima !== undefined && padC + cont.ultima + gapHora * 2 + hora.w + padH <= maxBalao;
  const wLinhas = Math.max(0, ...linhas.map(l => l.w));

  let wTotal = Math.max(cont.w + 2 * padC, linhas.length ? wLinhas + 2 * padH : 0, sobre ? 0 : hora.w + 2 * padH);
  if (inline) wTotal = Math.max(wTotal, padC + cont.ultima + gapHora * 2 + hora.w + padH);
  wTotal = Math.min(wTotal, maxBalao);
  const topo = linhas.length ? padV + folgaFixa : (cont.justo ? J : padV);
  const fundo = sobre ? J : padV;
  const hHoraLinha = inline || sobre ? 0 : 2 * u + hora.h;
  const hTotal = topo + cont.h + hHoraLinha + fundo;
  const semBalao = Boolean(cont.semBalao);

  if (semBalao) {
    const pilulaW = hora.w + 20 * u;
    const pilulaH = hora.h + 8 * u;
    const w = Math.max(cont.w, pilulaW);
    return {
      w, h: cont.h + 6 * u + pilulaH, semBalao, cortadas: 0,
      fazer(x, y) {
        const xc = lado === 'eu' ? x + w - cont.w : x;
        const xp = lado === 'eu' ? x + w - pilulaW : x + cont.w - pilulaW;
        return [
          ...cont.fazer(xc, y, cont.w),
          rect(xp, y + cont.h + 6 * u, pilulaW, pilulaH, c.separador, pilulaH / 2, { opacidade: 0.92 }),
          ...hora.fazer(xp + pilulaW - 10 * u, y + cont.h + 10 * u, { cor: c.textoSeparador }),
        ];
      },
    };
  }

  return {
    w: wTotal,
    h: hTotal,
    semBalao,
    cortadas: cont.cortadas ?? 0,
    fazer(x, y) {
      const out = [];
      const cor = lado === 'eu' ? c.balaoEu : c.balaoEle;
      const raio = Math.min(p.raioBalao * u, hTotal / 2);
      const extra = {};
      if (p.cantosDeGrupo) {
        // cantos do lado de quem fala: menores onde a mensagem encosta na vizinha do mesmo grupo
        const menor = Math.min(p.raioMenor * u, raio);
        const cima = continua ? menor : raio;
        const baixo = rabinho ? raio : menor;
        extra.cantos = lado === 'eu' ? [raio, cima, baixo, raio] : [cima, raio, raio, baixo];
      }
      if (c.sombraBalao) extra.sombra = c.sombraBalao;
      out.push(rect(x, y, wTotal, hTotal, cor, raio, extra));
      if (rabinho && p.estiloRabinho !== 'nenhum') out.push(rabinhoDo(p, u, lado, x, y, wTotal, hTotal, raio, cor));
      let yy = y + padV;
      for (const l of linhas) {
        out.push(...l.fazer(x + padH, yy, wTotal - 2 * padH));
        yy += l.h;
      }
      if (!linhas.length) yy = y + topo;
      const iw = wTotal - 2 * padC;
      out.push(...cont.fazer(x + padC, yy, iw));
      const direita = x + wTotal - padH;
      if (sobre) {
        // sem legenda: a hora vai por cima da mídia, numa pílula escura
        const pw = hora.w + 20 * u;
        const ph = hora.h + 8 * u;
        const px = x + wTotal - padC - pw - 10 * u;
        const py = yy + cont.h - ph - 10 * u;
        out.push(rect(px, py, pw, ph, '#000000', ph / 2, { opacidade: 0.42 }));
        out.push(...hora.fazer(px + pw - 10 * u, py + 4 * u, { cor: '#ffffff' }));
      } else if (inline) {
        out.push(...hora.fazer(direita, y + hTotal - padV - hora.h));
      } else {
        out.push(...hora.fazer(direita, yy + cont.h + 2 * u));
      }
      return out;
    },
  };
}

/**
 * O rabinho do balão no canto de baixo, do lado de quem fala. 'gancho' sai fino e reto do canto;
 * 'gota' é a curva cheia que escorre do balão. O desenho cobre o canto arredondado do balão.
 */
function rabinhoDo(p, u, lado, x, y, w, h, raio, cor) {
  const rb = p.rabinho * u;
  const yb = y + h;
  const alto = Math.min(h, Math.max(raio, rb * 2));
  const s = lado === 'eu' ? 1 : -1;
  const borda = lado === 'eu' ? x + w : x; // a lateral do balão do lado do rabinho
  const dentro = borda - s * raio;
  const X = dx => borda + s * dx;
  let d;
  if (p.estiloRabinho === 'gota') {
    d = `M ${dentro} ${yb - alto} L ${X(0)} ${yb - alto} C ${X(0)} ${yb - alto * 0.35} ${X(rb * 0.25)} ${yb - rb * 0.15} ${X(rb)} ${yb}`
      + ` C ${X(rb * 0.35)} ${yb + rb * 0.05} ${X(-rb * 0.25)} ${yb - rb * 0.1} ${X(-rb * 0.6)} ${yb - rb * 0.35}`
      + ` C ${X(-raio * 0.8)} ${yb} ${dentro} ${yb} ${dentro} ${yb} Z`;
  } else {
    d = `M ${dentro} ${yb - alto} L ${X(0)} ${yb - alto} L ${X(0)} ${yb - rb * 0.9} Q ${X(rb * 0.15)} ${yb - rb * 0.25} ${X(rb)} ${yb - rb * 0.05}`
      + ` Q ${X(rb * 1.1)} ${yb} ${X(rb * 0.8)} ${yb} L ${dentro} ${yb} Z`;
  }
  const x0 = Math.min(dentro, X(rb * 1.1));
  const x1 = Math.max(dentro, X(rb * 1.1));
  return { tipo: 'caminho', x: x0, y: yb - alto, w: x1 - x0, h: alto + rb * 0.05, d, preenche: cor };
}

function pilula(ctx, str, { fundo, cor, larguraMax, ic = null }) {
  const { p, u } = ctx;
  const tam = p.tamanhoHora * u * 1.1;
  const tamIc = ic ? tam * 1.05 : 0;
  const gapIc = ic ? 8 * u : 0;
  const b = bloco(ctx, str, { w: larguraMax - 32 * u - tamIc - gapIc, tamanho: tam, cor, align: 'center', lh: 1.3 });
  const w = b.w + tamIc + gapIc + 32 * u;
  const h = b.h + 16 * u;
  return {
    w, h, cortadas: 0, semBalao: true,
    fazer: (xCentro, y) => {
      const x = xCentro - w / 2;
      const out = [rect(x, y, w, h, fundo, Math.min(h / 2, 18 * u))];
      if (ic) out.push(icone(ic, x + 16 * u, y + 8 * u + (tam * 1.3 - tamIc) / 2, tamIc, cor));
      out.push(b.fazer(x + 16 * u + tamIc + gapIc, y + 8 * u));
      return out;
    },
  };
}

/** A linha de baixo do nome no cabeçalho: digitando > online > visto por último > status livre. */
function statusDoContato(dados) {
  const grupo = dados.grupo;
  if (dados.digitando) return grupo ? `${dados.digitando} digitando…` : 'digitando…';
  if (grupo) return (grupo.membros ?? []).map(m => (m.nome === 'eu' ? 'Você' : m.nome)).join(', ');
  const ct = dados.contato;
  if (ct.online) return 'online';
  if (ct.visto) {
    const v = ct.visto.trim();
    return /^\d{1,2}:\d{2}$/.test(v) ? `visto por último às ${v}` : `visto por último ${v}`;
  }
  return ct.status;
}

function cabecalhoConversa(ctx, dados, caixa) {
  const { p, u, c } = ctx;
  const h = p.alturaTopo * u;
  const y0 = caixa.y + ctx.status;
  const out = [rect(caixa.x, y0, caixa.w, h, c.topo)];
  if (c.linhaTopo) out.push(rect(caixa.x, y0 + h - Math.max(1, u), caixa.w, Math.max(1, u), c.linhaTopo));
  const cy = y0 + h / 2;
  const grupo = dados.grupo;
  const nome = grupo?.nome ?? dados.contato.nome;
  let x = caixa.x + 14 * u;
  out.push(icone('seta-esquerda', x, cy - 15 * u, 30 * u, c.textoTopo));
  x += 36 * u;
  if (dados.naoLidas > 0) {
    const txt = dados.naoLidas > 99 ? '99+' : String(dados.naoLidas);
    const d = 30 * u;
    const w = Math.max(d, ctx.larg(txt, 18 * u, 700) + 14 * u);
    out.push(rect(x, cy - d / 2, w, d, c.emblema, d / 2));
    out.push(centrado(bloco(ctx, txt, { w, tamanho: 18 * u, peso: 700, cor: c.textoEmblema, lh: 1.1 }), x, w, cy - 9.5 * u));
    x += w + 8 * u;
  }
  const av = 64 * u;
  const avatar = dados.contato.avatar;
  if (avatar && !grupo) out.push({ tipo: 'imagem', x, y: cy - av / 2, w: av, h: av, src: avatar, raio: av / 2, rotulo: 'avatar', preenche: c.separador });
  else {
    out.push(circulo(x, cy - av / 2, av, c.avatar ?? c.barraCitacao));
    out.push(centrado(bloco(ctx, inicial(nome), { w: av, tamanho: 30 * u, peso: 700, cor: '#ffffff', lh: 1.1 }), x, av, cy - 16 * u));
  }
  x += av + 14 * u;
  const direita = caixa.x + caixa.w - 14 * u;
  const iconesTopo = grupo || dados.contato ? ['mais', 'telefone', 'camera'] : ['mais'];
  let xi = direita;
  for (const nomeIc of iconesTopo) {
    xi -= 40 * u;
    out.push(icone(nomeIc, xi, cy - 14 * u, 28 * u, c.textoTopo));
  }
  const larguraTexto = Math.max(40 * u, xi - 8 * u - x);
  const status = statusDoContato(dados);
  const tn = bloco(ctx, nome, { w: larguraTexto, tamanho: 30 * u, peso: 700, cor: c.textoTopo, maxLinhas: 1, lh: 1.2 });
  const ts = status ? bloco(ctx, status, { w: larguraTexto, tamanho: 22 * u, cor: c.textoTopoSuave, maxLinhas: 1, lh: 1.2 }) : null;
  const hTexto = tn.h + (ts?.h ?? 0);
  out.push(tn.fazer(x, cy - hTexto / 2));
  if (ts) out.push(ts.fazer(x, cy - hTexto / 2 + tn.h));
  return out;
}

function rodapeConversa(ctx, caixa) {
  const { p, u, c } = ctx;
  const h = p.alturaRodape * u;
  const y = caixa.y + caixa.h - h;
  const out = [rect(caixa.x, y, caixa.w, h, c.rodape)];
  const campoH = 68 * u;
  const campoX = caixa.x + 16 * u;
  const campoW = caixa.w - 32 * u - campoH - 12 * u;
  out.push(rect(campoX, y + (h - campoH) / 2, campoW, campoH, c.campo, campoH / 2));
  out.push(bloco(ctx, 'Mensagem', { w: campoW - 120 * u, tamanho: 28 * u, cor: c.textoCampo, maxLinhas: 1, lh: 1.2 }).fazer(campoX + 24 * u, y + h / 2 - 17 * u));
  out.push(icone('clipe', campoX + campoW - 96 * u, y + h / 2 - 14 * u, 28 * u, c.icone));
  out.push(icone('camera', campoX + campoW - 52 * u, y + h / 2 - 14 * u, 28 * u, c.icone));
  const bx = caixa.x + caixa.w - 16 * u - campoH;
  out.push(circulo(bx, y + (h - campoH) / 2, campoH, c.emblema));
  out.push(icone('microfone', bx + campoH * 0.27, y + (h - campoH) / 2 + campoH * 0.27, campoH * 0.46, c.textoEmblema));
  return out;
}

function diagramarConversa(ctx, dados, caixa) {
  const { p, u, c } = ctx;
  const margem = p.margem * u;
  const topo = caixa.y + ctx.status + p.alturaTopo * u;
  const base = caixa.y + caixa.h - p.alturaRodape * u;
  const folgaV = 10 * u;
  const alturaCorpo = base - topo - 2 * folgaV;
  const larguraCorpo = caixa.w - 2 * margem;
  const mensagens = dados.mensagens;
  const sep = dados.separadores !== 'nenhum';

  // 1. itens em ordem: separadores de data, mensagens e (por fim) o "digitando".
  const itens = [];
  let dia = null;
  const ehSistema = m => (m.tipo ?? 'texto') === 'sistema';
  mensagens.forEach((m, i) => {
    if (sep && m.data && m.data !== dia) {
      dia = m.data;
      itens.push({ k: 'sep', texto: m.data });
    }
    const lado = m.de === 'eu' ? 'eu' : 'ele';
    const ant = itens.length ? itens[itens.length - 1] : null;
    const mesmoGrupoAnt = ant?.k === 'msg' && !ehSistema(m) && !ehSistema(mensagens[ant.i]) && mensagens[ant.i].de === m.de;
    itens.push({ k: 'msg', i, m, lado, continua: mesmoGrupoAnt });
  });
  itens.forEach((it, idx) => {
    if (it.k !== 'msg') return;
    const prox = itens[idx + 1];
    it.ultimo = !(prox?.k === 'msg' && prox.continua);
  });
  if (dados.digitando) itens.push({ k: 'digitando', lado: 'ele', continua: false });

  // 2. cada item vira um bloco com altura; a altura máxima de um item é a do corpo inteiro.
  const emGrupo = Boolean(dados.grupo);
  const pronto = itens.map(it => {
    if (it.k === 'sep') {
      const pl = pilula(ctx, it.texto, { fundo: c.separador, cor: c.textoSeparador, larguraMax: larguraCorpo });
      return { ...it, ...pl, centro: true };
    }
    if (it.k === 'digitando') {
      const w = 96 * u;
      const h = 62 * u;
      return {
        ...it, w, h, cortadas: 0,
        fazer: (x, y) => [
          rect(x, y, w, h, c.balaoEle, h / 2),
          // os três pontos parados no meio do pulo: um cheio, dois sumindo
          ...[0, 1, 2].map(n => rect(x + w / 2 - 22 * u + n * 22 * u - 6 * u, y + h / 2 - 6 * u - (n === 0 ? 3 * u : 0), 12 * u, 12 * u, c.hora, 6 * u, { opacidade: [0.95, 0.6, 0.35][n] })),
        ],
      };
    }
    if (ehSistema(it.m)) {
      const pl = pilula(ctx, it.m.texto, { fundo: c.sistema, cor: c.textoSistema, larguraMax: larguraCorpo * 0.9, ic: iconeDoSistema(it.m.texto) });
      return { ...it, ...pl, centro: true };
    }
    const b = balao(ctx, it.m, {
      lado: it.lado,
      nomeVisivel: emGrupo && it.lado === 'ele' && !it.continua,
      rabinho: it.ultimo,
      continua: it.continua,
      larguraCorpo,
      alturaMax: alturaCorpo,
      semente: sementeDe(`${it.i}|${it.m.de}|${it.m.hora}|${it.m.duracao ?? ''}|${it.m.texto ?? ''}`),
    });
    return { ...it, ...b };
  });

  // 3. do fim para o começo, enquanto couber (a tela é um print rolado até o fim).
  const folga = it => (it.k === 'sep' || it.centro ? 14 * u : it.continua ? p.folga * u : p.folgaGrupo * u);
  let usado = 0;
  let primeiro = pronto.length;
  for (let i = pronto.length - 1; i >= 0; i--) {
    const it = pronto[i];
    const gapAbaixo = i < pronto.length - 1 ? folga(pronto[i + 1]) : 0;
    const custo = it.h + gapAbaixo;
    if (usado + custo > alturaCorpo + 1e-6 && primeiro < pronto.length) break;
    usado += custo;
    primeiro = i;
  }
  const cortadas = pronto.slice(0, primeiro).filter(it => it.k === 'msg').length;
  // num print rolado, a mensagem de cima aparece pela metade sob o cabeçalho (ela segue contada em `cortadas`)
  let inicio = primeiro;
  if (primeiro > 0 && primeiro < pronto.length) {
    const it = pronto[primeiro - 1];
    const yTopo = base - folgaV - usado - folga(pronto[primeiro]) - it.h;
    if (yTopo >= caixa.y) inicio = primeiro - 1;
  }
  const mostrados = pronto.slice(inicio);
  // um separador de data que sobrou sozinho no alto não mostra nada: tira
  while (mostrados.length && mostrados[0].k === 'sep' && mostrados.length === 1) mostrados.shift();
  if (inicio < primeiro && mostrados.length > 1 && mostrados[0].k === 'sep') mostrados.shift();

  // 4. posiciona de baixo para cima.
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo, 0, p.papelDeParede ? { padrao: p.papelDeParede, corPadrao: c.padrao } : {})];
  let y = base - folgaV;
  const colocados = [];
  for (let i = mostrados.length - 1; i >= 0; i--) {
    const it = mostrados[i];
    if (i < mostrados.length - 1) y -= folga(mostrados[i + 1]);
    y -= it.h;
    colocados.push({ it, y });
  }
  for (const { it, y: yy } of colocados.reverse()) {
    const x = it.centro ? caixa.x + caixa.w / 2
      : it.lado === 'eu' ? caixa.x + caixa.w - margem - it.w
        : caixa.x + margem + (p.rabinho * u);
    prims.push(...it.fazer(x, yy));
  }
  prims.push(...cabecalhoConversa(ctx, dados, caixa));
  prims.push(...rodapeConversa(ctx, caixa));
  const ultimaHora = [...mensagens].reverse().find(m => m.hora)?.hora;
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(ultimaHora), c.statusFundo ?? c.topo, c.statusTexto ?? c.textoTopo));
  return { primitivas: prims, alturaUsada: caixa.h, cortadas, suportado: true };
}

// ── E-mail (leitura) ─────────────────────────────────────────────────────────

function diagramarEmailLeitura(ctx, dados, caixa) {
  const { p, u, c } = ctx;
  const margem = p.margem * u;
  const larg = caixa.w - 2 * margem;
  const fim = caixa.y + caixa.h;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const corpoPrims = [];
  let cortadas = 0;
  let y = caixa.y + ctx.status + p.alturaTopo * u;
  const x0 = caixa.x + margem;
  let cheio = false;

  const cabe = h => y + h <= fim - margem / 2 + 1e-6;

  // faixa de aviso (spam, phishing, externo)
  const aviso = (txt, fundo, cor, ic) => {
    const tam = 24 * u;
    const b = bloco(ctx, txt, { w: larg - 2 * 18 * u - tam - 10 * u, tamanho: tam, cor, maxLinhas: 3, lh: 1.3 });
    const h = Math.max(b.h, tam) + 24 * u;
    if (!cabe(h)) { cheio = true; cortadas += 1; return; }
    corpoPrims.push(rect(x0, y, larg, h, fundo, 10 * u), icone(ic, x0 + 18 * u, y + (h - tam) / 2, tam, cor), b.fazer(x0 + 18 * u + tam + 10 * u, y + (h - b.h) / 2));
    y += h + 14 * u;
  };
  if (dados.rotulo === 'phishing') aviso('Esta mensagem parece ser uma tentativa de phishing. Não clique em links nem abra anexos.', c.perigo, c.textoPerigo, 'bloqueado');
  else if (dados.rotulo === 'spam') aviso('Esta mensagem foi marcada como spam.', c.aviso, c.textoAviso, 'bloqueado');

  // assunto
  const assunto = bloco(ctx, dados.assunto, { w: larg, tamanho: p.tamanhoAssunto * u, peso: 700, cor: c.texto, maxLinhas: 3, lh: 1.25 });
  if (cabe(assunto.h)) { corpoPrims.push(assunto.fazer(x0, y)); y += assunto.h + 20 * u; } else { cheio = true; cortadas += 1; }

  // remetente
  if (!cheio) {
    const av = 68 * u;
    const dataB = dados.data ? bloco(ctx, dados.data, { w: larg * 0.4, tamanho: p.tamanhoPequeno * u, cor: c.suave, align: 'right', maxLinhas: 2, lh: 1.25 }) : null;
    const wTexto = larg - av - 16 * u - (dataB ? dataB.w + 12 * u : 0);
    const nome = bloco(ctx, dados.de.nome, { w: wTexto, tamanho: p.tamanho * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const end = dados.de.endereco ? bloco(ctx, dados.de.endereco, { w: wTexto, tamanho: p.tamanhoPequeno * u, cor: c.suave, maxLinhas: 1, lh: 1.25 }) : null;
    const hTexto = nome.h + (end?.h ?? 0);
    const h = Math.max(av, hTexto);
    if (cabe(h)) {
      if (dados.de.avatar) corpoPrims.push({ tipo: 'imagem', x: x0, y, w: av, h: av, src: dados.de.avatar, raio: av / 2, rotulo: 'avatar', preenche: c.anexo });
      else {
        corpoPrims.push(circulo(x0, y, av, c.avatar));
        corpoPrims.push(centrado(bloco(ctx, inicial(dados.de.nome), { w: av, tamanho: 32 * u, peso: 700, cor: c.textoAvatar, lh: 1.1 }), x0, av, y + av / 2 - 17 * u));
      }
      const tx = x0 + av + 16 * u;
      const ty = y + (h - hTexto) / 2;
      corpoPrims.push(nome.fazer(tx, ty));
      if (end) corpoPrims.push(end.fazer(tx, ty + nome.h));
      if (dataB) corpoPrims.push(dataB.fazer(x0 + larg - dataB.w, ty));
      y += h + 10 * u;
    } else { cheio = true; cortadas += 1; }

    const dest = [];
    if (dados.para.length) dest.push(`para ${dados.para.join(', ')}`);
    if (dados.cc.length) dest.push(`cc: ${dados.cc.join(', ')}`);
    if (!cheio && dest.length) {
      const b = bloco(ctx, dest.join('  ·  '), { w: larg, tamanho: p.tamanhoPequeno * u, cor: c.suave, maxLinhas: 2, lh: 1.3 });
      if (cabe(b.h)) { corpoPrims.push(b.fazer(x0, y)); y += b.h + 14 * u; } else { cheio = true; cortadas += 1; }
    }
    if (!cheio && dados.externo) aviso('Este remetente é externo à sua organização.', c.aviso, c.textoAviso, 'cadeado');
    if (!cheio) {
      corpoPrims.push(rect(x0, y, larg, Math.max(1, u), c.linha));
      y += 18 * u;
    }
  }

  // corpo, linha de origem por linha de origem; citações com `>` ganham recuo e barra
  if (!cheio && dados.corpo) {
    const fonte = p.tamanho * u;
    const origem = String(dados.corpo).split(/\r\n|\r|\n/);
    for (let i = 0; i < origem.length; i++) {
      const bruta = origem[i];
      const m = /^(\s*>)+/.exec(bruta);
      const nivel = m ? (m[0].match(/>/g) ?? []).length : 0;
      const txt = (nivel ? bruta.slice(m[0].length) : bruta).trim();
      if (!txt) { y += fonte * p.alturaLinha * 0.55; continue; }
      const recuo = nivel * 26 * u;
      const b = bloco(ctx, txt, { w: larg - recuo, tamanho: fonte, cor: nivel ? c.citacao : c.texto, lh: p.alturaLinha });
      const livre = fim - margem / 2 - y;
      if (b.h <= livre + 1e-6) {
        corpoPrims.push(b.fazer(x0 + recuo, y));
        for (let k = 0; k < nivel; k++) corpoPrims.push(rect(x0 + k * 26 * u + 4 * u, y, 4 * u, b.h, c.barraCitacao, 2 * u));
        y += b.h;
      } else {
        const n = linhasQueCabem(livre, fonte, p.alturaLinha);
        if (n >= 1) {
          const parcial = bloco(ctx, txt, { w: larg - recuo, tamanho: fonte, cor: nivel ? c.citacao : c.texto, lh: p.alturaLinha, maxLinhas: n });
          corpoPrims.push(parcial.fazer(x0 + recuo, y));
          for (let k = 0; k < nivel; k++) corpoPrims.push(rect(x0 + k * 26 * u + 4 * u, y, 4 * u, parcial.h, c.barraCitacao, 2 * u));
          y += parcial.h;
          cortadas += parcial.cortadas;
        } else cortadas += b.linhas;
        cortadas += origem.slice(i + 1).filter(s => s.replace(/^(\s*>)+/, '').trim()).length;
        cheio = true;
        break;
      }
    }
    if (!cheio) y += 16 * u;
  }

  // anexos
  if (!cheio && dados.anexos.length) {
    const h = 76 * u;
    for (let i = 0; i < dados.anexos.length; i++) {
      if (!cabe(h)) { cortadas += dados.anexos.length - i; cheio = true; break; }
      const a = dados.anexos[i];
      const ic = 34 * u;
      corpoPrims.push(rect(x0, y, larg, h, c.anexo, 12 * u));
      corpoPrims.push(icone('documento', x0 + 18 * u, y + (h - ic) / 2, ic, c.icone));
      const tam = a.tamanho ? bloco(ctx, a.tamanho, { w: larg * 0.25, tamanho: p.tamanhoPequeno * u, cor: c.suave, align: 'right', maxLinhas: 1, lh: 1.2 }) : null;
      const nome = bloco(ctx, a.nome, { w: larg - 18 * u - ic - 14 * u - (tam ? tam.w + 28 * u : 18 * u), tamanho: p.tamanho * u * 0.9, cor: c.texto, maxLinhas: 1, lh: 1.25 });
      corpoPrims.push(nome.fazer(x0 + 18 * u + ic + 14 * u, y + (h - nome.h) / 2));
      if (tam) corpoPrims.push(tam.fazer(x0 + larg - 18 * u - tam.w, y + (h - tam.h) / 2));
      y += h + 10 * u;
    }
  }

  // barra do topo por cima
  const topoH = p.alturaTopo * u;
  const yT = caixa.y + ctx.status;
  const barra = [
    rect(caixa.x, yT, caixa.w, topoH, c.topo),
    rect(caixa.x, yT + topoH - Math.max(1, u), caixa.w, Math.max(1, u), c.linha),
    icone('seta-esquerda', caixa.x + 20 * u, yT + topoH / 2 - 15 * u, 30 * u, c.textoTopo),
    icone('mais', caixa.x + caixa.w - 54 * u, yT + topoH / 2 - 14 * u, 28 * u, c.textoTopo),
    icone('lixeira', caixa.x + caixa.w - 108 * u, yT + topoH / 2 - 14 * u, 28 * u, c.textoTopo),
  ];
  if (dados.pasta) barra.push(bloco(ctx, dados.pasta, { w: caixa.w - 220 * u, tamanho: 28 * u, cor: c.textoTopo, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + 70 * u, yT + topoH / 2 - 17 * u));
  prims.push(...corpoPrims, ...barra, ...barraStatus(ctx, caixa, horaDoPrint(dados.data), c.topo, c.textoTopo));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, y - caixa.y), cortadas, suportado: true };
}

// ── Post ─────────────────────────────────────────────────────────────────────

function diagramarPost(ctx, dados, caixa) {
  const { p, u, c } = ctx;
  const margem = p.margem * u;
  const larg = caixa.w - 2 * margem;
  const x0 = caixa.x + margem;
  const fim = caixa.y + caixa.h;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const topoH = p.alturaTopo * u;
  const corpo = [];
  let y = caixa.y + ctx.status + topoH + 16 * u;
  let cortadas = 0;

  // autor
  const av = 72 * u;
  const aut = dados.autor;
  const wTexto = larg - av - 16 * u - 44 * u;
  const nome = bloco(ctx, aut.nome, { w: wTexto - (aut.verificado ? 34 * u : 0), tamanho: p.tamanhoNome * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  const sub = [aut.usuario ? `@${aut.usuario.replace(/^@/, '')}` : '', dados.local].filter(Boolean).join(' · ');
  const subB = sub ? bloco(ctx, sub, { w: wTexto, tamanho: p.tamanhoPequeno * u, cor: c.suave, maxLinhas: 1, lh: 1.25 }) : null;
  const hTexto = nome.h + (subB?.h ?? 0);
  if (aut.avatar) corpo.push({ tipo: 'imagem', x: x0, y, w: av, h: av, src: aut.avatar, raio: av / 2, rotulo: 'avatar', preenche: c.foto });
  else {
    corpo.push(circulo(x0, y, av, c.avatar));
    corpo.push(centrado(bloco(ctx, inicial(aut.nome), { w: av, tamanho: 32 * u, peso: 700, cor: c.textoAvatar, lh: 1.1 }), x0, av, y + av / 2 - 17 * u));
  }
  const tx = x0 + av + 16 * u;
  const ty = y + (av - hTexto) / 2;
  corpo.push(nome.fazer(tx, ty));
  if (aut.verificado) corpo.push(icone('verificado', tx + nome.w + 8 * u, ty + (nome.h - 26 * u) / 2, 26 * u, c.destaque));
  if (subB) corpo.push(subB.fazer(tx, ty + nome.h));
  corpo.push(icone('mais', x0 + larg - 36 * u, y + av / 2 - 14 * u, 28 * u, c.icone));
  y += av + 16 * u;

  // o que vem depois do texto e da imagem tem altura fixa
  const acoesH = 56 * u;
  const stats = [];
  if (dados.curtidas !== undefined) stats.push(`${formataNumero(dados.curtidas)} curtidas`);
  const linhaStats = [];
  if (dados.comentarios !== undefined) linhaStats.push(`${formataNumero(dados.comentarios)} comentários`);
  if (dados.compartilhamentos !== undefined) linhaStats.push(`${formataNumero(dados.compartilhamentos)} compartilhamentos`);
  const curt = stats.length ? bloco(ctx, stats[0], { w: larg, tamanho: p.tamanho * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.3 }) : null;
  const com = linhaStats.length ? bloco(ctx, linhaStats.join(' · '), { w: larg, tamanho: p.tamanhoPequeno * u, cor: c.suave, maxLinhas: 1, lh: 1.3 }) : null;
  const dat = dados.data ? bloco(ctx, dados.data, { w: larg, tamanho: p.tamanhoPequeno * u, cor: c.suave, maxLinhas: 1, lh: 1.3 }) : null;
  const reservado = acoesH + (curt ? curt.h + 6 * u : 0) + (com ? com.h + 6 * u : 0) + (dat ? dat.h + 6 * u : 0) + 12 * u;
  const imgMin = dados.imagem ? larg * 0.45 : 0;

  const xFoto = p.fotoSangrada ? caixa.x : x0;
  const wFoto = p.fotoSangrada ? caixa.w : larg;
  const raioFoto = (p.raioFoto ?? 0) * u;
  const acoes = () => {
    const ic = 40 * u;
    ['coracao', 'comentario', 'compartilhar'].forEach((nomeIc, i) => corpo.push(icone(nomeIc, x0 + i * (ic + 28 * u), y + (acoesH - ic) / 2, ic, c.icone)));
    y += acoesH;
  };
  const empilha = bs => {
    for (const b of bs) {
      if (!b) continue;
      corpo.push(b.fazer(x0, y));
      y += b.h + 6 * u;
    }
  };

  if (p.legendaDepois) {
    // rede de fotos: a foto vem logo depois do autor; a legenda, depois das curtidas
    const tam = p.tamanho * u;
    const leg = dados.texto ? bloco(ctx, dados.texto, { w: larg, tamanho: tam, cor: c.texto }) : null;
    const minLeg = leg ? Math.min(leg.h, 2 * tam * p.alturaLinha) + 6 * u : 0;
    if (dados.imagem) {
      const livre = fim - margem / 2 - y - reservado - minLeg;
      const h = Math.max(0, Math.min(wFoto, livre));
      if (h > 0) {
        corpo.push({ tipo: 'imagem', x: xFoto, y, w: wFoto, h, src: dados.imagem, raio: raioFoto, rotulo: 'foto', preenche: c.foto });
        y += h + 8 * u;
      }
    }
    if (y + reservado <= fim - margem / 2 + 1e-6) {
      acoes();
      empilha([curt]);
      if (leg) {
        const livre = fim - margem / 2 - y - (com ? com.h + 6 * u : 0) - (dat ? dat.h + 6 * u : 0);
        const n = Math.max(1, linhasQueCabem(livre, tam, p.alturaLinha));
        const b = bloco(ctx, dados.texto, { w: larg, tamanho: tam, cor: c.texto, maxLinhas: n });
        corpo.push(b.fazer(x0, y));
        cortadas += b.cortadas;
        y += b.h + 6 * u;
      }
      empilha([com, dat]);
    } else {
      cortadas += [curt, com, dat].filter(Boolean).length + (leg ? leg.linhas : 0);
    }
  } else {
    // texto (corta o que não couber)
    if (dados.texto) {
      const livre = fim - margem / 2 - y - reservado - imgMin - (dados.imagem ? 14 * u : 0);
      const tam = p.tamanho * u;
      const n = Math.max(1, linhasQueCabem(livre, tam, p.alturaLinha));
      const b = bloco(ctx, dados.texto, { w: larg, tamanho: tam, cor: c.texto, maxLinhas: n });
      corpo.push(b.fazer(x0, y));
      cortadas += b.cortadas;
      y += b.h + 14 * u;
    }
    // imagem (quadrada; encolhe se não couber)
    if (dados.imagem) {
      const livre = fim - margem / 2 - y - reservado;
      const h = Math.max(0, Math.min(wFoto, livre));
      if (h > 0) {
        corpo.push({ tipo: 'imagem', x: xFoto, y, w: wFoto, h, src: dados.imagem, raio: raioFoto, rotulo: 'foto', preenche: c.foto });
        y += h + 12 * u;
      }
    }
    // ações e contadores
    if (y + reservado <= fim - margem / 2 + 1e-6) {
      acoes();
      empilha([curt, com, dat]);
    } else {
      cortadas += [curt, com, dat].filter(Boolean).length;
    }
  }

  const yT = caixa.y + ctx.status;
  prims.push(...corpo,
    rect(caixa.x, yT, caixa.w, topoH, c.topo),
    rect(caixa.x, yT + topoH - Math.max(1, u), caixa.w, Math.max(1, u), c.linha),
    icone('seta-esquerda', caixa.x + 20 * u, yT + topoH / 2 - 15 * u, 30 * u, c.textoTopo),
    centrado(bloco(ctx, p.tituloTopo ?? 'Publicação', { w: caixa.w - 160 * u, tamanho: 32 * u, peso: 700, cor: c.textoTopo, maxLinhas: 1, lh: 1.2 }), caixa.x + 80 * u, caixa.w - 160 * u, yT + topoH / 2 - 19 * u),
    ...barraStatus(ctx, caixa, horaDoPrint(dados.data), c.topo, c.textoTopo));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, y - caixa.y), cortadas, suportado: true };
}

// ── Entrada ──────────────────────────────────────────────────────────────────

const DIAGRAMADORES = {
  conversa: diagramarConversa,
  'email-leitura': diagramarEmailLeitura,
  post: diagramarPost,
};

/**
 * Diagrama a tela (validada e normalizada aqui) dentro de `caixa = { x, y, w, h }`.
 * Os tipos sem diagramação ainda (T5 a T8) devolvem só o fundo, com `suportado: false`.
 */
export function diagramarTela(tela, caixa, medir = medirPadrao) {
  const t = normalizarTela(tela);
  const cx = { x: caixa.x ?? 0, y: caixa.y ?? 0, w: caixa.w, h: caixa.h };
  if (!(cx.w > 0) || !(cx.h > 0)) throw new Error('A caixa da tela precisa de largura e altura positivas.');
  const ctx = criarContexto(t, cx, medir);
  const fazer = DIAGRAMADORES[t.tipo];
  if (!fazer) {
    return { primitivas: [rect(cx.x, cx.y, cx.w, cx.h, ctx.c.fundo)], alturaUsada: 0, cortadas: 0, suportado: false };
  }
  return fazer(ctx, t.dados, cx);
}
