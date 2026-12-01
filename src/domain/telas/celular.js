/**
 * Telas do próprio celular (T7), que são pistas por si: a tela de bloqueio, o registro de chamadas,
 * a linha do tempo de localização, a galeria, o app de notas e o comprovante de um banco fictício.
 *
 * Pele `sistema` (o celular genérico, claro e escuro) e `banco` (a cor da marca vem do nome do banco).
 * Tudo lê de cima para baixo: o que não cabe fica de fora e entra em `cortadas` (itens, linhas ou fotos).
 */
import { inicial, rect, icone, circulo, bloco, centrado, barraStatus, horaDoPrint, sementeDe, sorteio } from './base.js';
import { corDoRemetente, corDoBanco } from './peles.js';

// ── Peças comuns ─────────────────────────────────────────────────────────────

const linha = (ctx, x, y, w, cor) => rect(x, y, w, Math.max(1, ctx.u), cor);

/** Avatar redondo: a inicial na cor do nome, ou a silhueta quando não há nome. */
function avatarNome(ctx, nome, x, y, d) {
  const { c } = ctx;
  if (!nome) return [circulo(x, y, d, c.avatar), icone('pessoa', x + d * 0.2, y + d * 0.2, d * 0.6, c.textoAvatar ?? '#ffffff')];
  const tam = d * 0.44;
  return [
    circulo(x, y, d, corDoRemetente(nome)),
    centrado(bloco(ctx, inicial(nome), { w: d, tamanho: tam, peso: 600, cor: '#ffffff', lh: 1.1 }), x, d, y + (d - tam * 1.1) / 2),
  ];
}

/** Barra de abas do app (ícone e rótulo), com a aba `ativa` na cor de destaque. Devolve `{ h, prims }`. */
function barraDeAbas(ctx, caixa, abas, ativa, corAtiva) {
  const { u, c } = ctx;
  const h = 128 * u;
  const y = caixa.y + caixa.h - h;
  const prims = [rect(caixa.x, y, caixa.w, h, c.abas ?? c.fundo), linha(ctx, caixa.x, y, caixa.w, c.linha)];
  const passo = caixa.w / abas.length;
  abas.forEach(([ic, rotulo], i) => {
    const cor = i === ativa ? corAtiva : c.inativo ?? c.suave;
    const cx = caixa.x + passo * i + passo / 2;
    const tamIc = 44 * u;
    prims.push(icone(ic, cx - tamIc / 2, y + 16 * u, tamIc, cor));
    const b = bloco(ctx, rotulo, { w: passo - 8 * u, tamanho: 19 * u, peso: 500, cor, maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(b, cx - passo / 2, passo, y + 66 * u));
  });
  // a barrinha de gestos do aparelho
  prims.push(rect(caixa.x + caixa.w / 2 - 120 * u, caixa.y + caixa.h - 18 * u, 240 * u, 8 * u, c.texto, 4 * u, { opacidade: 0.85 }));
  return { h, prims };
}

/** Minutos entre duas horas `HH:MM` (passando da meia-noite, soma um dia); null se faltar uma. */
function minutosEntre(a, b) {
  const m = s => {
    const r = /^(\d{1,2}):(\d{2})/.exec(String(s ?? '').trim());
    return r ? Number(r[1]) * 60 + Number(r[2]) : null;
  };
  const x = m(a);
  const y = m(b);
  if (x === null || y === null) return null;
  return y >= x ? y - x : y + 1440 - x;
}

function duracaoLegivel(min) {
  if (min === null || min === undefined) return '';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

// ── Bloqueio ─────────────────────────────────────────────────────────────────

const PAPEL_PADRAO = {
  claro: ['#1f3166', '#5d4a8f', '#c9847f'],
  escuro: ['#070b19', '#1f1838', '#4a2241'],
};

/** O ícone de um app fictício: um glifo conhecido pelo nome, ou a inicial na cor do nome. */
function iconeDoApp(ctx, app, x, y, d) {
  const n = String(app).toLowerCase();
  const raio = d * 0.26;
  const glifo = [
    [/telefone|chamada|liga/, 'telefone', '#2fb35a'],
    [/mensage|sms|torpedo/, 'comentario', '#3a8ef0'],
    [/tucano/, 'comentario', '#0f5f56'],
    [/correio azul/, 'compartilhar', '#1d5fa8'],
    [/mail|e-mail|correio/, 'caixa-entrada', '#c5543a'],
    [/banco|pagamento|carteira/, 'escudo', corDoBanco(app)],
    [/foto|galeria|câmera|camera/, 'imagem', '#e0912f'],
    [/calend|agenda|lembrete/, 'calendario', '#e0533f'],
    [/mapa|localiza|rota/, 'pino', '#3b9c6e'],
    [/nota/, 'nota-nova', '#c7940a'],
    [/retrato/, 'camera', '#d6336c'],
    [/mural/, 'comentario', '#1f8fd6'],
  ].find(([re]) => re.test(n));
  if (glifo) {
    const [, ic, cor] = glifo;
    return [rect(x, y, d, d, cor, raio), icone(ic, x + d * 0.2, y + d * 0.2, d * 0.6, '#ffffff')];
  }
  const tam = d * 0.5;
  return [
    rect(x, y, d, d, corDoRemetente(app), raio),
    centrado(bloco(ctx, inicial(app), { w: d, tamanho: tam, peso: 700, cor: '#ffffff', lh: 1.1 }), x, d, y + (d - tam * 1.1) / 2),
  ];
}

/** Bateria desenhada com o nível; vermelha a 10 % ou menos. */
function bateria(ctx, x, y, nivel, cor) {
  const { u } = ctx;
  const w = 46 * u;
  const h = 22 * u;
  const pad = 3.5 * u;
  const baixa = nivel <= 10;
  const cheio = Math.max(baixa ? 3 * u : 0, (w - 2 * pad) * (nivel / 100));
  return [
    rect(x, y, w, h, null, 6 * u, { traco: cor, larguraTraco: 2, opacidade: 0.55 }),
    rect(x + w + 2 * u, y + h * 0.32, 3.5 * u, h * 0.36, cor, 2 * u, { opacidade: 0.55 }),
    rect(x + pad, y + pad, cheio, h - 2 * pad, baixa ? '#ff453a' : cor, 3 * u),
  ];
}

export function diagramarBloqueio(ctx, dados, caixa) {
  const { u, p } = ctx;
  const s = n => n * u;
  const escuro = p.tema === 'escuro';
  const branco = '#ffffff';
  const prims = [];
  const { x: X, y: Y, w: W, h: H } = caixa;

  // papel de parede: a foto escolhida ou o degradê do aparelho; véus no alto e embaixo para ler por cima
  if (dados.papelDeParede) prims.push({ tipo: 'imagem', x: X, y: Y, w: W, h: H, src: dados.papelDeParede, raio: 0, rotulo: 'papel', preenche: '#2a2d3a' });
  else prims.push(rect(X, Y, W, H, PAPEL_PADRAO[p.tema][0], 0, { gradiente: { cores: PAPEL_PADRAO[p.tema], angulo: 160 } }));
  prims.push(rect(X, Y, W, H * 0.45, null, 0, { gradiente: { cores: [`rgba(0, 0, 0, ${escuro ? 0.5 : 0.36})`, 'rgba(0, 0, 0, 0)'] } }));
  prims.push(rect(X, Y + H * 0.55, W, H * 0.45, null, 0, { gradiente: { cores: ['rgba(0, 0, 0, 0)', `rgba(0, 0, 0, ${escuro ? 0.55 : 0.42})`] } }));

  // barra de status: operadora à esquerda; sinal, wi-fi, porcentagem e bateria à direita
  const hS = ctx.status || s(48);
  if (dados.operadora) {
    const op = bloco(ctx, dados.operadora, { w: W * 0.45, tamanho: s(22), peso: 600, cor: branco, maxLinhas: 1, lh: 1.2 });
    prims.push(op.fazer(X + s(32), Y + (hS - op.h) / 2));
  }
  let xd = X + W - s(32) - s(52);
  const nivel = dados.bateria;
  prims.push(...bateria(ctx, xd, Y + (hS - s(22)) / 2, nivel, branco));
  const pct = bloco(ctx, `${nivel}%`, { w: s(90), tamanho: s(22), peso: 600, cor: nivel <= 10 ? '#ff6961' : branco, maxLinhas: 1, lh: 1.2 });
  xd -= pct.w + s(8);
  prims.push(pct.fazer(xd, Y + (hS - pct.h) / 2));
  for (const ic of ['wifi', 'sinal']) {
    xd -= s(32);
    prims.push(icone(ic, xd, Y + (hS - s(26)) / 2, s(26), branco));
  }

  // cadeado, data e o relógio grande
  const sombra = 'rgba(0, 0, 0, 0.35)';
  let y = Y + hS + s(26);
  prims.push(icone('cadeado', X + W / 2 - s(17), y, s(34), branco));
  y += s(34) + s(18);
  if (dados.data) {
    const d = bloco(ctx, dados.data, { w: W - s(64), tamanho: s(30), peso: 600, cor: branco, align: 'center', maxLinhas: 1, lh: 1.2 });
    prims.push({ ...centrado(d, X, W, y), sombra });
    y += d.h + s(8);
  }
  const tamRelogio = Math.min(s(200), W * 0.3);
  const rel = bloco(ctx, dados.hora, { w: W, tamanho: tamRelogio, peso: 600, cor: branco, align: 'center', maxLinhas: 1, lh: 1.08 });
  prims.push({ ...centrado(rel, X, W, y - tamRelogio * 0.04), sombra });
  y += rel.h + s(40);

  // a pilha de notificações (as chamadas perdidas no alto), até os botões de baixo
  const botao = s(100);
  const fimPilha = Y + H - s(64) - botao - s(28);
  const itens = [];
  if (dados.chamadasPerdidas > 0) {
    const n = dados.chamadasPerdidas;
    itens.push({ app: 'Telefone', titulo: 'Chamadas perdidas', texto: n === 1 ? '1 chamada perdida' : `${n} chamadas perdidas`, hora: '' });
  }
  itens.push(...dados.notificacoes);
  const mx = s(22);
  const cw = W - 2 * mx;
  const pad = s(24);
  const ic = s(56);
  const tx = mx + pad + ic + s(20);
  const corCartao = escuro ? 'rgba(30, 30, 34, 0.8)' : 'rgba(246, 246, 248, 0.84)';
  const corTexto = escuro ? '#f2f2f4' : '#111214';
  const corSuave = escuro ? 'rgba(242, 242, 244, 0.62)' : 'rgba(17, 18, 20, 0.58)';
  const cartoes = itens.map(n => {
    const larg = cw - (tx - mx) - pad;
    const hora = n.hora ? bloco(ctx, n.hora, { w: s(160), tamanho: s(21), cor: corSuave, align: 'right', maxLinhas: 1, lh: 1.25 }) : null;
    const app = bloco(ctx, n.app, { w: larg - (hora ? hora.w + s(12) : 0), tamanho: s(21), peso: 500, cor: corSuave, maxLinhas: 1, lh: 1.25 });
    const tit = n.titulo ? bloco(ctx, n.titulo, { w: larg, tamanho: s(27), peso: 700, cor: corTexto, maxLinhas: 1, lh: 1.25 }) : null;
    const txt = bloco(ctx, n.texto, { w: larg, tamanho: s(27), cor: corTexto, maxLinhas: 4, lh: 1.28 });
    const h = pad + app.h + s(2) + (tit ? tit.h : 0) + txt.h + pad;
    return {
      h,
      fazer: yc => {
        const out = [rect(X + mx, yc, cw, h, corCartao, s(30))];
        out.push(...iconeDoApp(ctx, n.app, X + mx + pad, yc + pad, ic));
        let yy = yc + pad;
        out.push(app.fazer(X + tx, yy));
        if (hora) out.push(hora.fazer(X + mx + cw - pad - hora.w, yy));
        yy += app.h + s(2);
        if (tit) { out.push(tit.fazer(X + tx, yy)); yy += tit.h; }
        out.push(txt.fazer(X + tx, yy));
        return out;
      },
    };
  });
  const gap = s(14);
  let cortadas = 0;
  const visiveis = [];
  for (let i = 0; i < cartoes.length; i++) {
    const resto = cartoes.length - i - 1;
    const espiar = resto > 0 ? s(24) : 0; // as de baixo aparecem empilhadas atrás da última
    if (y + cartoes[i].h + espiar > fimPilha) { cortadas = cartoes.length - i; break; }
    visiveis.push({ c: cartoes[i], y });
    y += cartoes[i].h + gap;
  }
  if (cortadas > 0 && visiveis.length) {
    // só a borda de baixo das de trás aparece, sem passar por baixo do cartão (que é translúcido)
    const ult = visiveis[visiveis.length - 1];
    const yb = ult.y + ult.c.h;
    prims.push(rect(X + mx + s(22), yb, cw - s(44), s(13), corCartao, 0, { cantos: [0, 0, s(16), s(16)], opacidade: 0.8 }));
    if (cortadas > 1) prims.push(rect(X + mx + s(44), yb + s(13), cw - s(88), s(11), corCartao, 0, { cantos: [0, 0, s(13), s(13)], opacidade: 0.55 }));
  }
  for (const v of visiveis) prims.push(...v.c.fazer(v.y));

  // lanterna e câmera; a barrinha de gestos
  const yb = Y + H - s(64) - botao;
  for (const [nomeIc, xb] of [['lanterna', X + s(72)], ['camera', X + W - s(72) - botao]]) {
    prims.push(circulo(xb, yb, botao, 'rgba(0, 0, 0, 0.34)'));
    prims.push(icone(nomeIc, xb + botao * 0.27, yb + botao * 0.27, botao * 0.46, branco));
  }
  prims.push(rect(X + W / 2 - s(130), Y + H - s(22), s(260), s(9), branco, s(4.5)));
  return { primitivas: prims, alturaUsada: H, cortadas, suportado: true };
}

// ── Chamadas ─────────────────────────────────────────────────────────────────

const ROTULO_CHAMADA = { perdida: 'Perdida', recebida: 'Recebida', feita: 'Feita' };
const ICONE_CHAMADA = { perdida: 'chamada-perdida', recebida: 'chamada-recebida', feita: 'chamada-feita' };

export function diagramarChamadas(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const s = n => n * u;
  const escuro = p.tema === 'escuro';
  const { x: X, y: Y, w: W, h: H } = caixa;
  const m = s(32);
  const prims = [rect(X, Y, W, H, c.fundo)];
  let y = Y + ctx.status;

  // Editar · [Todas | Perdidas]
  const topoH = s(84);
  const ed = bloco(ctx, 'Editar', { w: s(160), tamanho: s(30), cor: c.destaque, maxLinhas: 1, lh: 1.2 });
  prims.push(ed.fazer(X + m, y + (topoH - ed.h) / 2));
  const segW = Math.min(s(320), W - s(360));
  const segH = s(58);
  const sx = X + (W - segW) / 2;
  const sy = y + (topoH - segH) / 2;
  prims.push(rect(sx, sy, segW, segH, c.campo, s(16)));
  prims.push(rect(sx + s(4), sy + s(4), segW / 2 - s(4), segH - s(8), escuro ? '#3a3a3f' : '#ffffff', s(13), { sombra: escuro ? null : 'rgba(0, 0, 0, 0.08)' }));
  for (const [i, rot] of ['Todas', 'Perdidas'].entries()) {
    const b = bloco(ctx, rot, { w: segW / 2, tamanho: s(25), peso: i === 0 ? 600 : 500, cor: c.texto, maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(b, sx + (segW / 2) * i, segW / 2, sy + (segH - b.h) / 2));
  }
  y += topoH;
  const tit = bloco(ctx, 'Recentes', { w: W - 2 * m, tamanho: s(64), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.15 });
  prims.push(tit.fazer(X + m, y));
  y += tit.h + s(14);

  const abas = barraDeAbas(ctx, caixa, [['estrela', 'Favoritos'], ['relogio', 'Recentes'], ['pessoa', 'Contatos'], ['teclado', 'Teclado']], 1, c.destaque);
  const fim = Y + H - abas.h;

  const linhaH = s(124);
  const av = s(76);
  const tx = X + m + av + s(24);
  const direita = X + W - m;
  let cortadas = 0;
  let dataAtual = null;
  const lista = dados.chamadas;
  for (let i = 0; i < lista.length; i++) {
    const ch = lista[i];
    const cabe = h => y + h <= fim + 1e-6;
    if (ch.data && ch.data !== dataAtual) {
      const sec = bloco(ctx, ch.data, { w: W - 2 * m, tamanho: s(26), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
      const hSec = sec.h + s(30);
      if (!cabe(hSec + linhaH)) { cortadas = lista.length - i; break; }
      prims.push(sec.fazer(X + m, y + s(18)));
      y += hSec;
      dataAtual = ch.data;
    }
    if (!cabe(linhaH)) { cortadas = lista.length - i; break; }
    const perdida = ch.tipo === 'perdida';
    prims.push(...avatarNome(ctx, ch.nome, X + m, y + (linhaH - av) / 2, av));
    // à direita: hora e o "i"
    const tamI = s(42);
    prims.push(icone('info', direita - tamI, y + (linhaH - tamI) / 2, tamI, c.destaque));
    const hora = bloco(ctx, ch.hora, { w: s(220), tamanho: s(25), cor: c.suave, align: 'right', maxLinhas: 1, lh: 1.2 });
    const xHora = direita - tamI - s(16) - hora.w;
    prims.push(hora.fazer(xHora, y + (linhaH - hora.h) / 2));
    // nome (vermelho se perdida, com as vezes) e a linha de baixo
    const larg = xHora - s(14) - tx;
    const nomeTxt = `${ch.nome || ch.numero}${ch.vezes > 1 ? ` (${ch.vezes})` : ''}`;
    const nome = bloco(ctx, nomeTxt, { w: larg, tamanho: s(31), peso: 600, cor: perdida ? c.perdida : c.texto, maxLinhas: 1, lh: 1.25 });
    const tipo = ch.tipo ?? 'recebida';
    const partes = [ROTULO_CHAMADA[tipo]];
    if (ch.nome && ch.numero) partes.push(ch.numero);
    if (!perdida && ch.duracao) partes.push(ch.duracao);
    const tamIc = s(24);
    const sub = bloco(ctx, partes.join(' · '), { w: larg - tamIc - s(8), tamanho: s(24), cor: c.suave, maxLinhas: 1, lh: 1.25 });
    const hT = nome.h + s(4) + sub.h;
    const yt = y + (linhaH - hT) / 2;
    prims.push(nome.fazer(tx, yt));
    prims.push(icone(ICONE_CHAMADA[tipo], tx, yt + nome.h + s(4) + (sub.h - tamIc) / 2, tamIc, perdida ? c.perdida : c.suave));
    prims.push(sub.fazer(tx + tamIc + s(8), yt + nome.h + s(4)));
    const proxima = lista[i + 1];
    if (proxima && !(proxima.data && proxima.data !== dataAtual)) prims.push(linha(ctx, tx, y + linhaH - Math.max(1, u), direita - tx + m, c.linha));
    y += linhaH;
  }
  if (!lista.length) {
    const b = bloco(ctx, 'Nenhuma chamada recente', { w: W - 2 * m, tamanho: s(28), cor: c.suave, align: 'center', maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(b, X, W, y + s(120)));
  }
  prims.push(...abas.prims);
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(lista[0]?.hora), c.fundo, c.texto));
  return { primitivas: prims, alturaUsada: Math.min(H, y - Y), cortadas, suportado: true };
}

// ── Localização ──────────────────────────────────────────────────────────────

const MODOS = {
  'a-pe': ['a-pe', 'A pé'],
  carro: ['carro', 'De carro'],
  onibus: ['onibus', 'De ônibus'],
  bicicleta: ['bicicleta', 'De bicicleta'],
  metro: ['metro', 'De metrô'],
};

/** Pontos do trajeto dentro do mapa: seguem da esquerda para a direita, com altura sorteada pela semente. */
function pontosDoMapa(n, area, rnd) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const fx = n === 1 ? 0.5 : (i + 0.5) / n + (rnd() - 0.5) * (0.5 / n);
    const fy = 0.18 + rnd() * 0.64;
    pts.push({ x: area.x + area.w * Math.min(0.92, Math.max(0.08, fx)), y: area.y + area.h * fy });
  }
  return pts;
}

/** Marcador numerado (o mesmo no mapa e na linha do tempo); o último lugar sai em vermelho. */
function marcador(ctx, cx, cy, n, cor) {
  const { u } = ctx;
  const d = 42 * u;
  const b = bloco(ctx, String(n), { w: d, tamanho: 22 * u, peso: 700, cor: '#ffffff', lh: 1.1 });
  return [
    circulo(cx - d / 2 - 3 * u, cy - d / 2 - 3 * u, d + 6 * u, '#ffffff'),
    circulo(cx - d / 2, cy - d / 2, d, cor),
    centrado(b, cx - d / 2, d, cy - b.h / 2),
  ];
}

export function diagramarLocalizacao(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const s = n => n * u;
  const escuro = p.tema === 'escuro';
  const { x: X, y: Y, w: W, h: H } = caixa;
  const m = s(32);
  const prims = [rect(X, Y, W, H, c.fundo)];
  let y = Y + ctx.status;

  // topo: voltar, título e calendário; o dia com as setas
  const topoH = s(88);
  prims.push(icone('chevron-esquerda', X + s(20), y + (topoH - s(40)) / 2, s(40), c.destaque));
  const t = bloco(ctx, 'Linha do tempo', { w: W - s(200), tamanho: s(32), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(centrado(t, X, W, y + (topoH - t.h) / 2));
  prims.push(icone('calendario', X + W - s(20) - s(40), y + (topoH - s(40)) / 2, s(40), c.destaque));
  y += topoH;
  if (dados.data) {
    const dh = s(64);
    const d = bloco(ctx, dados.data, { w: W - s(200), tamanho: s(27), peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(d, X, W, y + (dh - d.h) / 2));
    prims.push(icone('chevron-esquerda', X + W / 2 - d.w / 2 - s(56), y + (dh - s(30)) / 2, s(30), c.suave));
    prims.push(icone('chevron-direita', X + W / 2 + d.w / 2 + s(26), y + (dh - s(30)) / 2, s(30), c.suave));
    y += dh;
  }

  // o mapa com o trajeto
  const lugares = dados.lugares;
  const semente = sementeDe(`${dados.data ?? ''}|${lugares.map(l => l.nome).join('|')}`);
  const rnd = sorteio(semente);
  const mapaH = Math.min(H * 0.3, W * 0.72);
  const area = { x: X, y, w: W, h: mapaH };
  prims.push(rect(X, y, W, mapaH, c.mapa, 0, { padrao: 'mapa', corPadrao: c.ruas, semente }));
  const pts = pontosDoMapa(Math.max(1, lugares.length), area, rnd);
  const corUltimo = c.perdida;
  if (lugares.length > 1) {
    // pelas ruas: anda na horizontal e depois na vertical; a pé, tracejado. Primeiro as bordas, depois as linhas,
    // para uma perna não cobrir a outra na esquina
    const pernas = pts.slice(1).map((b, k) => {
      const a = pts[k];
      return { d: `M ${a.x} ${a.y} L ${b.x} ${a.y} L ${b.x} ${b.y}`, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y), aPe: lugares[k + 1].modo === 'a-pe' };
    });
    for (const pe of pernas) prims.push({ tipo: 'caminho', x: pe.x, y: pe.y, w: pe.w, h: pe.h, d: pe.d, traco: escuro ? '#0c0c0e' : '#ffffff', larguraTraco: s(15) });
    for (const pe of pernas) prims.push({ tipo: 'caminho', x: pe.x, y: pe.y, w: pe.w, h: pe.h, d: pe.d, traco: c.trajeto, larguraTraco: s(8), ...(pe.aPe ? { tracejado: [s(2), s(14)] } : {}) });
  }
  pts.forEach((pt, i) => {
    if (i >= lugares.length) return;
    prims.push(...marcador(ctx, pt.x, pt.y, i + 1, i === lugares.length - 1 && lugares.length > 1 ? corUltimo : c.trajeto));
  });
  y += mapaH;

  // resumo do dia
  const primeira = lugares.find(l => l.chegada)?.chegada;
  const ultima = [...lugares].reverse().find(l => l.saida || l.chegada);
  const fimDia = ultima ? ultima.saida || ultima.chegada : null;
  const resumo = [`${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'}`];
  if (primeira && fimDia && fimDia !== primeira) resumo.push(`${primeira} – ${fimDia}`);
  const rs = bloco(ctx, resumo.join(' · '), { w: W - 2 * m, tamanho: s(24), peso: 500, cor: c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(rs.fazer(X + m, y + s(22)));
  y += rs.h + s(44);

  // a linha do tempo
  const colHora = s(96);
  const cxPonto = X + m + colHora + s(30);
  const tx = cxPonto + s(40);
  const larg = X + W - m - tx;
  const fim = Y + H - s(24);
  const trilhos = [];
  const corpo = [];
  let cortadas = 0;
  let yAnterior = null;
  for (let i = 0; i < lugares.length; i++) {
    const l = lugares[i];
    // o deslocamento até aqui
    let hMov = 0;
    let mov = null;
    if (i > 0) {
      const minutos = minutosEntre(lugares[i - 1].saida, l.chegada);
      const modo = l.modo ? MODOS[l.modo] : null;
      const txt = [modo?.[1], minutos !== null && minutos > 0 ? duracaoLegivel(minutos) : null].filter(Boolean).join(' · ');
      if (txt) {
        mov = { b: bloco(ctx, txt, { w: larg - s(44), tamanho: s(23), cor: c.suave, maxLinhas: 1, lh: 1.2 }), ic: modo?.[0] };
        hMov = s(66);
      } else hMov = s(20);
    }
    const nome = bloco(ctx, l.nome, { w: larg, tamanho: s(30), peso: 700, cor: c.texto, maxLinhas: 2, lh: 1.22 });
    // endereço e permanência numa linha; a hora de chegada e a de saída ficam na coluna da esquerda
    const estadia = minutosEntre(l.chegada, l.saida);
    const det = [l.endereco, estadia ? duracaoLegivel(estadia) : null].filter(Boolean).join(' · ');
    const end = det ? bloco(ctx, det, { w: larg, tamanho: s(24), cor: c.suave, maxLinhas: 2, lh: 1.28 }) : null;
    const hc = l.chegada ? bloco(ctx, l.chegada, { w: colHora, tamanho: s(25), peso: 600, cor: c.texto, align: 'right', maxLinhas: 1, lh: 1.2 }) : null;
    const hs = l.saida ? bloco(ctx, l.saida, { w: colHora, tamanho: s(23), cor: c.suave, align: 'right', maxLinhas: 1, lh: 1.2 }) : null;
    const hLugar = Math.max(s(48), nome.h + (end ? end.h + s(2) : 0), (hc?.h ?? 0) + (hs?.h ?? 0)) + s(16);
    if (y + hMov + hLugar > fim) { cortadas = lugares.length - i; break; }
    if (mov) {
      const ym = y + (hMov - mov.b.h) / 2;
      if (mov.ic) corpo.push(icone(mov.ic, tx, ym + (mov.b.h - s(32)) / 2, s(32), c.suave));
      corpo.push(mov.b.fazer(tx + (mov.ic ? s(44) : 0), ym));
    }
    y += hMov;
    const cy = y + s(21);
    if (yAnterior !== null) trilhos.push(rect(cxPonto - s(2.5), yAnterior, s(5), cy - yAnterior, escuro ? '#3a3d44' : '#d5d8de', s(2.5)));
    yAnterior = cy;
    const yTopo = cy - nome.h / Math.max(1, nome.linhas) / 2;
    if (hc) corpo.push(hc.fazer(X + m + colHora - hc.w, yTopo));
    if (hs) corpo.push(hs.fazer(X + m + colHora - hs.w, yTopo + (hc?.h ?? 0)));
    corpo.push(...marcador(ctx, cxPonto, cy, i + 1, i === lugares.length - 1 && lugares.length > 1 ? corUltimo : c.trajeto));
    corpo.push(nome.fazer(tx, yTopo));
    if (end) corpo.push(end.fazer(tx, yTopo + nome.h + s(2)));
    y += hLugar;
  }
  if (!lugares.length) {
    const b = bloco(ctx, 'Nenhum lugar registrado neste dia', { w: W - 2 * m, tamanho: s(26), cor: c.suave, align: 'center', maxLinhas: 1, lh: 1.2 });
    corpo.push(centrado(b, X, W, y + s(40)));
  }
  prims.push(...trilhos, ...corpo);
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(fimDia), c.fundo, c.texto));
  return { primitivas: prims, alturaUsada: Math.min(H, y - Y), cortadas, suportado: true };
}

// ── Galeria ──────────────────────────────────────────────────────────────────

export function diagramarGaleria(ctx, dados, caixa) {
  const { u, c } = ctx;
  const s = n => n * u;
  const { x: X, y: Y, w: W, h: H } = caixa;
  const m = s(32);
  const prims = [rect(X, Y, W, H, c.fundo)];
  let y = Y + ctx.status + s(18);
  const fotos = dados.fotos;
  const album = dados.album || 'Recentes';
  const excluidos = /exclu|apagad|lixeira/i.test(album);

  // título, contagem e "Selecionar"
  const sel = bloco(ctx, 'Selecionar', { w: s(220), tamanho: s(24), peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  const selW = sel.w + s(40);
  const selH = s(56);
  // o título encolhe para caber numa linha ("Excluídos recentemente")
  let tit = null;
  for (const tam of [54, 46, 40, 34]) {
    tit = bloco(ctx, album, { w: W - 2 * m - selW - s(20), tamanho: s(tam), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.15 });
    if (!tit.cortadas) break;
  }
  prims.push(tit.fazer(X + m, y));
  prims.push(rect(X + W - m - selW, y + (tit.h - selH) / 2, selW, selH, c.campo, selH / 2));
  prims.push(sel.fazer(X + W - m - selW + s(20), y + (tit.h - sel.h) / 2));
  y += tit.h;
  const nVideos = fotos.filter(f => f.video).length;
  const nFotos = fotos.length - nVideos;
  const conta = [nFotos ? `${nFotos} ${nFotos === 1 ? 'foto' : 'fotos'}` : null, nVideos ? `${nVideos} ${nVideos === 1 ? 'vídeo' : 'vídeos'}` : null].filter(Boolean).join(', ') || 'Nenhum item';
  const ct = bloco(ctx, conta, { w: W - 2 * m, tamanho: s(24), cor: c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(ct.fazer(X + m, y + s(4)));
  y += ct.h + s(22);

  // o aviso da lixeira ("apagados para sempre em 30 dias")
  const aviso = dados.aviso || (excluidos ? 'Os itens mostram quantos dias faltam até serem apagados para sempre.' : null);
  if (aviso) {
    const b = bloco(ctx, aviso, { w: W - 2 * m - s(88), tamanho: s(23), cor: c.suave, maxLinhas: 3, lh: 1.3 });
    const h = b.h + s(32);
    prims.push(rect(X + m, y, W - 2 * m, h, c.campo, s(18)));
    prims.push(icone(excluidos ? 'lixeira' : 'info', X + m + s(22), y + (h - s(34)) / 2, s(34), c.suave));
    prims.push(b.fazer(X + m + s(72), y + s(16)));
    y += h + s(20);
  }
  // dias até apagar: o da foto (`data: '12 dias'`), ou contados a partir do prazo do aviso (30, se não houver)
  const prazo = Number(/(\d+)\s*dias?/i.exec(aviso ?? '')?.[1] ?? 30);
  let nApagadas = 0;
  const diasDe = f => {
    const proprio = /(\d+)\s*dias?/i.exec(f.data ?? '')?.[1];
    const n = proprio ? Number(proprio) : Math.max(1, prazo - 1 - Math.round(nApagadas * 1.7));
    nApagadas += 1;
    return n === 1 ? '1 dia' : `${n} dias`;
  };

  const abas = barraDeAbas(ctx, caixa, [['imagem', 'Fotos'], ['grade', 'Álbuns'], ['lupa', 'Buscar']], excluidos ? 1 : 0, c.destaque);
  const fim = Y + H - abas.h;
  const cols = Math.max(3, Math.round(W / u / 240));
  const gap = s(4);
  const lado = (W - gap * (cols - 1)) / cols;
  let cortadas = 0;
  let col = 0;
  let dataAtual = null;
  for (let i = 0; i < fotos.length; i++) {
    const f = fotos[i];
    if (f.data && f.data !== dataAtual && !excluidos && !/^\d+\s*dias?$/i.test(f.data)) {
      // nova seção de data: fecha a linha e põe o cabeçalho
      if (col > 0) { y += lado + gap; col = 0; }
      const sec = bloco(ctx, f.data, { w: W - 2 * m, tamanho: s(28), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
      if (y + sec.h + s(28) + lado > fim) { cortadas = fotos.length - i; break; }
      prims.push(sec.fazer(X + m, y + s(10)));
      y += sec.h + s(28);
      dataAtual = f.data;
    }
    if (y + lado > fim + 1e-6) { cortadas = fotos.length - i; break; }
    const x = X + col * (lado + gap);
    const apagada = f.apagada || excluidos;
    prims.push({ tipo: 'imagem', x, y, w: lado, h: lado, src: f.imagem, raio: 0, rotulo: 'foto', preenche: c.campo, ...(f.apagada && !excluidos ? { opacidade: 0.4 } : {}) });
    if (f.video) {
      const b = bloco(ctx, f.video, { w: lado, tamanho: s(21), peso: 600, cor: '#ffffff', maxLinhas: 1, lh: 1.2 });
      prims.push({ ...b.fazer(x + lado - s(12) - b.w, y + lado - s(10) - b.h), sombra: 'rgba(0, 0, 0, 0.6)' });
      if (!apagada) prims.push(icone('video', x + s(10), y + lado - s(10) - s(26), s(26), '#ffffff'));
    }
    if (apagada) {
      const b = bloco(ctx, diasDe(f), { w: lado, tamanho: s(21), peso: 600, cor: '#ffffff', maxLinhas: 1, lh: 1.2 });
      const pw = b.w + s(20);
      const ph = b.h + s(8);
      // com a duração do vídeo à direita, o prazo vai para a esquerda
      const px = f.video ? x + s(10) : x + (lado - pw) / 2;
      prims.push(rect(px, y + lado - s(10) - ph, pw, ph, 'rgba(0, 0, 0, 0.55)', ph / 2));
      prims.push(b.fazer(px + s(10), y + lado - s(10) - ph + s(4)));
      if (!excluidos) prims.push(icone('lixeira', x + lado - s(38), y + s(10), s(28), '#ffffff'));
    }
    col += 1;
    if (col === cols) { col = 0; y += lado + gap; }
  }
  if (col > 0) y += lado + gap;
  if (!fotos.length) {
    const b = bloco(ctx, 'Nenhuma foto', { w: W - 2 * m, tamanho: s(28), cor: c.suave, align: 'center', maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(b, X, W, y + s(120)));
  }
  prims.push(...abas.prims);
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(), c.fundo, c.texto));
  return { primitivas: prims, alturaUsada: Math.min(H, y - Y), cortadas, suportado: true };
}

// ── Notas ────────────────────────────────────────────────────────────────────

function listaDeNotas(ctx, dados, area, { status = true, selecionada = null } = {}) {
  const { u, c } = ctx;
  const s = n => n * u;
  const { x: X, y: Y, w: W, h: H } = area;
  const m = s(32);
  const prims = [rect(X, Y, W, H, c.agrupado)];
  let y = Y + (status ? ctx.status : 0);
  const topoH = s(80);
  prims.push(icone('chevron-esquerda', X + s(18), y + (topoH - s(40)) / 2, s(40), c.notas));
  const pastas = bloco(ctx, 'Pastas', { w: s(200), tamanho: s(30), cor: c.notas, maxLinhas: 1, lh: 1.2 });
  prims.push(pastas.fazer(X + s(58), y + (topoH - pastas.h) / 2));
  prims.push(rect(X + W - m - s(52), y + (topoH - s(52)) / 2, s(52), s(52), null, s(26), { traco: c.notas, larguraTraco: 2.4 }));
  prims.push(icone('mais', X + W - m - s(52) + s(10), y + (topoH - s(52)) / 2 + s(10), s(32), c.notas));
  y += topoH;
  const tit = bloco(ctx, 'Notas', { w: W - 2 * m, tamanho: s(64), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.15 });
  prims.push(tit.fazer(X + m, y));
  y += tit.h + s(16);
  const bh = s(66);
  prims.push(rect(X + m, y, W - 2 * m, bh, c.campo, s(18)));
  prims.push(icone('lupa', X + m + s(18), y + (bh - s(32)) / 2, s(32), c.suave));
  const bu = bloco(ctx, 'Buscar', { w: s(300), tamanho: s(28), cor: c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(bu.fazer(X + m + s(64), y + (bh - bu.h) / 2));
  y += bh + s(30);

  // rodapé: contagem e "nova nota"
  const rodH = s(104);
  const yR = Y + H - rodH;
  const fim = yR - s(16);
  const notas = dados.notas;
  const cartaoX = X + m;
  const cartaoW = W - 2 * m;
  const pad = s(26);
  const larg = cartaoW - 2 * pad;
  const linhas = [];
  let cortadas = 0;
  let yy = y;
  for (let i = 0; i < notas.length; i++) {
    const n = notas[i];
    const t = bloco(ctx, n.titulo, { w: larg, tamanho: s(30), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const d = n.data ? bloco(ctx, n.data, { w: larg * 0.45, tamanho: s(25), peso: 500, cor: c.texto, maxLinhas: 1, lh: 1.25 }) : null;
    const pv = bloco(ctx, n.previa || 'Nenhum texto adicional', { w: larg - (d ? d.w + s(14) : 0), tamanho: s(25), cor: c.suave, maxLinhas: 1, lh: 1.25 });
    const h = pad + t.h + s(4) + pv.h + pad;
    if (yy + h > fim) { cortadas = notas.length - i; break; }
    linhas.push({ y: yy, h, sel: selecionada !== null && n.titulo === selecionada, fazer: yl => [t.fazer(cartaoX + pad, yl + pad), ...(d ? [d.fazer(cartaoX + pad, yl + pad + t.h + s(4))] : []), pv.fazer(cartaoX + pad + (d ? d.w + s(14) : 0), yl + pad + t.h + s(4))] });
    yy += h;
  }
  if (linhas.length) {
    prims.push(rect(cartaoX, y, cartaoW, yy - y, c.cartao, s(22)));
    linhas.forEach((l, i) => {
      // no tablet, a nota aberta fica marcada na lista
      if (l.sel) prims.push(rect(cartaoX + s(8), l.y + s(6), cartaoW - s(16), l.h - s(12), c.notas, s(16), { opacidade: 0.3 }));
      prims.push(...l.fazer(l.y));
      if (i < linhas.length - 1) prims.push(linha(ctx, cartaoX + pad, l.y + l.h - Math.max(1, u) / 2, cartaoW - pad, c.linha));
    });
  }
  prims.push(rect(X, yR, W, rodH, c.agrupado), linha(ctx, X, yR, W, c.linha));
  const qtd = bloco(ctx, `${notas.length} ${notas.length === 1 ? 'nota' : 'notas'}`, { w: W / 2, tamanho: s(22), cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(centrado(qtd, X, W, yR + s(26)));
  prims.push(icone('nota-nova', X + W - m - s(44), yR + s(18), s(44), c.notas));
  return { prims, y: yy, cortadas };
}

function notaAberta(ctx, nota, area, { status = true, voltar = true } = {}) {
  const { u, c } = ctx;
  const s = n => n * u;
  const { x: X, y: Y, w: W, h: H } = area;
  const m = s(36);
  const prims = [rect(X, Y, W, H, c.fundo)];
  let y = Y + (status ? ctx.status : 0);
  const topoH = s(80);
  if (voltar) {
    prims.push(icone('chevron-esquerda', X + s(18), y + (topoH - s(40)) / 2, s(40), c.notas));
    const v = bloco(ctx, 'Notas', { w: s(200), tamanho: s(30), cor: c.notas, maxLinhas: 1, lh: 1.2 });
    prims.push(v.fazer(X + s(58), y + (topoH - v.h) / 2));
  }
  prims.push(icone('mais', X + W - s(24) - s(40), y + (topoH - s(40)) / 2, s(40), c.notas));
  prims.push(icone('compartilhar', X + W - s(24) - s(100), y + (topoH - s(38)) / 2, s(38), c.notas));
  y += topoH;
  if (nota.data) {
    const d = bloco(ctx, nota.data, { w: W - 2 * m, tamanho: s(22), cor: c.suave, align: 'center', maxLinhas: 1, lh: 1.2 });
    prims.push(centrado(d, X, W, y + s(4)));
    y += d.h + s(26);
  }
  const rodH = s(96);
  const fim = Y + H - rodH - s(8);
  let cortadas = 0;
  if (nota.titulo) {
    const t = bloco(ctx, nota.titulo, { w: W - 2 * m, tamanho: s(46), peso: 700, cor: c.texto, maxLinhas: 3, lh: 1.2 });
    prims.push(t.fazer(X + m, y));
    y += t.h + s(18);
  }
  if (nota.texto) {
    const tam = s(30);
    const lh = 1.42;
    const n = Math.max(0, Math.floor((fim - y) / (tam * lh)));
    const b = bloco(ctx, nota.texto, { w: W - 2 * m, tamanho: tam, cor: c.texto, maxLinhas: n, lh });
    if (b.linhas) prims.push(b.fazer(X + m, y));
    cortadas = b.cortadas;
    y += b.h;
  }
  // barra de ferramentas da nota
  const yR = Y + H - rodH;
  const ics = ['quadrado', 'camera', 'lapis', 'nota-nova'];
  const passo = (W - 2 * m) / ics.length;
  ics.forEach((ic, i) => prims.push(icone(ic, X + m + passo * i + (passo - s(40)) / 2, yR + (rodH - s(40)) / 2 - s(6), s(40), c.notas)));
  return { prims, y, cortadas };
}

export function diagramarNotas(ctx, dados, caixa) {
  const { u, c } = ctx;
  const aberta = dados.aberta && (dados.aberta.titulo || dados.aberta.texto) ? dados.aberta : null;
  const largo = caixa.w / u >= 1000;
  let r;
  if (aberta && largo && dados.notas.length) {
    // tablet: a lista ao lado da nota aberta
    const wL = Math.round(caixa.w * 0.36);
    const lista = listaDeNotas(ctx, dados, { ...caixa, w: wL }, { selecionada: aberta.titulo ?? null });
    const nota = notaAberta(ctx, aberta, { x: caixa.x + wL, y: caixa.y, w: caixa.w - wL, h: caixa.h }, { voltar: false });
    r = { prims: [...lista.prims, ...nota.prims, rect(caixa.x + wL, caixa.y, Math.max(1, u), caixa.h, c.linha)], y: Math.max(lista.y, nota.y), cortadas: lista.cortadas + nota.cortadas };
  } else if (aberta) r = notaAberta(ctx, aberta, caixa);
  else r = listaDeNotas(ctx, dados, caixa);
  const hora = horaDoPrint(aberta?.data, ...dados.notas.map(n => n.data));
  return { primitivas: [...r.prims, ...barraStatus(ctx, caixa, hora, aberta && !largo ? c.fundo : c.agrupado, c.texto)], alturaUsada: Math.min(caixa.h, r.y - caixa.y), cortadas: r.cortadas, suportado: true };
}

// ── Comprovante ──────────────────────────────────────────────────────────────

/**
 * Chave de transferência mascarada como o banco mostra: CPF `***.456.789-**`, telefone `(**) *****-1234`,
 * e-mail `j***@dominio`. O que já vem com `*`, ou não se reconhece, fica como está.
 */
export function mascararChave(chave) {
  const s = String(chave ?? '').trim();
  if (!s || s.includes('*')) return s;
  if (/^[^@\s]+@[^@\s]+$/.test(s)) {
    const [nome, dominio] = s.split('@');
    return `${nome[0]}${'*'.repeat(Math.min(6, Math.max(3, nome.length - 1)))}@${dominio}`;
  }
  const d = s.replace(/\D/g, '');
  const telefone = /[()+]|\s/.test(s) || d.length === 13 || d.length === 10;
  if (telefone && d.length >= 10) return `(**) *****-${d.slice(-4)}`;
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return s;
}

function idDaTransacao(dados) {
  const base = `${dados.banco}|${dados.valor}|${dados.data}|${dados.hora}|${dados.para?.nome}|${dados.de?.nome}`;
  let a = 0x811c9dc5;
  let out = '';
  for (let r = 0; out.length < 31; r++) {
    for (const ch of `${base}#${r}`) a = Math.imul(a ^ ch.charCodeAt(0), 16777619) >>> 0;
    out += a.toString(16).padStart(8, '0');
  }
  return `E${out.slice(0, 31).toUpperCase()}`;
}

export function diagramarComprovante(ctx, dados, caixa) {
  const { u, c } = ctx;
  const s = n => n * u;
  const { x: X, y: Y, w: W, h: H } = caixa;
  const marca = corDoBanco(dados.banco);
  const prims = [rect(X, Y, W, H, c.fundo)];
  const yS = Y + ctx.status;

  // faixa da marca: voltar, título e compartilhar; o cartão sobe por cima dela
  const topoH = s(100);
  prims.push(rect(X, Y, W, ctx.status + topoH + s(110), marca));
  prims.push(icone('chevron-esquerda', X + s(20), yS + (topoH - s(40)) / 2, s(40), c.textoMarca));
  const t = bloco(ctx, 'Comprovante', { w: W - s(200), tamanho: s(32), peso: 700, cor: c.textoMarca, maxLinhas: 1, lh: 1.2 });
  prims.push(centrado(t, X, W, yS + (topoH - t.h) / 2));
  prims.push(icone('compartilhar', X + W - s(24) - s(38), yS + (topoH - s(38)) / 2, s(38), c.textoMarca));

  const mx = s(28);
  const cx = X + mx;
  const cw = W - 2 * mx;
  const pad = s(36);
  const larg = cw - 2 * pad;
  const btnH = s(96);
  const yBtn = Y + H - s(44) - btnH;
  const yCartao = yS + topoH + s(16);
  const fim = yBtn - s(32) - pad;

  // o conteúdo do cartão, de cima para baixo; cada item sabe a sua altura
  const itens = [];
  const add = (h, fazer) => itens.push({ h, fazer });
  const esp = h => add(h, () => []);
  const div = () => add(s(34), y => [linha(ctx, cx + pad, y + s(17), larg, c.linha)]);

  // banco
  const logo = s(64);
  const nb = bloco(ctx, dados.banco, { w: larg - logo - s(20), tamanho: s(28), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  add(logo, y => [
    circulo(cx + pad, y, logo, marca),
    centrado(bloco(ctx, inicial(dados.banco), { w: logo, tamanho: s(30), peso: 800, cor: '#ffffff', lh: 1.1 }), cx + pad, logo, y + (logo - s(33)) / 2),
    nb.fazer(cx + pad + logo + s(20), y + (logo - nb.h) / 2),
  ]);
  div();
  // concluída, tipo, valor e quando
  const ok = bloco(ctx, 'Concluída', { w: larg, tamanho: s(25), peso: 600, cor: c.sucesso, maxLinhas: 1, lh: 1.2 });
  add(s(40), y => [icone('check-circulo', cx + pad, y + (s(40) - s(36)) / 2, s(36), c.sucesso), ok.fazer(cx + pad + s(46), y + (s(40) - ok.h) / 2)]);
  esp(s(10));
  const tp = bloco(ctx, dados.tipo, { w: larg, tamanho: s(27), cor: c.suave, maxLinhas: 1, lh: 1.25 });
  add(tp.h, y => [tp.fazer(cx + pad, y)]);
  const vl = bloco(ctx, dados.valor, { w: larg, tamanho: s(66), peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  add(vl.h, y => [vl.fazer(cx + pad, y)]);
  const quando = [dados.data, dados.hora ? `às ${dados.hora}` : null].filter(Boolean).join(' ');
  if (quando) {
    const q = bloco(ctx, quando, { w: larg, tamanho: s(24), cor: c.suave, maxLinhas: 1, lh: 1.25 });
    add(q.h, y => [q.fazer(cx + pad, y)]);
  }
  div();

  // seções de pares (rótulo à esquerda, valor à direita)
  const secao = (titulo, pares) => {
    const ps = pares.filter(([, v]) => v);
    if (!ps.length) return;
    const tt = bloco(ctx, titulo.toUpperCase(), { w: larg, tamanho: s(21), peso: 700, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    add(tt.h + s(12), y => [tt.fazer(cx + pad, y)]);
    for (const [rot, val] of ps) {
      const r = bloco(ctx, rot, { w: larg * 0.38, tamanho: s(24), cor: c.suave, maxLinhas: 1, lh: 1.3 });
      const v = bloco(ctx, val, { w: larg * 0.58, tamanho: s(25), peso: 500, cor: c.texto, align: 'right', maxLinhas: 2, lh: 1.3 });
      const h = Math.max(r.h, v.h) + s(12);
      add(h, y => [r.fazer(cx + pad, y), v.fazer(cx + pad + larg - v.w, y)]);
    }
    esp(s(14));
  };
  const para = dados.para ?? {};
  const de = dados.de ?? {};
  secao('Destino', [['Nome', para.nome], ['Chave', mascararChave(para.chave)], ['CPF/CNPJ', mascararChave(para.documento)], ['Instituição', para.instituicao]]);
  secao('Origem', [['Nome', de.nome], ['CPF/CNPJ', mascararChave(de.documento)], ['Instituição', de.instituicao || dados.banco]]);
  if (dados.descricao) {
    const tt = bloco(ctx, 'DESCRIÇÃO', { w: larg, tamanho: s(21), peso: 700, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    const d = bloco(ctx, dados.descricao, { w: larg, tamanho: s(26), cor: c.texto, maxLinhas: 4, lh: 1.32 });
    add(tt.h + s(12), y => [tt.fazer(cx + pad, y)]);
    add(d.h + s(14), y => [d.fazer(cx + pad, y)]);
  }
  div();
  const idT = bloco(ctx, 'ID da transação', { w: larg, tamanho: s(22), cor: c.suave, maxLinhas: 1, lh: 1.25 });
  const id = bloco(ctx, dados.codigo || idDaTransacao(dados), { w: larg, tamanho: s(22), peso: 500, cor: c.texto, maxLinhas: 2, lh: 1.3 });
  add(idT.h + s(4), y => [idT.fazer(cx + pad, y)]);
  add(id.h, y => [id.fazer(cx + pad, y)]);

  // empilha o que couber
  let y = yCartao + pad;
  const corpo = [];
  let cortadas = 0;
  for (let i = 0; i < itens.length; i++) {
    if (y + itens[i].h > fim) { cortadas = itens.length - i; break; }
    corpo.push(...itens[i].fazer(y));
    y += itens[i].h;
  }
  prims.push(rect(cx, yCartao, cw, y + pad - yCartao, c.cartao, s(26), { sombra: 'rgba(0, 0, 0, 0.08)' }));
  prims.push(...corpo);

  // botão de compartilhar
  const bt = bloco(ctx, 'Compartilhar comprovante', { w: cw - s(120), tamanho: s(28), peso: 600, cor: c.textoMarca, maxLinhas: 1, lh: 1.2 });
  prims.push(rect(cx, yBtn, cw, btnH, marca, s(22)));
  const wConteudo = s(36) + s(16) + bt.w;
  prims.push(icone('compartilhar', cx + (cw - wConteudo) / 2, yBtn + (btnH - s(36)) / 2, s(36), c.textoMarca));
  prims.push(bt.fazer(cx + (cw - wConteudo) / 2 + s(52), yBtn + (btnH - bt.h) / 2));
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(dados.hora), marca, c.textoMarca));
  return { primitivas: prims, alturaUsada: Math.min(H, y + pad - Y), cortadas, suportado: true };
}
