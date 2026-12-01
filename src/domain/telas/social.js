/**
 * Telas sociais além do post (T8): o perfil e a página de comentários, nas redes fictícias Retrato (fotos)
 * e Mural (texto). O post continua em `diagramar.js`.
 *
 * Retrato: avatar com anel, números ao lado, bio, botões e a grade de fotos três por linha.
 * Mural: capa, avatar sobre a capa, @usuário, bio, "seguindo/seguidores", abas e a aba Mídia aberta.
 */
import { inicial, rect, icone, circulo, bloco, centrado, barraStatus, horaDoPrint, formataNumero, abreviaNumero, fluxo } from './base.js';
import { corDoRemetente } from './peles.js';

const linha = (ctx, x, y, w, cor) => rect(x, y, w, Math.max(1, ctx.u), cor);
const arroba = s => (s ? `@${String(s).replace(/^@/, '')}` : '');

function avatar(ctx, nome, src, x, y, d) {
  const { c } = ctx;
  if (src) return [{ tipo: 'imagem', x, y, w: d, h: d, src, raio: d / 2, rotulo: 'avatar', preenche: c.foto }];
  return [circulo(x, y, d, nome ? corDoRemetente(nome) : c.avatar), centrado(bloco(ctx, inicial(nome), { w: d, tamanho: d * 0.42, peso: 700, cor: c.textoAvatar ?? '#ffffff', lh: 1.1 }), x, d, y + d * 0.27)];
}

/** Barra do alto: status do aparelho e a linha com o título (e a seta de voltar). */
function topo(ctx, caixa, titulo, { verificado = false, voltar = true, hora } = {}) {
  const { u, c } = ctx;
  const h = 96 * u;
  const y = caixa.y + ctx.status;
  const out = [rect(caixa.x, caixa.y, caixa.w, ctx.status + h, c.topo), ...barraStatus(ctx, caixa, horaDoPrint(hora), c.topo, c.textoTopo)];
  let x = caixa.x + 28 * u;
  if (voltar) {
    out.push(icone('seta-esquerda', x, y + (h - 34 * u) / 2, 34 * u, c.textoTopo));
    x += 60 * u;
  }
  const t = bloco(ctx, titulo, { w: caixa.w - x + caixa.x - 140 * u, tamanho: 32 * u, peso: 700, cor: c.textoTopo, maxLinhas: 1, lh: 1.2 });
  out.push(t.fazer(x, y + (h - t.h) / 2));
  if (verificado) out.push(icone('verificado', x + t.w + 8 * u, y + (h - 26 * u) / 2, 26 * u, c.destaque));
  out.push(icone('mais', caixa.x + caixa.w - 56 * u, y + (h - 32 * u) / 2, 32 * u, c.textoTopo));
  return { h: ctx.status + h, prims: out };
}

/** Botão de perfil: cheio na cor de destaque ou cinza. */
function botao(ctx, rotulo, x, y, w, h, cheio) {
  const { u, c } = ctx;
  const b = bloco(ctx, rotulo, { w: w - 20 * u, tamanho: 24 * u, peso: 700, cor: cheio ? '#ffffff' : c.textoBotao, maxLinhas: 1, lh: 1.2 });
  return [rect(x, y, w, h, cheio ? c.destaque : c.botao, 14 * u), centrado(b, x, w, y + (h - b.h) / 2)];
}

/** A grade de fotos (três por linha); a foto que falta é um quadrado vazio. Devolve `{ y, cortadas }`. */
function grade(ctx, out, fotos, x, y, w, fim, { raio = 0 } = {}) {
  const { u, c } = ctx;
  const gap = 3 * u;
  const lado = (w - 2 * gap) / 3;
  let cortadas = 0;
  fotos.forEach((src, i) => {
    const yy = y + Math.floor(i / 3) * (lado + gap);
    const xx = x + (i % 3) * (lado + gap);
    if (yy + lado > fim + 1e-6) {
      // a fileira de baixo aparece cortada pela borda, como num print rolado
      if (yy < fim - 20 * u) out.push({ tipo: 'imagem', x: xx, y: yy, w: lado, h: fim - yy, src, raio: 0, rotulo: 'foto', preenche: c.foto });
      cortadas += 1;
      return;
    }
    out.push({ tipo: 'imagem', x: xx, y: yy, w: lado, h: lado, src, raio, rotulo: 'foto', preenche: c.foto });
  });
  return { y: y + Math.ceil(fotos.length / 3) * (lado + gap), cortadas };
}

// ── Perfil ───────────────────────────────────────────────────────────────────

function perfilRetrato(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const m = p.margem * u;
  const fim = caixa.y + caixa.h;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const t = topo(ctx, caixa, dados.usuario ? dados.usuario.replace(/^@/, '') : dados.nome, { verificado: dados.verificado, voltar: true });
  let y = caixa.y + t.h + 20 * u;
  // avatar com anel e os três números
  const av = 168 * u;
  const anel = 8 * u;
  prims.push(circulo(caixa.x + m - anel, y - anel, av + 2 * anel, c.destaque), circulo(caixa.x + m - anel / 2, y - anel / 2, av + anel, c.fundo));
  prims.push(...avatar(ctx, dados.nome, dados.avatar, caixa.x + m, y, av));
  const nums = [[dados.publicacoes, 'publicações'], [dados.seguidores, 'seguidores'], [dados.seguindo, 'seguindo']];
  const nx = caixa.x + m + av + 30 * u;
  const nw = (caixa.x + caixa.w - m - nx) / 3;
  nums.forEach(([n, rot], i) => {
    const bn = bloco(ctx, abreviaNumero(n ?? 0), { w: nw, tamanho: 32 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 });
    const br = bloco(ctx, rot, { w: nw, tamanho: 21 * u, cor: c.texto, maxLinhas: 1, lh: 1.2 });
    const cy = y + (av - bn.h - br.h) / 2;
    prims.push(centrado(bn, nx + i * nw, nw, cy), centrado(br, nx + i * nw, nw, cy + bn.h));
  });
  y += av + 24 * u;
  const f = fluxo(ctx, { x: caixa.x + m, w: caixa.w - 2 * m, y, fim: fim - 8 * u });
  f.texto(dados.nome, { tamanho: 26 * u, peso: 700, cor: c.texto, lh: 1.3 }, 2 * u);
  f.texto(dados.bio, { tamanho: 25 * u, cor: c.texto, lh: 1.35 }, 4 * u);
  if (dados.link) f.texto(dados.link, { tamanho: 25 * u, peso: 600, cor: c.link ?? '#2f5fa6', lh: 1.35 }, 4 * u);
  f.pular(18 * u);
  const bw = (f.w - 14 * u) / 2;
  f.peca(64 * u, yy => [...botao(ctx, 'Seguir', f.x, yy, bw, 64 * u, true), ...botao(ctx, 'Mensagem', f.x + bw + 14 * u, yy, bw, 64 * u, false)], 26 * u);
  // abas: grade, vídeos, marcações
  f.peca(72 * u, yy => {
    const out = [linha(ctx, caixa.x, yy, caixa.w, c.linha)];
    const passo = caixa.w / 3;
    ['grade', 'video', 'pessoa'].forEach((ic, i) => {
      out.push(icone(ic, caixa.x + passo * i + (passo - 36 * u) / 2, yy + 18 * u, 36 * u, i === 0 ? c.icone : c.suave));
    });
    out.push(rect(caixa.x, yy + 70 * u, passo, 3 * u, c.icone));
    return out;
  }, 4 * u);
  prims.push(...f.prims);
  let cortadas = f.cortadas;
  let yFim = f.y;
  if (!f.cheio) {
    if (dados.fotos.length) {
      const g = grade(ctx, prims, dados.fotos, caixa.x, f.y, caixa.w, fim);
      cortadas += g.cortadas;
      yFim = Math.min(fim, g.y);
    } else {
      const vy = f.y + 80 * u;
      if (vy + 200 * u < fim) {
        const d = 120 * u;
        prims.push(rect(caixa.x + (caixa.w - d) / 2, vy, d, d, null, d / 2, { traco: c.texto, larguraTraco: 3 }));
        prims.push(icone('camera', caixa.x + (caixa.w - 60 * u) / 2, vy + 30 * u, 60 * u, c.texto));
        prims.push(centrado(bloco(ctx, 'Ainda não há publicações', { w: caixa.w, tamanho: 30 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.2 }), caixa.x, caixa.w, vy + d + 24 * u));
      }
    }
  } else cortadas += dados.fotos.length;
  prims.push(...t.prims);
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, yFim - caixa.y), cortadas, suportado: true };
}

function perfilMural(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const m = p.margem * u;
  const fim = caixa.y + caixa.h;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  let y = caixa.y + ctx.status;
  // a capa: um degradê na cor do perfil
  const capaH = 220 * u;
  const cor = corDoRemetente(dados.nome);
  prims.push(rect(caixa.x, y, caixa.w, capaH, cor, 0, { gradiente: { cores: [cor, c.destaque], angulo: 120 } }));
  prims.push(circulo(caixa.x + 20 * u, y + 20 * u, 64 * u, 'rgba(0, 0, 0, 0.45)'), icone('seta-esquerda', caixa.x + 34 * u, y + 34 * u, 36 * u, '#ffffff'));
  prims.push(circulo(caixa.x + caixa.w - 84 * u, y + 20 * u, 64 * u, 'rgba(0, 0, 0, 0.45)'), icone('mais', caixa.x + caixa.w - 70 * u, y + 34 * u, 36 * u, '#ffffff'));
  y += capaH;
  const av = 150 * u;
  const ay = y - av / 2;
  prims.push(circulo(caixa.x + m - 6 * u, ay - 6 * u, av + 12 * u, c.fundo), ...avatar(ctx, dados.nome, dados.avatar, caixa.x + m, ay, av));
  const sw = 200 * u;
  const bt = bloco(ctx, 'Seguir', { w: sw, tamanho: 24 * u, peso: 700, cor: c.fundo, maxLinhas: 1, lh: 1.2 });
  const bw = bt.w + 64 * u;
  prims.push(rect(caixa.x + caixa.w - m - bw, y + 20 * u, bw, 64 * u, c.texto, 32 * u), centrado(bt, caixa.x + caixa.w - m - bw, bw, y + 20 * u + (64 * u - bt.h) / 2));
  y += av / 2 + 24 * u;
  const f = fluxo(ctx, { x: caixa.x + m, w: caixa.w - 2 * m, y, fim: fim - 8 * u });
  const nome = bloco(ctx, dados.nome, { w: f.w - 40 * u, tamanho: 36 * u, peso: 800, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  f.peca(nome.h, yy => [nome.fazer(f.x, yy), ...(dados.verificado ? [icone('verificado', f.x + nome.w + 8 * u, yy + (nome.h - 30 * u) / 2, 30 * u, c.destaque)] : [])]);
  if (dados.usuario) f.texto(arroba(dados.usuario), { tamanho: 25 * u, cor: c.suave, lh: 1.3 }, 16 * u);
  f.texto(dados.bio, { tamanho: 26 * u, cor: c.texto, lh: 1.38 }, 12 * u);
  if (dados.link) {
    const lb = bloco(ctx, dados.link, { w: f.w - 40 * u, tamanho: 24 * u, cor: c.destaque, maxLinhas: 1, lh: 1.3 });
    f.peca(lb.h, yy => [icone('globo', f.x, yy + (lb.h - 26 * u) / 2, 26 * u, c.suave), lb.fazer(f.x + 36 * u, yy)], 12 * u);
  }
  // "N Seguindo  N Seguidores", com os números em negrito
  const pares = [[abreviaNumero(dados.seguindo ?? 0), 'Seguindo'], [abreviaNumero(dados.seguidores ?? 0), 'Seguidores']].map(([n, rot]) => [
    bloco(ctx, n, { w: f.w / 2, tamanho: 24 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.3 }),
    bloco(ctx, rot, { w: f.w / 2, tamanho: 24 * u, cor: c.suave, maxLinhas: 1, lh: 1.3 }),
  ]);
  f.peca(pares[0][0].h, yy => {
    const out = [];
    let x = f.x;
    for (const [bn, br] of pares) {
      const esp = ctx.larg(' ', 24 * u, 400);
      out.push(bn.fazer(x, yy), br.fazer(x + bn.w + esp, yy));
      x += bn.w + esp + br.w + 36 * u;
    }
    return out;
  }, 24 * u);
  // abas com a Mídia aberta
  f.peca(70 * u, yy => {
    const abas = ['Posts', 'Respostas', 'Mídia', 'Curtidas'];
    const passo = caixa.w / abas.length;
    const out = [];
    abas.forEach((a, i) => {
      const b = bloco(ctx, a, { w: passo, tamanho: 24 * u, peso: i === 2 ? 700 : 500, cor: i === 2 ? c.texto : c.suave, maxLinhas: 1, lh: 1.2 });
      out.push(centrado(b, caixa.x + passo * i, passo, yy + (66 * u - b.h) / 2));
      if (i === 2) out.push(rect(caixa.x + passo * i + (passo - b.w) / 2, yy + 62 * u, b.w, 5 * u, c.destaque, 2.5 * u));
    });
    out.push(linha(ctx, caixa.x, yy + 67 * u, caixa.w, c.linha));
    return out;
  }, 6 * u);
  prims.push(...f.prims);
  let cortadas = f.cortadas;
  let yFim = f.y;
  if (!f.cheio && dados.fotos.length) {
    const g = grade(ctx, prims, dados.fotos, caixa.x + 6 * u, f.y, caixa.w - 12 * u, fim, { raio: 10 * u });
    cortadas += g.cortadas;
    yFim = Math.min(fim, g.y);
  } else if (f.cheio) cortadas += dados.fotos.length;
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(), c.topo, c.textoTopo));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, yFim - caixa.y), cortadas, suportado: true };
}

export function diagramarPerfil(ctx, dados, caixa) {
  return ctx.p.id === 'mural' ? perfilMural(ctx, dados, caixa) : perfilRetrato(ctx, dados, caixa);
}

// ── Comentários ──────────────────────────────────────────────────────────────

export function diagramarComentarios(ctx, dados, caixa) {
  const { u, c, p } = ctx;
  const m = p.margem * u;
  const fim = caixa.y + caixa.h;
  const retrato = p.id === 'retrato';
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const t = topo(ctx, caixa, retrato ? 'Comentários' : 'Publicação', { hora: dados.comentarios[0]?.data });
  // a caixa de escrever, presa no pé
  const ph = 112 * u;
  const pe = [rect(caixa.x, fim - ph, caixa.w, ph, c.fundo), linha(ctx, caixa.x, fim - ph, caixa.w, c.linha)];
  const pav = 60 * u;
  pe.push(circulo(caixa.x + m, fim - ph + (ph - pav) / 2, pav, c.avatar), icone('pessoa', caixa.x + m + pav * 0.2, fim - ph + (ph - pav) / 2 + pav * 0.2, pav * 0.6, '#ffffff'));
  const cx = caixa.x + m + pav + 18 * u;
  const cw = caixa.x + caixa.w - m - cx;
  pe.push(rect(cx, fim - ph + (ph - 68 * u) / 2, cw, 68 * u, c.campo, 34 * u, { traco: c.linha, larguraTraco: 1 }));
  const dica = bloco(ctx, retrato ? 'Adicione um comentário…' : 'Escreva sua resposta', { w: cw - 120 * u, tamanho: 24 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 });
  pe.push(dica.fazer(cx + 26 * u, fim - ph + (ph - dica.h) / 2));
  const pub = bloco(ctx, retrato ? 'Publicar' : 'Responder', { w: 200 * u, tamanho: 23 * u, peso: 700, cor: c.destaque, maxLinhas: 1, lh: 1.2 });
  pe.push(pub.fazer(cx + cw - pub.w - 24 * u, fim - ph + (ph - pub.h) / 2));

  const f = fluxo(ctx, { x: caixa.x + m, w: caixa.w - 2 * m, y: caixa.y + t.h + 22 * u, fim: fim - ph - 10 * u });
  // o post comentado, no alto
  if (dados.post) {
    const av = 72 * u;
    const nome = bloco(ctx, dados.post.autor, { w: f.w - av - 20 * u, tamanho: 26 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const txt = dados.post.texto ? bloco(ctx, dados.post.texto, { w: f.w - av - 20 * u, tamanho: 26 * u, cor: c.texto, maxLinhas: 6, lh: 1.38 }) : null;
    const h = Math.max(av, nome.h + (txt ? 6 * u + txt.h : 0));
    f.peca(h + 24 * u, yy => [
      ...avatar(ctx, dados.post.autor, null, f.x, yy, av), nome.fazer(f.x + av + 20 * u, yy),
      ...(txt ? [txt.fazer(f.x + av + 20 * u, yy + nome.h + 6 * u)] : []),
      linha(ctx, caixa.x, yy + h + 22 * u, caixa.w, c.linha),
    ], 26 * u);
  }
  for (const cm of dados.comentarios) {
    const recuo = cm.resposta ? 84 * u : 0;
    const av = (cm.resposta ? 50 : 64) * u;
    const tx = f.x + recuo + av + 18 * u;
    const tw = f.x + f.w - tx - (retrato ? 50 * u : 0);
    const nome = bloco(ctx, cm.autor, { w: tw * 0.6, tamanho: 23 * u, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const data = cm.data ? bloco(ctx, cm.data, { w: tw - nome.w - 12 * u, tamanho: 21 * u, cor: c.suave, maxLinhas: 1, lh: 1.25 }) : null;
    const txt = bloco(ctx, cm.texto, { w: tw, tamanho: 25 * u, cor: c.texto, maxLinhas: 10, lh: 1.38 });
    const curt = retrato && cm.curtidas ? bloco(ctx, `${formataNumero(cm.curtidas)} curtidas`, { w: tw / 2, tamanho: 20 * u, peso: 600, cor: c.suave, maxLinhas: 1, lh: 1.2 }) : null;
    const resp = bloco(ctx, 'Responder', { w: tw / 2, tamanho: 20 * u, peso: 600, cor: c.suave, maxLinhas: 1, lh: 1.2 });
    const acoes = retrato ? { h: resp.h, fazer: (x, y) => [...(curt ? [curt.fazer(x, y)] : []), resp.fazer(x + (curt ? curt.w + 30 * u : 0), y)] } : null;
    const acoesH = retrato ? acoes.h : 40 * u;
    const h = Math.max(av, nome.h + 4 * u + txt.h + 12 * u + acoesH);
    const ok = f.peca(h, yy => {
      const out = [...avatar(ctx, cm.autor, cm.avatar, f.x + recuo, yy, av), nome.fazer(tx, yy)];
      if (data) out.push(data.fazer(tx + nome.w + 12 * u, yy + (nome.h - data.h) / 2));
      out.push(txt.fazer(tx, yy + nome.h + 4 * u));
      const ay = yy + nome.h + 4 * u + txt.h + 12 * u;
      if (retrato) {
        out.push(...acoes.fazer(tx, ay));
        out.push(icone('coracao', f.x + f.w - 34 * u, yy + 8 * u, 30 * u, c.suave));
      } else {
        // ações do Mural: responder, repostar e curtir com o número
        const ic = 28 * u;
        [['comentario', ''], ['encaminhar', ''], ['coracao', cm.curtidas ? formataNumero(cm.curtidas) : '']].forEach(([nomeIc, n], i) => {
          const ix = tx + i * 130 * u;
          out.push(icone(nomeIc, ix, ay + (acoesH - ic) / 2, ic, c.suave));
          if (n) out.push(bloco(ctx, n, { w: 90 * u, tamanho: 20 * u, cor: c.suave, maxLinhas: 1, lh: 1.2 }).fazer(ix + ic + 8 * u, ay + (acoesH - 24 * u) / 2));
        });
      }
      return out;
    }, 30 * u);
    if (ok) f.cortadas += txt.cortadas;
  }
  prims.push(...f.prims, ...pe, ...t.prims);
  return { primitivas: prims, alturaUsada: caixa.h, cortadas: f.cortadas, suportado: true };
}
