/**
 * Telas da web (T8): a notícia num portal, a página de resultados de um buscador, o histórico do navegador
 * e o tópico de um fórum dos anos 2000. Todos os sites são fictícios; a moldura é a do Navegador da casa.
 *
 * Dois formatos, pela largura (ou por `dados.formato`): celular (barra de status e endereço em pílula) e
 * desktop (abas, barra de ferramentas e a página centrada, tudo a 72%, como uma janela vista a 1×).
 * Tudo lê de cima para baixo: o que não cabe entra em `cortadas` (linhas e itens).
 */
import {
  inicial, rect, icone, circulo, bloco, centrado, barraStatus, horaDoPrint, formataNumero, sementeDe, sorteio, fluxo, comTermo,
} from './base.js';
import { corDaMarca, corDoRemetente, FONTE_TITULO, FONTE_SERIFA } from './peles.js';

/** A partir desta largura (em pt da tela, já descontada a escala) o `auto` vira desktop. */
export const LARGURA_WEB_DESKTOP = 1000;
const K_DESKTOP = 0.72;

/** Mistura a cor com branco: no tema escuro, a marca precisa clarear para ser lida sobre o fundo. */
export function clarear(hex, k) {
  const n = parseInt(String(hex).slice(1), 16);
  const ch = s => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * k);
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')}`;
}
const marcaNoTema = (ctx, cor) => (ctx.tela.tema === 'escuro' ? clarear(cor, 0.38) : cor);

const linha = (ctx, x, y, w, cor, esp = 1) => rect(x, y, w, Math.max(1, esp * ctx.u), cor);

function formatoDe(ctx, dados, caixa) {
  if (dados.formato === 'celular' || dados.formato === 'desktop') return dados.formato;
  return caixa.w / ctx.u >= LARGURA_WEB_DESKTOP ? 'desktop' : 'celular';
}

/** O contexto do desktop: tudo a 72% e sem a barra de status do aparelho. */
const noDesktop = ctx => ({ ...ctx, u: ctx.u * K_DESKTOP, status: 0 });

/** `https://www.folha.com/a/b?x` → `{ host: 'folha.com', caminho: ['a', 'b'] }`. */
export function partesDaUrl(url) {
  const s = String(url ?? '').trim().replace(/^[a-z]+:\/\//i, '');
  const [hostCru, ...resto] = s.split('/');
  const host = hostCru.replace(/^www\./i, '');
  const caminho = resto.join('/').split(/[?#]/)[0].split('/').filter(Boolean);
  return { host, caminho };
}

/** Nome do site a partir do domínio: `folhadavila.com.br` → `Folhadavila`. */
const nomeDoSite = host => {
  const base = String(host ?? '').split('.')[0] ?? '';
  return base ? base[0].toUpperCase() + base.slice(1) : '';
};

/** O "favicon" de um site fictício: um círculo na cor do domínio com a inicial. */
function favicon(ctx, host, x, y, d) {
  const cor = corDaMarca(host);
  return [circulo(x, y, d, cor), centrado(bloco(ctx, inicial(nomeDoSite(host) || '?'), { w: d, tamanho: d * 0.56, peso: 700, cor: '#ffffff', lh: 1.1 }), x, d, y + (d - d * 0.56 * 1.1) / 2)];
}

// ── Moldura do navegador ─────────────────────────────────────────────────────

/** Celular: barra de status e o endereço numa pílula, com o contador de abas e o menu. */
function molduraCelular(ctx, caixa, { url, hora, abas = 3 }) {
  const { u, c } = ctx;
  const h = 104 * u;
  const y0 = caixa.y + ctx.status;
  const prims = [rect(caixa.x, caixa.y, caixa.w, ctx.status + h, c.topo)];
  prims.push(...barraStatus(ctx, caixa, hora, c.topo, c.textoTopo));
  const pillH = 68 * u;
  const px = caixa.x + 20 * u;
  const pw = caixa.w - 20 * u - 132 * u;
  const py = y0 + (h - pillH) / 2;
  prims.push(rect(px, py, pw, pillH, c.campo, pillH / 2));
  prims.push(icone('cadeado', px + 22 * u, py + (pillH - 26 * u) / 2, 26 * u, c.icone));
  const { host } = partesDaUrl(url);
  const end = bloco(ctx, host || 'nova guia', { w: pw - 80 * u, tamanho: 27 * u, cor: c.textoBarra, maxLinhas: 1, lh: 1.2 });
  prims.push(end.fazer(px + 62 * u, py + (pillH - end.h) / 2));
  const q = 38 * u;
  const qx = px + pw + 26 * u;
  const qy = y0 + (h - q) / 2;
  prims.push(rect(qx, qy, q, q, null, 8 * u, { traco: c.icone, larguraTraco: 3 }));
  prims.push(centrado(bloco(ctx, String(abas), { w: q, tamanho: 21 * u, peso: 700, cor: c.icone, lh: 1.1 }), qx, q, qy + (q - 23 * u) / 2));
  prims.push(icone('mais', caixa.x + caixa.w - 50 * u, y0 + (h - 34 * u) / 2, 34 * u, c.icone));
  prims.push(linha(ctx, caixa.x, y0 + h - Math.max(1, u), caixa.w, c.linha));
  return { h: ctx.status + h, prims };
}

/** Desktop: a faixa de abas (uma ativa), os botões da janela, a barra com endereço completo e estrela. */
function molduraDesktop(ctx, caixa, { url, titulo }) {
  const { u, c } = ctx;
  const abasH = 58 * u;
  const barraH = 64 * u;
  const prims = [rect(caixa.x, caixa.y, caixa.w, abasH, c.abas)];
  const { host, caminho } = partesDaUrl(url);
  // aba ativa
  const aw = Math.min(500 * u, caixa.w * 0.3);
  const ax = caixa.x + 14 * u;
  const ay = caixa.y + 10 * u;
  prims.push(rect(ax, ay, aw, abasH - 10 * u, c.abaAtiva, 0, { cantos: [14 * u, 14 * u, 0, 0] }));
  prims.push(...favicon(ctx, host || 'nova', ax + 18 * u, ay + (abasH - 10 * u - 24 * u) / 2, 24 * u));
  const tt = bloco(ctx, titulo || host || 'Nova guia', { w: aw - 100 * u, tamanho: 21 * u, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(tt.fazer(ax + 54 * u, ay + (abasH - 10 * u - tt.h) / 2));
  prims.push(icone('fechar', ax + aw - 36 * u, ay + (abasH - 10 * u - 18 * u) / 2, 18 * u, c.icone));
  // uma aba de trás e o "+"
  const bx = ax + aw + 6 * u;
  const bw = Math.min(260 * u, caixa.w * 0.16);
  if (bx + bw + 200 * u < caixa.x + caixa.w) {
    prims.push(rect(bx + bw, ay + 12 * u, Math.max(1, u * 1.5), abasH - 34 * u, c.linha));
    const nb = bloco(ctx, 'Nova guia', { w: bw - 60 * u, tamanho: 21 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    prims.push(icone('globo', bx + 16 * u, ay + (abasH - 10 * u - 22 * u) / 2, 22 * u, c.suave));
    prims.push(nb.fazer(bx + 48 * u, ay + (abasH - 10 * u - nb.h) / 2));
    prims.push(icone('adicionar', bx + bw + 14 * u, ay + (abasH - 10 * u - 24 * u) / 2, 24 * u, c.icone));
  }
  // botões da janela
  ['fechar', 'maximizar', 'minimizar'].forEach((nome, i) => {
    prims.push(icone(nome, caixa.x + caixa.w - (40 + i * 66) * u, caixa.y + (abasH - 22 * u) / 2, 22 * u, c.icone));
  });
  // barra de ferramentas
  const by = caixa.y + abasH;
  prims.push(rect(caixa.x, by, caixa.w, barraH, c.abaAtiva));
  const ic = 26 * u;
  [['seta-esquerda', c.icone], ['seta-direita', c.linha], ['recarregar', c.icone]].forEach(([nome, cor], i) => {
    prims.push(icone(nome, caixa.x + (22 + i * 50) * u, by + (barraH - ic) / 2, ic, cor));
  });
  const ox = caixa.x + 176 * u;
  const ow = caixa.w - 176 * u - 90 * u;
  const oh = 44 * u;
  const oy = by + (barraH - oh) / 2;
  prims.push(rect(ox, oy, ow, oh, c.campo, oh / 2));
  prims.push(icone('cadeado', ox + 18 * u, oy + (oh - 20 * u) / 2, 20 * u, c.icone));
  const hb = bloco(ctx, host || 'nova guia', { w: ow * 0.6, tamanho: 22 * u, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(hb.fazer(ox + 50 * u, oy + (oh - hb.h) / 2));
  if (caminho.length) {
    const resto = bloco(ctx, `/${caminho.join('/')}`, { w: Math.max(0, ow - 120 * u - hb.w), tamanho: 22 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    prims.push(resto.fazer(ox + 50 * u + hb.w, oy + (oh - hb.h) / 2));
  }
  prims.push(icone('estrela', ox + ow - 40 * u, oy + (oh - 22 * u) / 2, 22 * u, c.icone));
  prims.push(icone('mais', caixa.x + caixa.w - 56 * u, by + (barraH - ic) / 2, ic, c.icone));
  prims.push(linha(ctx, caixa.x, by + barraH - Math.max(1, u), caixa.w, c.linha));
  return { h: abasH + barraH, prims };
}

function moldura(ctx, formato, caixa, opcoes) {
  return formato === 'desktop' ? molduraDesktop(ctx, caixa, opcoes) : molduraCelular(ctx, caixa, opcoes);
}

/** A faixa de cookies, por cima de tudo, no pé da janela. */
function faixaCookies(ctx, formato, caixa, marca) {
  const { u, c } = ctx;
  const txt = 'Usamos cookies e tecnologias semelhantes para personalizar anúncios e melhorar a sua experiência. Ao continuar navegando, você concorda com a nossa Política de Privacidade.';
  const botao = (rotulo, cheio) => {
    const b = bloco(ctx, rotulo, { w: 400 * u, tamanho: 23 * u, peso: 700, cor: cheio ? '#ffffff' : marca, maxLinhas: 1, lh: 1.2 });
    const w = b.w + 56 * u;
    const h = 60 * u;
    return { w, h, fazer: (x, y) => [rect(x, y, w, h, cheio ? marca : null, 8 * u, cheio ? {} : { traco: marca, larguraTraco: 2 }), b.fazer(x + 28 * u, y + (h - b.h) / 2)] };
  };
  const ok = botao('Aceitar', true);
  const cfg = botao('Configurar', false);
  const m = 32 * u;
  if (formato === 'desktop') {
    const wt = caixa.w - 2 * m - ok.w - cfg.w - 60 * u;
    const t = bloco(ctx, txt, { w: Math.min(wt, 1200 * u), tamanho: 21 * u, cor: c.textoCookies, maxLinhas: 3, lh: 1.4 });
    const h = Math.max(t.h, ok.h) + 2 * 26 * u;
    const y = caixa.y + caixa.h - h;
    return [
      rect(caixa.x, y - 3 * u, caixa.w, 3 * u, c.sombra),
      rect(caixa.x, y, caixa.w, h, c.cookies),
      t.fazer(caixa.x + m, y + (h - t.h) / 2),
      ...cfg.fazer(caixa.x + caixa.w - m - ok.w - 16 * u - cfg.w, y + (h - ok.h) / 2),
      ...ok.fazer(caixa.x + caixa.w - m - ok.w, y + (h - ok.h) / 2),
    ];
  }
  const t = bloco(ctx, txt, { w: caixa.w - 2 * m, tamanho: 22 * u, cor: c.textoCookies, maxLinhas: 5, lh: 1.4 });
  const h = 28 * u + t.h + 24 * u + ok.h + 40 * u;
  const y = caixa.y + caixa.h - h;
  return [
    rect(caixa.x, y - 3 * u, caixa.w, 3 * u + 24 * u, c.sombra, 24 * u),
    rect(caixa.x, y, caixa.w, h, c.cookies, 0, { cantos: [24 * u, 24 * u, 0, 0] }),
    t.fazer(caixa.x + m, y + 28 * u),
    ...cfg.fazer(caixa.x + m, y + 28 * u + t.h + 24 * u),
    ...ok.fazer(caixa.x + caixa.w - m - ok.w, y + 28 * u + t.h + 24 * u),
  ];
}

// ── Notícia ──────────────────────────────────────────────────────────────────

const SECOES = ['Últimas', 'Cidade', 'Polícia', 'Política', 'Economia', 'Esportes', 'Cultura'];

/** Anúncios fictícios da lateral (o sorteio é pela manchete): o tempero de um portal de cidade pequena. */
const ANUNCIOS = [
  { titulo: 'Crédito na hora', texto: 'Aposentado e pensionista: dinheiro na conta hoje, sem consulta.', botao: 'Simular', cor: '#1f6b3a' },
  { titulo: 'Madame Zuleide', texto: 'Trago a pessoa amada em 3 dias. Jogo de búzios e tarô. Sigilo absoluto.', botao: 'Chamar agora', cor: '#6b2c91' },
  { titulo: 'Lotes no Recanto do Lago', texto: 'Condomínio fechado a 15 min do centro. Entrada facilitada.', botao: 'Quero visitar', cor: '#0b5d91' },
  { titulo: 'Funerária Bom Descanso', texto: 'Plano familiar a partir de R$ 29,90. Atendimento 24 horas.', botao: 'Conhecer planos', cor: '#3c3c3c' },
  { titulo: 'Seguro Vila Segura', texto: 'Alarme monitorado com câmera e ronda noturna. Instalação grátis.', botao: 'Peça um orçamento', cor: '#b8580a' },
];

function anuncio(ctx, semente) {
  const an = ANUNCIOS[sementeDe(semente) % ANUNCIOS.length];
  return ctx.tela.tema === 'escuro' ? { ...an, cor: clarear(an.cor, 0.25) } : an;
}

/** Altura que o anúncio pede numa largura (título, texto e botão, sem sobra). */
function alturaAnuncio(ctx, w, an) {
  const { u } = ctx;
  const pad = 26 * u;
  const rot = 15 * u * 1.2 + 8 * u;
  const t = bloco(ctx, an.titulo, { w: w - 2 * pad, tamanho: 34 * u, peso: 700, fonte: FONTE_TITULO, maxLinhas: 3, lh: 1.12 });
  const b = bloco(ctx, an.texto, { w: w - 2 * pad, tamanho: 22 * u, lh: 1.4 });
  return rot + 10 * u + pad + t.h + 14 * u + b.h + 18 * u + 50 * u + pad;
}

/** Uma caixa de publicidade de altura `h`: o rótulo e um anúncio fictício. */
function caixaAnuncio(ctx, x, y, w, h, an) {
  const { u, c } = ctx;
  const out = [];
  const rot = bloco(ctx, 'PUBLICIDADE', { w, tamanho: 15 * u, peso: 600, cor: c.suave, maxLinhas: 1, lh: 1.2 });
  out.push(centrado(rot, x, w, y));
  const by = y + rot.h + 8 * u;
  const bh = h - rot.h - 8 * u;
  out.push(rect(x, by, w, bh, c.anuncio));
  out.push(rect(x, by, w, 10 * u, an.cor));
  const pad = 26 * u;
  let yy = by + 10 * u + pad;
  const t = bloco(ctx, an.titulo, { w: w - 2 * pad, tamanho: 34 * u, peso: 700, cor: an.cor, fonte: FONTE_TITULO, maxLinhas: 3, lh: 1.12 });
  if (yy + t.h < by + bh - pad) { out.push(t.fazer(x + pad, yy)); yy += t.h + 14 * u; }
  const b = bloco(ctx, an.texto, { w: w - 2 * pad, tamanho: 22 * u, cor: c.textoAnuncio, maxLinhas: Math.max(0, Math.floor((by + bh - pad - 68 * u - yy) / (22 * u * 1.4) + 1e-6)), lh: 1.4 });
  if (b.linhas) { out.push(b.fazer(x + pad, yy)); yy += b.h + 18 * u; }
  const bt = bloco(ctx, an.botao, { w: w - 2 * pad - 40 * u, tamanho: 21 * u, peso: 700, cor: '#ffffff', maxLinhas: 1, lh: 1.2 });
  const bw = bt.w + 40 * u;
  const bhh = 50 * u;
  if (yy + bhh <= by + bh - pad / 2) out.push(rect(x + pad, yy, bw, bhh, an.cor, 6 * u), bt.fazer(x + pad + 20 * u, yy + (bhh - bt.h) / 2));
  out.push(rect(x, by, w, bh, null, 0, { traco: c.linha, larguraTraco: 1 }));
  return out;
}

/** Um comentário de portal: avatar com a inicial, nome e data, texto e as ações. */
function comentarioWeb(ctx, cm, w) {
  const { u, c } = ctx;
  const recuo = cm.resposta ? 72 * u : 0;
  const av = (cm.resposta ? 46 : 58) * u;
  const tx = recuo + av + 18 * u;
  const tw = w - tx;
  const nome = bloco(ctx, cm.autor, { w: tw * 0.6, tamanho: 23 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
  const data = cm.data ? bloco(ctx, cm.data, { w: tw - nome.w - 16 * u, tamanho: 21 * u, cor: c.suave, maxLinhas: 1, lh: 1.25 }) : null;
  const t = bloco(ctx, cm.texto, { w: tw, tamanho: 25 * u, cor: c.texto, maxLinhas: 8, lh: 1.42 });
  const acoes = bloco(ctx, `Responder${cm.curtidas ? ` · ${formataNumero(cm.curtidas)} curtidas` : ''}`, { w: tw, tamanho: 20 * u, peso: 600, cor: c.suave, maxLinhas: 1, lh: 1.2 });
  const h = Math.max(av, nome.h + 6 * u + t.h + 10 * u + acoes.h);
  return {
    h,
    cortadas: t.cortadas,
    fazer: (x, y) => {
      const out = [];
      if (cm.avatar) out.push({ tipo: 'imagem', x: x + recuo, y, w: av, h: av, src: cm.avatar, raio: av / 2, rotulo: 'avatar', preenche: c.linha });
      else out.push(circulo(x + recuo, y, av, corDoRemetente(cm.autor)), centrado(bloco(ctx, inicial(cm.autor), { w: av, tamanho: av * 0.44, peso: 700, cor: '#ffffff', lh: 1.1 }), x + recuo, av, y + av * 0.28));
      out.push(nome.fazer(x + tx, y));
      if (data) out.push(data.fazer(x + tx + nome.w + 14 * u, y + (nome.h - data.h) / 2));
      out.push(t.fazer(x + tx, y + nome.h + 6 * u));
      out.push(acoes.fazer(x + tx, y + nome.h + 6 * u + t.h + 10 * u));
      return out;
    },
  };
}

function tituloDeSecao(ctx, f, txt, marca, tam) {
  const { u, c } = ctx;
  const b = bloco(ctx, txt, { w: f.w - 24 * u, tamanho: tam, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  return f.peca(b.h + 8 * u, y => [rect(f.x, y + 4 * u, 6 * u, b.h, marca), b.fazer(f.x + 20 * u, y + 4 * u)], 18 * u);
}

export function diagramarNoticia(ctx0, dados, caixa) {
  const formato = formatoDe(ctx0, dados, caixa);
  const ctx = formato === 'desktop' ? noDesktop(ctx0) : ctx0;
  const { u, c } = ctx;
  const desk = formato === 'desktop';
  const marca = marcaNoTema(ctx, corDaMarca(dados.veiculo));
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const mold = moldura(ctx, formato, caixa, { url: dados.url, hora: horaDoPrint(dados.data), titulo: dados.manchete });
  let y = caixa.y + mold.h;
  const fim = caixa.y + caixa.h;
  const secoes = [...SECOES];
  if (dados.secao && !secoes.some(s => s.toLowerCase() === dados.secao.toLowerCase())) secoes.splice(1, 0, dados.secao);
  const ativa = s => dados.secao && s.toLowerCase() === dados.secao.toLowerCase();
  const cab = [];

  if (desk) {
    // faixa da data, cabeçalho com o nome no centro e o menu de seções
    const fh = 44 * u;
    cab.push(rect(caixa.x, y, caixa.w, fh, c.faixa));
    if (dados.data) cab.push(bloco(ctx, dados.data, { w: caixa.w / 2, tamanho: 18 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + 40 * u, y + 12 * u));
    const ent = bloco(ctx, 'Assine  ·  Entrar', { w: 400 * u, tamanho: 18 * u, peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 });
    cab.push(ent.fazer(caixa.x + caixa.w - 40 * u - ent.w, y + 12 * u));
    y += fh;
    const mh = 128 * u;
    cab.push(icone('menu', caixa.x + 40 * u, y + (mh - 30 * u) / 2, 30 * u, c.texto));
    cab.push(bloco(ctx, 'Buscar', { w: 200 * u, tamanho: 19 * u, peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + 84 * u, y + (mh - 23 * u) / 2));
    const nome = bloco(ctx, dados.veiculo, { w: caixa.w - 600 * u, tamanho: 66 * u, peso: 800, cor: marca, fonte: FONTE_TITULO, maxLinhas: 1, lh: 1.1 });
    cab.push(centrado(nome, caixa.x, caixa.w, y + (mh - nome.h) / 2));
    const as = bloco(ctx, 'ASSINE', { w: 200 * u, tamanho: 19 * u, peso: 700, cor: '#ffffff', maxLinhas: 1, lh: 1.2 });
    const aw = as.w + 44 * u;
    cab.push(rect(caixa.x + caixa.w - 40 * u - aw, y + (mh - 48 * u) / 2, aw, 48 * u, marca, 4 * u), as.fazer(caixa.x + caixa.w - 40 * u - aw + 22 * u, y + (mh - as.h) / 2));
    y += mh;
    const nh = 56 * u;
    cab.push(linha(ctx, caixa.x, y, caixa.w, c.linha), linha(ctx, caixa.x, y + nh - u, caixa.w, c.linha));
    const itens = secoes.map(s => bloco(ctx, s.toUpperCase(), { w: 400 * u, tamanho: 18 * u, peso: 700, cor: ativa(s) ? marca : c.texto, maxLinhas: 1, lh: 1.2 }));
    const gap = 44 * u;
    const total = itens.reduce((a, b) => a + b.w, 0) + gap * (itens.length - 1);
    let nx = caixa.x + Math.max(40 * u, (caixa.w - total) / 2);
    itens.forEach((b, i) => {
      if (nx + b.w > caixa.x + caixa.w - 40 * u) return;
      cab.push(b.fazer(nx, y + (nh - b.h) / 2));
      if (ativa(secoes[i])) cab.push(rect(nx, y + nh - 5 * u, b.w, 4 * u, marca));
      nx += b.w + gap;
    });
    y += nh + 44 * u;
  } else {
    const mh = 100 * u;
    cab.push(rect(caixa.x, y, caixa.w, mh, marca));
    cab.push(icone('menu', caixa.x + 28 * u, y + (mh - 36 * u) / 2, 36 * u, '#ffffff'));
    cab.push(icone('lupa', caixa.x + caixa.w - 64 * u, y + (mh - 34 * u) / 2, 34 * u, '#ffffff'));
    const nome = bloco(ctx, dados.veiculo, { w: caixa.w - 200 * u, tamanho: 42 * u, peso: 800, cor: '#ffffff', fonte: FONTE_TITULO, maxLinhas: 1, lh: 1.1 });
    cab.push(centrado(nome, caixa.x, caixa.w, y + (mh - nome.h) / 2));
    y += mh;
    const nh = 64 * u;
    cab.push(rect(caixa.x, y, caixa.w, nh, c.fundo), linha(ctx, caixa.x, y + nh - u, caixa.w, c.linha));
    let nx = caixa.x + 28 * u;
    for (const s of secoes) {
      const b = bloco(ctx, s.toUpperCase(), { w: 300 * u, tamanho: 20 * u, peso: 700, cor: ativa(s) ? marca : c.suave, maxLinhas: 1, lh: 1.2 });
      if (nx + b.w > caixa.x + caixa.w) break;
      cab.push(b.fazer(nx, y + (nh - b.h) / 2));
      if (ativa(s)) cab.push(rect(nx, y + nh - 6 * u, b.w, 5 * u, marca));
      nx += b.w + 34 * u;
    }
    y += nh + 34 * u;
  }

  // colunas: no desktop, a matéria e a lateral (publicidade e "mais lidas")
  const temLateral = desk && (dados.anuncio || dados.leiaTambem.length);
  const cont = desk ? Math.min(caixa.w - 80 * u, 1240 * u) : caixa.w - 64 * u;
  const latW = temLateral ? 340 * u : 0;
  const gap = temLateral ? 64 * u : 0;
  const mainW = desk ? (temLateral ? cont - latW - gap : Math.min(cont, 860 * u)) : cont;
  const x0 = desk ? caixa.x + (caixa.w - (temLateral ? cont : mainW)) / 2 : caixa.x + 32 * u;
  const f = fluxo(ctx, { x: x0, w: mainW, y, fim: fim - 12 * u });

  if (dados.secao) f.texto(dados.secao.toUpperCase(), { tamanho: 20 * u, peso: 800, cor: marca, lh: 1.2 }, 16 * u);
  f.texto(dados.manchete, { tamanho: (desk ? 62 : 50) * u, peso: 700, cor: c.texto, fonte: FONTE_TITULO, lh: 1.13 }, 20 * u);
  f.texto(dados.linhaFina, { tamanho: (desk ? 29 : 28) * u, cor: c.suave, lh: 1.4 }, 24 * u);
  if (dados.autor || dados.data) {
    const a = dados.autor ? bloco(ctx, `Por ${dados.autor.replace(/^por\s+/i, '')}`, { w: mainW - 200 * u, tamanho: 21 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.3 }) : null;
    const d = dados.data ? bloco(ctx, dados.data, { w: mainW - 200 * u, tamanho: 20 * u, cor: c.suave, maxLinhas: 1, lh: 1.3 }) : null;
    const h = (a?.h ?? 0) + (d?.h ?? 0) + 2 * u;
    f.peca(h + 22 * u, yy => {
      const out = [];
      if (a) out.push(a.fazer(x0, yy));
      if (d) out.push(d.fazer(x0, yy + (a?.h ?? 0) + 2 * u));
      ['compartilhar', 'marcador'].forEach((nome, i) => out.push(icone(nome, x0 + mainW - (40 + i * 52) * u, yy + (h - 30 * u) / 2, 30 * u, c.icone)));
      out.push(linha(ctx, x0, yy + h + 20 * u, mainW, c.linha));
      return out;
    }, 30 * u);
  }
  if (dados.imagem) {
    const xi = desk ? x0 : caixa.x;
    const wi = desk ? mainW : caixa.w;
    // a foto que passa do pé aparece cortada pela borda, como num print
    const resta = f.fim - f.y;
    const hi = Math.min(wi * 9 / 16, resta >= wi * 9 / 16 * 0.3 ? resta : Infinity);
    if (f.peca(hi, yy => [{ tipo: 'imagem', x: xi, y: yy, w: wi, h: hi, src: dados.imagem, raio: 0, rotulo: 'foto', preenche: c.linha }], 12 * u)) {
      f.texto(dados.legenda, { tamanho: 19 * u, cor: c.suave, lh: 1.38 }, 30 * u);
    }
  }
  const paragrafos = String(dados.corpo ?? '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const an = anuncio(ctx, dados.manchete);
  paragrafos.forEach((par, i) => {
    f.texto(par, { tamanho: (desk ? 27 : 28) * u, cor: c.texto, fonte: FONTE_SERIFA, lh: 1.66 }, 26 * u);
    if (i === 0 && dados.anuncio && !desk) {
      const ah = alturaAnuncio(ctx, mainW, an);
      f.peca(ah, yy => caixaAnuncio(ctx, x0, yy, mainW, ah, an), 34 * u);
    }
  });
  if (!desk && dados.leiaTambem.length) {
    f.pular(16 * u);
    tituloDeSecao(ctx, f, 'Leia também', marca, 30 * u);
    for (const item of dados.leiaTambem) {
      const b = bloco(ctx, item, { w: mainW - 50 * u, tamanho: 26 * u, peso: 600, cor: c.texto, maxLinhas: 3, lh: 1.3 });
      f.peca(b.h + 28 * u, yy => [b.fazer(x0, yy + 2 * u), icone('chevron-direita', x0 + mainW - 30 * u, yy + (b.h - 28 * u) / 2, 28 * u, c.suave), linha(ctx, x0, yy + b.h + 26 * u, mainW, c.linha)], 22 * u);
    }
  }
  if (dados.comentarios.length) {
    f.pular(24 * u);
    tituloDeSecao(ctx, f, `Comentários (${dados.comentarios.length})`, marca, (desk ? 28 : 30) * u);
    for (const cm of dados.comentarios) {
      const k = comentarioWeb(ctx, cm, mainW);
      if (f.peca(k.h, yy => k.fazer(x0, yy), 30 * u)) f.cortadas += k.cortadas;
    }
  }
  prims.push(...f.prims);
  let cortadas = f.cortadas;

  if (temLateral) {
    const lx = x0 + mainW + gap;
    const lf = fluxo(ctx, { x: lx, w: latW, y, fim: fim - 12 * u });
    if (dados.anuncio) {
      const ah = alturaAnuncio(ctx, latW, an);
      lf.peca(ah, yy => caixaAnuncio(ctx, lx, yy, latW, ah, an), 44 * u);
    }
    if (dados.leiaTambem.length) {
      lf.peca(46 * u, yy => [rect(lx, yy, latW, 5 * u, marca), bloco(ctx, 'Mais lidas', { w: latW, tamanho: 26 * u, peso: 800, cor: c.texto, maxLinhas: 1, lh: 1.2 }).fazer(lx, yy + 14 * u)], 16 * u);
      dados.leiaTambem.forEach((item, i) => {
        const n = bloco(ctx, String(i + 1), { w: 60 * u, tamanho: 46 * u, peso: 700, cor: marca, fonte: FONTE_TITULO, maxLinhas: 1, lh: 1 });
        const b = bloco(ctx, item, { w: latW - 64 * u, tamanho: 21 * u, peso: 600, cor: c.texto, maxLinhas: 4, lh: 1.32 });
        const h = Math.max(n.h, b.h);
        lf.peca(h + 22 * u, yy => [n.fazer(lx, yy - 2 * u), b.fazer(lx + 64 * u, yy + 2 * u), linha(ctx, lx, yy + h + 20 * u, latW, c.linha)], 18 * u);
      });
    }
    prims.push(...lf.prims);
    cortadas += lf.cortadas;
  }

  prims.push(...cab, ...mold.prims);
  if (dados.cookies) prims.push(...faixaCookies(ctx, formato, caixa, marca));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, Math.max(f.y, y) - caixa.y), cortadas, suportado: true };
}

// ── Busca ────────────────────────────────────────────────────────────────────

const CORES_BUSCADOR = ['#e0662e', '#2a6fdb', '#7b3fe4', '#0f9d76'];

/** O logotipo do buscador fictício: o nome em minúsculas, com um farol de três raios no lugar do pingo. */
function logoBuscador(ctx, nome, tam) {
  const marca = marcaNoTema(ctx, corDaMarca(nome, CORES_BUSCADOR));
  const b = bloco(ctx, nome.toLowerCase(), { w: 600 * ctx.u, tamanho: tam, peso: 800, cor: marca, maxLinhas: 1, lh: 1.1 });
  const raio = tam * 0.16;
  return {
    w: b.w + raio * 3.4,
    h: b.h,
    fazer: (x, y) => {
      const cx = x + b.w + raio * 1.9;
      const cy = y + b.h * 0.32;
      const out = [b.fazer(x, y), circulo(cx - raio, cy - raio, raio * 2, marca)];
      // três raios saindo do farol
      [[-1, -0.55], [-1.2, 0.12], [-0.9, 0.75]].forEach(([dx, dy]) => {
        out.push({ tipo: 'caminho', x: cx, y: cy - raio * 2.4, w: raio * 2.2, h: raio * 4.8, traco: marca, larguraTraco: raio * 0.5, d: `M${cx + raio * 1.3} ${cy + dy * raio * 0.9} L${cx + raio * (1.3 - dx * 0.9)} ${cy + dy * raio * 2.3}` });
      });
      return out;
    },
  };
}

export function diagramarBusca(ctx0, dados, caixa) {
  const formato = formatoDe(ctx0, dados, caixa);
  const ctx = formato === 'desktop' ? noDesktop(ctx0) : ctx0;
  const { u, c } = ctx;
  const desk = formato === 'desktop';
  const motor = dados.motor || 'Farol';
  const marca = marcaNoTema(ctx, corDaMarca(motor, CORES_BUSCADOR));
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const url = `${motor.toLowerCase().replace(/\s+/g, '')}.com/busca?q=${encodeURIComponent(dados.termo).replace(/%20/g, '+')}`;
  const mold = moldura(ctx, formato, caixa, { url, hora: horaDoPrint(), titulo: `${dados.termo || 'Busca'} - ${motor}` });
  let y = caixa.y + mold.h;
  const col = desk ? 190 * u : 28 * u;
  const colW = desk ? Math.min(680 * u, caixa.w - col - 60 * u) : caixa.w - 56 * u;
  const x0 = caixa.x + col;

  // logotipo, caixa de busca e as abas
  const logo = logoBuscador(ctx, motor, (desk ? 40 : 44) * u);
  const bh = (desk ? 58 : 84) * u;
  let bx;
  let bw;
  let by;
  if (desk) {
    y += 28 * u;
    prims.push(...logo.fazer(caixa.x + 34 * u, y + (bh - logo.h) / 2));
    bx = x0;
    bw = Math.min(760 * u, caixa.w - col - 60 * u);
    by = y;
    y += bh + 24 * u;
  } else {
    y += 26 * u;
    prims.push(...logo.fazer(caixa.x + (caixa.w - logo.w) / 2, y));
    y += logo.h + 24 * u;
    bx = caixa.x + 28 * u;
    bw = caixa.w - 56 * u;
    by = y;
    y += bh + 20 * u;
  }
  prims.push(rect(bx, by + 2 * u, bw, bh, c.sombra, bh / 2), rect(bx, by, bw, bh, c.fundo, bh / 2, { traco: c.linha, larguraTraco: 1.5 }));
  const ic = bh * 0.4;
  prims.push(icone('lupa', bx + bh * 0.36, by + (bh - ic) / 2, ic, c.suave));
  const tb = bloco(ctx, dados.termo, { w: bw - bh * 2, tamanho: bh * 0.36, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  if (tb.linhas) prims.push(tb.fazer(bx + bh * 0.95, by + (bh - tb.h) / 2));
  prims.push(icone('fechar', bx + bw - bh * 0.78, by + (bh - ic) / 2, ic, c.suave));
  const abas = ['Tudo', 'Imagens', 'Notícias', 'Vídeos', 'Mapas', 'Livros'];
  let ax = desk ? x0 : caixa.x + 28 * u;
  const ah = 54 * u;
  for (const [i, a] of abas.entries()) {
    const b = bloco(ctx, a, { w: 300 * u, tamanho: 23 * u, peso: i === 0 ? 700 : 500, cor: i === 0 ? marca : c.suave, maxLinhas: 1, lh: 1.2 });
    if (ax + b.w > caixa.x + caixa.w - 20 * u) break;
    prims.push(b.fazer(ax, y + (ah - b.h) / 2 - 4 * u));
    if (i === 0) prims.push(rect(ax - 4 * u, y + ah - 5 * u, b.w + 8 * u, 5 * u, marca, 2 * u));
    ax += b.w + 40 * u;
  }
  prims.push(linha(ctx, caixa.x, y + ah, caixa.w, c.linha));
  y += ah + 22 * u;

  const f = fluxo(ctx, { x: x0, w: colW, y, fim: caixa.y + caixa.h - 16 * u });
  const rnd = sorteio(sementeDe(dados.termo));
  const total = Math.floor(1200 + rnd() * 480000);
  f.texto(`Cerca de ${formataNumero(total)} resultados (0,${String(Math.floor(20 + rnd() * 70)).padStart(2, '0')} segundos)`, { tamanho: 20 * u, cor: c.suave, lh: 1.3 }, 26 * u);
  for (const r of dados.resultados) {
    const { host, caminho } = partesDaUrl(r.url);
    const fav = 40 * u;
    const site = bloco(ctx, nomeDoSite(host) || host || 'Site', { w: colW - fav - 20 * u, tamanho: 22 * u, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const trilha = bloco(ctx, [r.url ? `https://${host}` : '', ...caminho].filter(Boolean).join(' › '), { w: colW - fav - 20 * u, tamanho: 19 * u, cor: c.suave, maxLinhas: 1, lh: 1.25 });
    const cabH = Math.max(fav, site.h + trilha.h);
    const ti = bloco(ctx, r.titulo, { w: colW, tamanho: (desk ? 30 : 30) * u, cor: c.link, maxLinhas: 2, lh: 1.3 });
    const tr = r.trecho ? bloco(ctx, r.trecho, { w: colW * 0.96, tamanho: 23 * u, cor: c.suave, maxLinhas: 3, lh: 1.5 }) : null;
    const h = cabH + 10 * u + ti.h + (tr ? 6 * u + tr.h : 0);
    f.peca(h, yy => {
      const out = [];
      if (host) out.push(...favicon(ctx, host, x0, yy + (cabH - fav) / 2, fav));
      out.push(site.fazer(x0 + fav + 16 * u, yy + (cabH - site.h - trilha.h) / 2));
      out.push(trilha.fazer(x0 + fav + 16 * u, yy + (cabH - site.h - trilha.h) / 2 + site.h));
      out.push(ti.fazer(x0, yy + cabH + 10 * u));
      if (tr) out.push(...comTermo(ctx, tr.fazer(x0, yy + cabH + 16 * u + ti.h), dados.termo, { peso: 700, cor: c.texto }));
      return out;
    }, 44 * u);
  }
  if (dados.sugestoes.length) {
    f.texto('Pesquisas relacionadas', { tamanho: 28 * u, peso: 700, cor: c.texto, lh: 1.25 }, 20 * u);
    for (const s of dados.sugestoes) {
      const ph = 64 * u;
      const b = bloco(ctx, s, { w: colW - 110 * u, tamanho: 24 * u, peso: 500, cor: c.texto, maxLinhas: 1, lh: 1.2 });
      f.peca(ph, yy => [rect(x0, yy, desk ? Math.min(colW, b.w + 120 * u) : colW, ph, c.campo, ph / 2), icone('lupa', x0 + 22 * u, yy + (ph - 26 * u) / 2, 26 * u, c.suave), b.fazer(x0 + 66 * u, yy + (ph - b.h) / 2)], 14 * u);
    }
  }
  prims.push(...f.prims, ...mold.prims);
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, f.y - caixa.y), cortadas: f.cortadas, suportado: true };
}

// ── Histórico ────────────────────────────────────────────────────────────────

export function diagramarHistorico(ctx0, dados, caixa) {
  const formato = formatoDe(ctx0, dados, caixa);
  const ctx = formato === 'desktop' ? noDesktop(ctx0) : ctx0;
  const { u, c } = ctx;
  const desk = formato === 'desktop';
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, desk ? c.fundoPagina : c.fundo)];
  const ultimaHora = dados.entradas[0]?.hora;
  const mold = moldura(ctx, formato, caixa, { url: 'navegador://historico', hora: horaDoPrint(ultimaHora), titulo: 'Histórico' });
  let y = caixa.y + mold.h;
  const fim = caixa.y + caixa.h - 16 * u;

  // grupos pela data (a da entrada ou a da página), na ordem da lista
  const grupos = [];
  let dataAtual = dados.data ?? 'Hoje';
  for (const e of dados.entradas) {
    // a data de uma entrada vale para as seguintes, até a próxima
    if (e.data) dataAtual = e.data;
    const d = dataAtual;
    if (!grupos.length || grupos[grupos.length - 1].data !== d) grupos.push({ data: d, itens: [] });
    grupos[grupos.length - 1].itens.push(e);
  }

  if (desk) {
    const cw = Math.min(980 * u, caixa.w - 420 * u);
    const cx = caixa.x + Math.max(380 * u, (caixa.w - cw) / 2);
    // lateral com o título e o menu
    prims.push(bloco(ctx, 'Histórico', { w: 260 * u, tamanho: 34 * u, peso: 500, cor: c.texto, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + 40 * u, y + 30 * u));
    [['Histórico', true], ['Guias de outros dispositivos', false], ['Limpar dados de navegação', false]].forEach(([t, at], i) => {
      const yy = y + 110 * u + i * 56 * u;
      if (at) prims.push(rect(caixa.x, yy - 12 * u, 330 * u, 48 * u, c.selo, 0, { cantos: [0, 24 * u, 24 * u, 0] }));
      prims.push(bloco(ctx, t, { w: 320 * u, tamanho: 19 * u, peso: at ? 700 : 400, cor: at ? c.link : c.texto, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + 40 * u, yy));
    });
    // a busca no alto
    const sh = 52 * u;
    prims.push(rect(cx, y + 22 * u, cw, sh, c.campo, sh / 2), icone('lupa', cx + 20 * u, y + 22 * u + (sh - 24 * u) / 2, 24 * u, c.suave));
    prims.push(bloco(ctx, 'Pesquisar no histórico', { w: cw, tamanho: 20 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 }).fazer(cx + 60 * u, y + 22 * u + (sh - 24 * u) / 2));
    y += 22 * u + sh + 26 * u;
    const f = fluxo(ctx, { x: cx, w: cw, y, fim });
    for (const g of grupos) {
      const rotH = 64 * u;
      const linhaH = 58 * u;
      // cada grupo é um cartão; o cabeçalho e as linhas entram um a um
      const topo = f.y;
      if (!f.peca(rotH, yy => [bloco(ctx, g.data, { w: cw - 48 * u, tamanho: 21 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 }).fazer(cx + 24 * u, yy + 22 * u)])) { f.cortadas += g.itens.length; break; }
      for (const e of g.itens) {
        const { host } = partesDaUrl(e.url);
        f.peca(linhaH, yy => {
          const out = [];
          const meio = yy + linhaH / 2;
          out.push(icone('quadrado', cx + 20 * u, meio - 13 * u, 26 * u, c.suave));
          out.push(bloco(ctx, e.hora, { w: 80 * u, tamanho: 19 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 }).fazer(cx + 68 * u, meio - 11 * u));
          out.push(...favicon(ctx, host || e.titulo, cx + 150 * u, meio - 11 * u, 22 * u));
          const ti = bloco(ctx, e.titulo, { w: (cw - 280 * u) * 0.72, tamanho: 20 * u, cor: c.texto, maxLinhas: 1, lh: 1.2 });
          out.push(ti.fazer(cx + 188 * u, meio - 12 * u));
          if (host) out.push(bloco(ctx, host, { w: cw - 280 * u - ti.w, tamanho: 19 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 }).fazer(cx + 188 * u + ti.w + 14 * u, meio - 11 * u));
          out.push(icone('mais', cx + cw - 46 * u, meio - 13 * u, 26 * u, c.suave));
          return out;
        });
      }
      const base = f.y;
      // o cartão do grupo vai por baixo das linhas (prims é pintado antes de f.prims)
      prims.push(rect(cx, topo, cw, base - topo + 12 * u, c.cartao, 10 * u, { traco: c.linha, larguraTraco: 1 }));
      f.pular(30 * u);
    }
    prims.push(...f.prims, ...mold.prims);
    return { primitivas: prims, alturaUsada: Math.min(caixa.h, f.y - caixa.y), cortadas: f.cortadas, suportado: true };
  }

  // celular: título, busca, "limpar dados" e a lista por dia, com a hora à direita
  const m = 28 * u;
  const th = 92 * u;
  prims.push(icone('seta-esquerda', caixa.x + m, y + (th - 34 * u) / 2, 34 * u, c.texto));
  prims.push(bloco(ctx, 'Histórico', { w: caixa.w - 260 * u, tamanho: 34 * u, peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 }).fazer(caixa.x + m + 58 * u, y + (th - 41 * u) / 2));
  prims.push(icone('lupa', caixa.x + caixa.w - m - 96 * u, y + (th - 32 * u) / 2, 32 * u, c.texto), icone('mais', caixa.x + caixa.w - m - 34 * u, y + (th - 34 * u) / 2, 34 * u, c.texto));
  y += th;
  const lim = bloco(ctx, 'Limpar dados de navegação…', { w: caixa.w - 2 * m, tamanho: 25 * u, peso: 600, cor: c.link, maxLinhas: 1, lh: 1.2 });
  prims.push(lim.fazer(caixa.x + m, y + 18 * u), linha(ctx, caixa.x, y + 18 * u + lim.h + 24 * u, caixa.w, c.linha));
  y += 18 * u + lim.h + 24 * u;
  const f = fluxo(ctx, { x: caixa.x + m, w: caixa.w - 2 * m, y: y + 10 * u, fim });
  for (const g of grupos) {
    f.texto(g.data, { tamanho: 22 * u, peso: 700, cor: c.suave, lh: 1.3 }, 6 * u);
    if (f.cheio) { f.cortadas += g.itens.length; continue; }
    for (const e of g.itens) {
      const { host } = partesDaUrl(e.url);
      const rh = 108 * u;
      f.peca(rh, yy => {
        const out = [];
        const fav = 48 * u;
        out.push(rect(f.x, yy + (rh - 64 * u) / 2, 64 * u, 64 * u, c.campo, 14 * u));
        out.push(...favicon(ctx, host || e.titulo, f.x + 8 * u, yy + (rh - fav) / 2, fav));
        const hr = bloco(ctx, e.hora, { w: 100 * u, tamanho: 21 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
        const tw = f.w - 88 * u - hr.w - 20 * u;
        const ti = bloco(ctx, e.titulo, { w: tw, tamanho: 27 * u, cor: c.texto, maxLinhas: 1, lh: 1.25 });
        const ho = bloco(ctx, host || e.url || '', { w: tw, tamanho: 22 * u, cor: c.suave, maxLinhas: 1, lh: 1.25 });
        const ty = yy + (rh - ti.h - ho.h) / 2;
        out.push(ti.fazer(f.x + 88 * u, ty));
        if (ho.linhas) out.push(ho.fazer(f.x + 88 * u, ty + ti.h));
        out.push(hr.fazer(f.x + f.w - hr.w, ty + 2 * u));
        return out;
      });
    }
    f.pular(16 * u);
  }
  prims.push(...f.prims, ...mold.prims);
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, f.y - caixa.y), cortadas: f.cortadas, suportado: true };
}

// ── Fórum ────────────────────────────────────────────────────────────────────

/** O texto de um post em trechos: linhas com ">" viram citação; o resto, parágrafo. */
export function trechosDoPost(texto) {
  const out = [];
  for (const l of String(texto ?? '').split('\n')) {
    const cit = /^\s*>\s?(.*)$/.exec(l);
    const tipo = cit ? 'citacao' : 'texto';
    const conteudo = cit ? cit[1] : l;
    const ult = out[out.length - 1];
    if (ult && ult.tipo === tipo) ult.linhas.push(conteudo);
    else out.push({ tipo, linhas: [conteudo] });
  }
  return out.map(t => ({ tipo: t.tipo, texto: t.linhas.join('\n').replace(/^\n+|\n+$/g, '') })).filter(t => t.texto);
}

const editadoTexto = e => (/^(por|em|às|as|hoje|ontem)\b/i.test(e) ? `Editado pela última vez ${e}` : e);

/** O logotipo do Fórum Aurora: um sol nascendo atrás do horizonte, com raios. */
function logoAurora(ctx, x, y, d) {
  const out = [];
  const cx = x + d / 2;
  const cy = y + d * 0.68;
  const r = d * 0.26;
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (Math.PI * (i + 0.5)) / 7;
    out.push({ tipo: 'caminho', x, y, w: d, h: d, traco: '#ffd27a', larguraTraco: d * 0.05, d: `M${cx + Math.cos(a) * r * 1.35} ${cy + Math.sin(a) * r * 1.35} L${cx + Math.cos(a) * r * 1.85} ${cy + Math.sin(a) * r * 1.85}` });
  }
  out.push({ tipo: 'caminho', x, y, w: d, h: d, preenche: '#ffb347', d: `M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy} Z` });
  out.push(rect(x + d * 0.08, cy, d * 0.84, d * 0.045, '#ffd27a'));
  return out;
}

export function diagramarForum(ctx, dados, caixa) {
  const { u, c } = ctx;
  const largo = caixa.w / u >= 900;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  let y = caixa.y + ctx.status;
  const m = (largo ? 40 : 18) * u;
  const W = caixa.w - 2 * m;
  const x0 = caixa.x + m;

  // cabeçalho com o logotipo, a barra de navegação e o título do tópico
  const bh = (largo ? 150 : 120) * u;
  prims.push(rect(caixa.x, y, caixa.w, bh, c.topo, 0, { gradiente: { cores: [c.topo, '#5a6f9c'], angulo: 90 } }));
  const ld = bh * 0.7;
  prims.push(...logoAurora(ctx, x0, y + (bh - ld) / 2, ld));
  const nome = bloco(ctx, dados.forum, { w: W - ld - 40 * u, tamanho: (largo ? 46 : 36) * u, peso: 800, cor: c.textoTopo, maxLinhas: 1, lh: 1.15 });
  const slogan = bloco(ctx, 'Comunidade desde 2001', { w: W - ld - 40 * u, tamanho: 18 * u, cor: c.textoTopoSuave, italico: true, maxLinhas: 1, lh: 1.2 });
  prims.push(nome.fazer(x0 + ld + 20 * u, y + (bh - nome.h - slogan.h) / 2), slogan.fazer(x0 + ld + 22 * u, y + (bh - nome.h - slogan.h) / 2 + nome.h));
  if (largo) {
    const ent = bloco(ctx, 'Bem-vindo, visitante  ·  Entrar  ·  Registrar', { w: 600 * u, tamanho: 18 * u, cor: c.textoTopoSuave, maxLinhas: 1, lh: 1.2 });
    prims.push(ent.fazer(caixa.x + caixa.w - m - ent.w, y + 16 * u));
  }
  y += bh;
  const nh = 46 * u;
  prims.push(rect(caixa.x, y, caixa.w, nh, c.cabecalhoPost), linha(ctx, caixa.x, y + nh - u, caixa.w, c.linha));
  const trilha = ['Índice do fórum', dados.secao].filter(Boolean).join('  »  ');
  prims.push(bloco(ctx, trilha, { w: W, tamanho: 19 * u, peso: 600, cor: c.link, maxLinhas: 1, lh: 1.2 }).fazer(x0, y + (nh - 23 * u) / 2));
  y += nh + 20 * u;

  const f = fluxo(ctx, { x: x0, w: W, y, fim: caixa.y + caixa.h - 12 * u });
  f.texto(dados.topico, { tamanho: (largo ? 34 : 30) * u, peso: 800, cor: c.textoCabecalho, lh: 1.2 }, 14 * u);
  // botão de responder e a paginação
  const paginas = Math.max(1, Math.ceil(dados.posts.length / 15));
  f.peca(46 * u, yy => {
    const bt = bloco(ctx, 'Responder', { w: 300 * u, tamanho: 19 * u, peso: 700, cor: '#ffffff', maxLinhas: 1, lh: 1.2 });
    const bw = bt.w + 40 * u;
    const pg = bloco(ctx, `${dados.posts.length} mensagens  ·  Página 1 de ${paginas}`, { w: W - bw - 20 * u, tamanho: 18 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    return [rect(x0, yy, bw, 44 * u, c.destaque, 4 * u, { traco: '#00000033', larguraTraco: 1 }), bt.fazer(x0 + 20 * u, yy + (44 * u - bt.h) / 2), pg.fazer(x0 + W - pg.w, yy + (44 * u - pg.h) / 2)];
  }, 18 * u);

  dados.posts.forEach((post, i) => {
    if (f.cheio || f.y + 120 * u > f.fim) { f.cheio = true; f.cortadas += 1; return; }
    const fundo = i % 2 ? c.postAlt : c.post;
    const colW = largo ? 210 * u : 0;
    const cabH = (largo ? 40 : 84) * u;
    const topo = f.y;
    const tx = x0 + colW + 20 * u;
    const tw = W - colW - 40 * u;
    const inner = fluxo(ctx, { x: tx, w: tw, y: topo + cabH + 18 * u, fim: f.fim - 14 * u });
    for (const t of trechosDoPost(post.texto)) {
      if (t.tipo === 'citacao') {
        const cab = /^(.{1,60}?)\s+(escreveu|disse|wrote):\s*\n?/i.exec(t.texto);
        const rotulo = cab ? `${cab[1]} escreveu:` : 'Citação:';
        const corpo = cab ? t.texto.slice(cab[0].length) : t.texto;
        const rb = bloco(ctx, rotulo, { w: tw - 40 * u, tamanho: 17 * u, peso: 700, cor: c.suave, maxLinhas: 1, lh: 1.2 });
        const cb = bloco(ctx, corpo, { w: tw - 40 * u, tamanho: 21 * u, italico: true, cor: c.texto, maxLinhas: 8, lh: 1.4 });
        const h = rb.h + 8 * u + cb.h + 28 * u;
        inner.peca(h, yy => [rect(tx, yy, tw, h, c.citacao, 2 * u, { traco: c.linha, larguraTraco: 1 }), rect(tx, yy, 5 * u, h, c.barraCitacao), rb.fazer(tx + 22 * u, yy + 12 * u), cb.fazer(tx + 22 * u, yy + 12 * u + rb.h + 8 * u)], 14 * u);
      } else {
        inner.texto(t.texto, { tamanho: 22 * u, cor: c.texto, lh: 1.45 }, 14 * u);
      }
    }
    if (post.assinatura && !inner.cheio) {
      inner.pular(6 * u);
      inner.peca(14 * u, yy => [rect(tx, yy + 6 * u, Math.min(tw, 260 * u), Math.max(1, u), c.linha)]);
      inner.texto(post.assinatura, { tamanho: 18 * u, cor: c.suave, italico: true, lh: 1.35 }, 8 * u);
    }
    if (post.editado && !inner.cheio) inner.texto(editadoTexto(post.editado), { tamanho: 17 * u, cor: c.suave, italico: true, lh: 1.3 }, 6 * u);
    f.cortadas += inner.cortadas;
    const minAutor = largo ? (post.cargo ? 232 : 200) * u : 0;
    const fimPost = Math.min(f.fim, Math.max(inner.y + 8 * u, topo + cabH + minAutor));
    const h = fimPost - topo;
    const out = [rect(x0, topo, W, h, fundo, 3 * u, { traco: c.linha, larguraTraco: 1 }), rect(x0, topo, W, cabH, c.cabecalhoPost, 0, { cantos: [3 * u, 3 * u, 0, 0] })];
    const nomeAut = bloco(ctx, post.autor, { w: (largo ? colW - 20 * u : W * 0.5), tamanho: 21 * u, peso: 800, cor: c.link, maxLinhas: 1, lh: 1.2 });
    const enviado = bloco(ctx, `#${i + 1}  ·  ${post.data ? `Enviado: ${post.data}` : 'Enviado'}`, { w: largo ? W - colW - 160 * u : W - 120 * u, tamanho: 17 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    const qtd = 3 + (sementeDe(post.autor) % 2400);
    if (largo) {
      out.push(nomeAut.fazer(x0 + 16 * u, topo + (cabH - nomeAut.h) / 2));
      out.push(enviado.fazer(tx, topo + (cabH - enviado.h) / 2));
      out.push(icone('citar', x0 + W - 46 * u, topo + (cabH - 24 * u) / 2, 24 * u, c.icone));
      out.push(rect(x0 + colW, topo + cabH, Math.max(1, u), h - cabH, c.linha));
      let ay = topo + cabH + 16 * u;
      if (post.cargo) {
        const cg = bloco(ctx, post.cargo, { w: colW - 32 * u, tamanho: 17 * u, peso: 600, cor: c.destaque, maxLinhas: 2, lh: 1.25 });
        out.push(cg.fazer(x0 + 16 * u, ay));
        ay += cg.h + 10 * u;
      }
      const av = Math.min(130 * u, colW - 32 * u);
      if (ay + av < fimPost) {
        if (post.avatar) out.push({ tipo: 'imagem', x: x0 + 16 * u, y: ay, w: av, h: av, src: post.avatar, raio: 0, rotulo: 'avatar', preenche: c.citacao });
        else out.push(rect(x0 + 16 * u, ay, av, av, corDoRemetente(post.autor)), centrado(bloco(ctx, inicial(post.autor), { w: av, tamanho: av * 0.5, peso: 800, cor: '#ffffff', lh: 1.1 }), x0 + 16 * u, av, ay + av * 0.22));
        out.push(rect(x0 + 16 * u, ay, av, av, null, 0, { traco: c.linha, larguraTraco: 2 }));
        ay += av + 12 * u;
      }
      const est = bloco(ctx, `Mensagens: ${formataNumero(qtd)}`, { w: colW - 32 * u, tamanho: 16 * u, cor: c.suave, maxLinhas: 1, lh: 1.3 });
      if (ay + est.h < fimPost) out.push(est.fazer(x0 + 16 * u, ay));
    } else {
      const av = 58 * u;
      const ay = topo + (cabH - av) / 2;
      if (post.avatar) out.push({ tipo: 'imagem', x: x0 + 14 * u, y: ay, w: av, h: av, src: post.avatar, raio: 0, rotulo: 'avatar', preenche: c.citacao });
      else out.push(rect(x0 + 14 * u, ay, av, av, corDoRemetente(post.autor)), centrado(bloco(ctx, inicial(post.autor), { w: av, tamanho: av * 0.5, peso: 800, cor: '#ffffff', lh: 1.1 }), x0 + 14 * u, av, ay + av * 0.22));
      const ax = x0 + 14 * u + av + 14 * u;
      const cg = post.cargo ? bloco(ctx, post.cargo, { w: W - av - 80 * u, tamanho: 16 * u, peso: 600, cor: c.destaque, maxLinhas: 1, lh: 1.2 }) : null;
      const hh = nomeAut.h + (cg?.h ?? 0) + enviado.h;
      let yy = topo + (cabH - hh) / 2;
      out.push(nomeAut.fazer(ax, yy));
      yy += nomeAut.h;
      if (cg) { out.push(cg.fazer(ax, yy)); yy += cg.h; }
      out.push(enviado.fazer(ax, yy));
      out.push(icone('citar', x0 + W - 42 * u, topo + (cabH - 24 * u) / 2, 24 * u, c.icone));
    }
    f.prims.push(...out, ...inner.prims);
    f.y = fimPost + 16 * u;
    if (inner.cheio) f.cheio = true;
  });
  prims.push(...f.prims);
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, f.y - caixa.y), cortadas: f.cortadas, suportado: true };
}
