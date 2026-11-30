/**
 * Telas de e-mail (T6): leitura, caixa de entrada e a página impressa, no cliente fictício Vila Mail.
 *
 * Três formatos, escolhidos por `dados.formato` (ou pela largura, em `auto`):
 *   - celular: barra de status, busca em pílula, lista em três linhas, botão "Escrever" flutuante;
 *   - desktop: barra com logotipo e busca, pastas na lateral, a mensagem ou a lista num cartão;
 *   - impresso (pele `impresso`): a página que o navegador imprime, com data e título no alto,
 *     endereço e número da página no rodapé, tinta preta sobre o papel do documento.
 *
 * A corrente (`corrente`, da mais antiga para a mais recente) aparece sob o corpo, como o cliente mostra:
 * a resposta cita a anterior ("Em …, Fulano escreveu:") com uma barra a mais por nível; a encaminhada
 * entra com o bloco "Mensagem encaminhada" (De, Data, Assunto, Para) e o corpo sem recuo.
 */
import { inicial, rect, icone, circulo, bloco, centrado, horaDoPrint, barraStatus, formataNumero, linhasQueCabem } from './base.js';
import { corDoRemetente } from './peles.js';

/** Largura (em pt da tela, já descontada a escala) a partir da qual o `auto` vira desktop. */
export const LARGURA_DESKTOP = 1000;

/** No desktop, tudo encolhe para o tamanho de uma janela vista a 1×. */
const K_DESKTOP = 0.72;

const PASTAS_PADRAO = ['Caixa de entrada', 'Com estrela', 'Adiados', 'Importantes', 'Enviados', 'Rascunhos', 'Spam', 'Lixeira'];

const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const normCh = ch => semAcento(ch)[0] ?? ch;
const mesmaPasta = (a, b) => semAcento(a ?? '').trim() === semAcento(b ?? '').trim();

function iconeDaPasta(nome) {
  const n = semAcento(nome);
  if (/entrada|inbox/.test(n)) return 'caixa-entrada';
  if (/estrela/.test(n)) return 'estrela';
  if (/adiad/.test(n)) return 'relogio';
  if (/enviad|saida/.test(n)) return 'compartilhar';
  if (/rascunh/.test(n)) return 'documento';
  if (/spam|lixo eletr/.test(n)) return 'alerta';
  if (/lixeira|excluid/.test(n)) return 'lixeira';
  if (/arquiv|todos/.test(n)) return 'arquivar';
  return 'importante';
}

function formatoDe(ctx, dados, caixa) {
  if (ctx.p.id === 'impresso') return 'impresso';
  if (dados.formato === 'celular' || dados.formato === 'desktop') return dados.formato;
  return caixa.w / ctx.u >= LARGURA_DESKTOP ? 'desktop' : 'celular';
}

/** Um id de mensagem plausível (hex), estável para os mesmos dados. */
function hexDe(str, n = 16) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  let out = '';
  for (let r = 0; out.length < n; r++) {
    for (const ch of `${str}#${r}`) {
      a = Math.imul(a ^ ch.charCodeAt(0), 16777619) >>> 0;
      b = Math.imul(b + ch.charCodeAt(0), 2246822519) >>> 0;
    }
    out += ((a ^ b) >>> 0).toString(16).padStart(8, '0');
  }
  return out.slice(0, n);
}

// ── Peças ────────────────────────────────────────────────────────────────────

/** Avatar redondo: a foto, se houver; senão a inicial sobre a cor do remetente. */
function avatar(ctx, nome, src, x, y, d, corFixa = null) {
  const { u, c } = ctx;
  if (src) return [{ tipo: 'imagem', x, y, w: d, h: d, src, raio: d / 2, rotulo: 'avatar', preenche: c.anexo }];
  const tam = d * 0.46;
  return [
    circulo(x, y, d, corFixa ?? corDoRemetente(nome)),
    centrado(bloco(ctx, inicial(nome), { w: d, tamanho: tam, peso: 600, cor: c.textoAvatar ?? '#ffffff', lh: 1.1 }), x, d, y + (d - tam * 1.1) / 2 + u * 0.5),
  ];
}

/** Etiqueta pequena (pasta, rótulo). No impresso, só o contorno. */
function chip(ctx, txt, { tam, fundo, cor, contorno = null }) {
  const { u } = ctx;
  const b = bloco(ctx, txt, { w: 600 * u, tamanho: tam, peso: 500, cor, maxLinhas: 1, lh: 1.25 });
  const padH = tam * 0.5;
  const padV = tam * 0.18;
  const w = b.w + 2 * padH;
  const h = b.h + 2 * padV;
  return {
    w, h,
    fazer: (x, y) => [rect(x, y, w, h, fundo, tam * 0.3, contorno ? { traco: contorno, larguraTraco: 1 } : {}), b.fazer(x + padH, y + padV)],
  };
}

/** Retângulos de marca-texto atrás de cada ocorrência de `termo` num texto já diagramado (sem acento, sem caixa). */
function destaques(ctx, t, termo, cor) {
  const alvo = termo ? [...String(termo).trim()].map(normCh).join('') : '';
  if (!t || !alvo) return [];
  const { u } = ctx;
  const out = [];
  for (const l of t.linhas) {
    const chars = [...l.texto];
    const base = chars.map(normCh).join('');
    let i = base.indexOf(alvo);
    while (i >= 0) {
      const x = t.x + l.x + ctx.larg(chars.slice(0, i).join(''), t.tamanho, t.peso);
      const w = ctx.larg(chars.slice(i, i + alvo.length).join(''), t.tamanho, t.peso);
      out.push(rect(x - u, t.y + l.y - t.tamanho * 0.93, w + 2 * u, t.tamanho * 1.22, cor, 3 * u));
      i = base.indexOf(alvo, i + alvo.length);
    }
  }
  return out;
}

/** Texto numa linha, com o marca-texto da busca atrás. */
function linhaComBusca(ctx, b, x, y, busca, cor) {
  const t = b.fazer(x, y);
  if (!t) return [];
  return [...destaques(ctx, t, busca, cor), t];
}

/** O selo do Vila Mail: um quadrado arredondado na cor da marca com um "V" de dobra de envelope. */
function logotipo(ctx, x, y, d, { comNome = true, tamNome, corNome } = {}) {
  const { c, u } = ctx;
  // no impresso a tinta só escurece (a camada vai em multiply): contorno e V na cor da marca, sem branco
  const tinta = ctx.p.id === 'impresso';
  const out = [tinta ? rect(x, y, d, d, null, d * 0.26, { traco: c.marca, larguraTraco: Math.max(1.5, d / 16) / u }) : rect(x, y, d, d, c.marca, d * 0.26)];
  const k = d / 24;
  const traco = Math.max(1.5 * u, d * 0.11);
  // o V é feito de dois retângulos finos girados à mão (sem rotação nas primitivas): um caminho
  const px = v => x + v * k;
  const py = v => y + v * k;
  out.push({
    tipo: 'caminho', x, y, w: d, h: d, preenche: tinta ? c.marca : '#ffffff',
    d: `M${px(5.2)} ${py(7)} L${px(5.2 + traco / k)} ${py(7)} L${px(12)} ${py(15.2)} L${px(18.8 - traco / k)} ${py(7)} L${px(18.8)} ${py(7)} L${px(12)} ${py(17.6)} Z`,
  });
  if (!comNome) return { w: d, prims: out };
  const nome = bloco(ctx, 'Vila Mail', { w: 400 * u, tamanho: tamNome, peso: 650, cor: corNome ?? c.textoTopo, maxLinhas: 1, lh: 1.2 });
  out.push(nome.fazer(x + d + d * 0.3, y + (d - nome.h) / 2));
  return { w: d * 1.3 + nome.w, prims: out };
}

// ── Corpo e corrente ─────────────────────────────────────────────────────────

/** O corpo e a corrente como linhas de origem: `{ txt, nivel, estilo: 'texto' | 'suave' | 'campo', rotulo? }` ou `{ vazio }`. */
function linhasDaMensagem(dados) {
  const out = [];
  const empurra = (corpo, base) => {
    if (!corpo) return;
    for (const bruta of String(corpo).split(/\r\n|\r|\n/)) {
      const m = /^(\s*>)+/.exec(bruta);
      const n = m ? (m[0].match(/>/g) ?? []).length : 0;
      const txt = (n ? bruta.slice(m[0].length) : bruta).trim();
      out.push(txt ? { txt, nivel: base + n, estilo: 'texto' } : { vazio: true, nivel: base + n });
    }
  };
  const quem = p => `${p.nome}${p.endereco ? ` <${p.endereco}>` : ''}`;
  empurra(dados.corpo, 0);
  let base = 0;
  for (const m of [...(dados.corrente ?? [])].reverse()) {
    out.push({ vazio: true, nivel: base });
    if (m.encaminhada) {
      out.push({ txt: '---------- Mensagem encaminhada ----------', nivel: base, estilo: 'suave' });
      out.push({ rotulo: 'De', txt: quem(m.de), nivel: base, estilo: 'campo' });
      if (m.data) out.push({ rotulo: 'Data', txt: m.data, nivel: base, estilo: 'campo' });
      if (m.assunto) out.push({ rotulo: 'Assunto', txt: m.assunto, nivel: base, estilo: 'campo' });
      if (m.para.length) out.push({ rotulo: 'Para', txt: m.para.join(', '), nivel: base, estilo: 'campo' });
      if (m.cc.length) out.push({ rotulo: 'Cc', txt: m.cc.join(', '), nivel: base, estilo: 'campo' });
      out.push({ vazio: true, nivel: base });
      empurra(m.corpo, base);
    } else {
      out.push({ txt: m.data ? `Em ${m.data}, ${quem(m.de)} escreveu:` : `${quem(m.de)} escreveu:`, nivel: base, estilo: 'suave' });
      base += 1;
      empurra(m.corpo, base);
    }
  }
  while (out.length && out[out.length - 1].vazio) out.pop();
  return out;
}

/**
 * Desenha as linhas do corpo a partir de `y`, cortando no fim da área (com reticências na última linha que couber).
 * Devolve `{ prims, y, cortadas, cheio }`.
 */
function desenharCorpo(ctx, linhas, { x0, larg, y, fim, tam, lh, s }) {
  const { c } = ctx;
  const prims = [];
  let cortadas = 0;
  const passo = s(26);
  const barra = (nivel, yb, h) => {
    for (let k = 0; k < nivel; k++) prims.push(rect(x0 + k * passo + s(4), yb, Math.max(1, s(4)), h, c.barraCitacao, s(2)));
  };
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const nivel = Math.min(l.nivel ?? 0, 8);
    const recuo = nivel * passo;
    if (l.vazio) {
      const h = tam * lh * 0.55;
      if (y + h <= fim) barra(nivel, y, h);
      y += h;
      continue;
    }
    const cor = l.estilo === 'suave' ? c.suave : nivel ? c.citacao : c.texto;
    const tamL = l.estilo === 'texto' ? tam : tam * 0.92;
    let rot = null;
    let wRot = 0;
    if (l.estilo === 'campo') {
      rot = bloco(ctx, `${l.rotulo}:`, { w: larg - recuo, tamanho: tamL, peso: 700, cor: c.texto, maxLinhas: 1, lh });
      wRot = rot.w + s(8);
    }
    const larguraTexto = larg - recuo - wRot;
    const inteiro = bloco(ctx, l.txt, { w: larguraTexto, tamanho: tamL, cor, lh });
    const livre = fim - y;
    let b = inteiro;
    if (inteiro.h > livre + 1e-6) {
      const n = linhasQueCabem(livre, tamL, lh);
      if (n < 1) {
        cortadas += linhas.slice(i).filter(x => !x.vazio).length;
        return { prims, y, cortadas, cheio: true };
      }
      b = bloco(ctx, l.txt, { w: larguraTexto, tamanho: tamL, cor, lh, maxLinhas: n });
      cortadas += b.cortadas + linhas.slice(i + 1).filter(x => !x.vazio).length;
      if (rot) prims.push(rot.fazer(x0 + recuo, y));
      prims.push(b.fazer(x0 + recuo + wRot, y));
      barra(nivel, y, b.h);
      return { prims, y: y + b.h, cortadas, cheio: true };
    }
    if (rot) prims.push(rot.fazer(x0 + recuo, y));
    prims.push(b.fazer(x0 + recuo + wRot, y));
    barra(nivel, y, b.h);
    y += b.h;
  }
  return { prims, y, cortadas, cheio: false };
}

/** Selo da extensão do anexo (PDF, JPG, DOC…), com a cor do tipo. */
const COR_EXTENSAO = { pdf: '#c2412d', jpg: '#2f7d4f', jpeg: '#2f7d4f', png: '#2f7d4f', gif: '#2f7d4f', doc: '#2b5fb4', docx: '#2b5fb4', txt: '#5c6470', xls: '#1e7a46', xlsx: '#1e7a46', csv: '#1e7a46', zip: '#8a6d1d', rar: '#8a6d1d', mp3: '#7a3fb0', wav: '#7a3fb0', mp4: '#b03f7a', mov: '#b03f7a' };
function extensaoDe(a) {
  const e = (a.tipo || (/\.([a-z0-9]{1,5})$/i.exec(a.nome)?.[1] ?? '')).replace(/^\./, '').toLowerCase();
  return e.slice(0, 4);
}

function seloExtensao(ctx, a, x, y, d) {
  const ext = extensaoDe(a);
  const cor = COR_EXTENSAO[ext] ?? '#5c6470';
  const out = [rect(x, y, d, d, cor, d * 0.18)];
  if (ext) {
    const tam = d * (ext.length > 3 ? 0.27 : 0.32);
    out.push(centrado(bloco(ctx, ext.toUpperCase(), { w: d, tamanho: tam, peso: 700, cor: '#ffffff', maxLinhas: 1, lh: 1.1 }), x, d, y + (d - tam * 1.1) / 2));
  } else out.push(icone('documento', x + d * 0.2, y + d * 0.2, d * 0.6, '#ffffff'));
  return out;
}

// ── Mensagem aberta (comum aos três formatos) ────────────────────────────────

/**
 * O conteúdo de uma mensagem aberta numa área `{ x, y, w, fim }`. `k` encolhe as medidas (desktop).
 * Devolve `{ prims, y, cortadas }`.
 */
function mensagemAberta(ctx, dados, area, { formato, k = 1 }) {
  const { p, u, c } = ctx;
  const s = n => n * u * k;
  const tam = p.tamanho * u * k;
  const peq = p.tamanhoPequeno * u * k;
  const lh = p.alturaLinha;
  const impresso = formato === 'impresso';
  const x0 = area.x;
  const larg = area.w;
  const fim = area.fim;
  const prims = [];
  let y = area.y;
  let cortadas = 0;
  let cheio = false;
  const cabe = h => y + h <= fim + 1e-6;
  const corta = (n = 1) => { cheio = true; cortadas += n; };

  // faixa de aviso (spam, phishing, externo)
  const aviso = (txt, fundo, cor, ic) => {
    if (cheio) return;
    const ti = peq * 1.1;
    const b = bloco(ctx, txt, { w: larg - 2 * s(18) - ti - s(10), tamanho: peq * 1.05, cor, maxLinhas: 3, lh: 1.3 });
    const h = Math.max(b.h, ti) + s(24);
    if (!cabe(h)) return corta();
    prims.push(rect(x0, y, larg, h, fundo, s(10)), icone(ic, x0 + s(18), y + (h - ti) / 2, ti, cor), b.fazer(x0 + s(18) + ti + s(10), y + (h - b.h) / 2));
    y += h + s(14);
  };
  if (!impresso) {
    if (dados.rotulo === 'phishing') aviso('Esta mensagem parece uma tentativa de phishing: pede seus dados e finge ser de alguém confiável. Não clique em links nem abra anexos.', c.perigo, c.textoPerigo, 'alerta');
    else if (dados.rotulo === 'spam') aviso('Por que esta mensagem está no Spam? Ela é parecida com mensagens que foram denunciadas.', c.aviso, c.textoAviso, 'alerta');
  }

  // assunto (com a estrela à direita, nas telas)
  if (!cheio) {
    const tamA = p.tamanhoAssunto * u * k;
    const estrela = impresso ? 0 : tamA * 1.05;
    const assunto = bloco(ctx, dados.assunto, { w: larg - (estrela ? estrela + s(16) : 0), tamanho: tamA, peso: impresso ? 700 : 600, cor: c.texto, maxLinhas: 3, lh: 1.25 });
    if (cabe(assunto.h)) {
      prims.push(assunto.fazer(x0, y));
      if (estrela) prims.push(icone(dados.estrela ? 'estrela-cheia' : 'estrela', x0 + larg - estrela, y + (tamA * 1.25 - estrela) / 2, estrela, dados.estrela ? c.estrela : c.suave));
      y += assunto.h + s(12);
      if (impresso) {
        // a linha entre o assunto e a mensagem, como na impressão do cliente
        y += s(6);
        prims.push(rect(x0, y, larg, Math.max(1, u), c.linha));
        y += s(22);
      }
    } else corta();
  }

  // etiquetas: a pasta e o rótulo
  if (!cheio && !impresso) {
    const chips = [];
    const pasta = dados.rotulo ? 'Spam' : dados.pasta;
    if (pasta) chips.push(chip(ctx, pasta, { tam: peq * 0.92, fundo: c.chip, cor: c.textoChip }));
    if (dados.rotulo === 'phishing') chips.push(chip(ctx, 'Phishing', { tam: peq * 0.92, fundo: c.perigo, cor: c.textoPerigo }));
    if (chips.length) {
      const h = Math.max(...chips.map(ch => ch.h));
      if (cabe(h)) {
        let x = x0;
        for (const ch of chips) { prims.push(...ch.fazer(x, y)); x += ch.w + s(10); }
        y += h + s(22);
      } else corta();
    } else y += s(10);
  }

  // remetente, data e destinatários
  if (!cheio) {
    const av = impresso ? 0 : s(68);
    const gap = av ? s(16) : 0;
    const dataB = dados.data ? bloco(ctx, dados.data, { w: larg * 0.4, tamanho: peq, cor: c.suave, align: 'right', maxLinhas: 2, lh: 1.25 }) : null;
    const wTexto = larg - av - gap - (dataB ? dataB.w + s(12) : 0);
    let linhaNome;
    let hTexto;
    const nome = bloco(ctx, dados.de.nome, { w: wTexto, tamanho: tam, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.25 });
    const end = dados.de.endereco ? bloco(ctx, impresso || formato === 'desktop' ? `<${dados.de.endereco}>` : dados.de.endereco, {
      w: formato === 'celular' ? wTexto : Math.max(s(40), wTexto - nome.w - s(8)), tamanho: peq, cor: c.suave, maxLinhas: 1, lh: 1.25,
    }) : null;
    if (formato === 'celular') {
      hTexto = nome.h + (end?.h ?? 0);
      linhaNome = (tx, ty) => [nome.fazer(tx, ty), end?.fazer(tx, ty + nome.h)];
    } else {
      // desktop e impresso: "Nome <endereço>" numa linha só
      hTexto = nome.h;
      linhaNome = (tx, ty) => [nome.fazer(tx, ty), end?.fazer(tx + nome.w + s(8), ty + (nome.h - (end?.h ?? 0)) * 0.72)];
    }
    const h = Math.max(av, hTexto);
    if (cabe(h)) {
      if (av) prims.push(...avatar(ctx, dados.de.nome, dados.de.avatar, x0, y, av, c.avatar));
      const tx = x0 + av + gap;
      const ty = y + (h - hTexto) / 2;
      prims.push(...linhaNome(tx, ty).filter(Boolean));
      if (dataB) prims.push(dataB.fazer(x0 + larg - dataB.w, ty + (impresso ? (nome.h - peq * 1.25) * 0.72 : 0)));
      y += h + s(impresso ? 4 : 10);
    } else corta();

    const linhasDest = [];
    if (impresso) {
      if (dados.para.length) linhasDest.push(`Para: ${dados.para.join(', ')}`);
      if (dados.cc.length) linhasDest.push(`Cc: ${dados.cc.join(', ')}`);
    } else {
      const d = [];
      if (dados.para.length) d.push(`para ${dados.para.join(', ')}`);
      if (dados.cc.length) d.push(`cc: ${dados.cc.join(', ')}`);
      if (d.length) linhasDest.push(d.join('  ·  '));
    }
    for (const txt of linhasDest) {
      if (cheio) break;
      const b = bloco(ctx, txt, { w: larg - (formato === 'desktop' ? av + gap : 0), tamanho: peq, cor: c.suave, maxLinhas: 2, lh: 1.3 });
      if (cabe(b.h)) { prims.push(b.fazer(x0 + (formato === 'desktop' ? av + gap : 0), y)); y += b.h + s(4); } else corta();
    }
    if (!cheio) y += s(impresso ? 18 : 10);
    if (!impresso && dados.externo) aviso('Este remetente é externo à sua organização. Cuidado com links e anexos.', c.aviso, c.textoAviso, 'cadeado');
    if (!cheio && formato === 'celular') {
      prims.push(rect(x0, y, larg, Math.max(1, u), c.linha));
      y += s(20);
    }
  }

  // corpo e corrente
  const linhas = linhasDaMensagem(dados);
  if (!cheio && linhas.length) {
    const xCorpo = formato === 'desktop' ? x0 + s(68) + s(16) : x0;
    const r = desenharCorpo(ctx, linhas, { x0: xCorpo, larg: larg - (xCorpo - x0), y, fim, tam, lh, s });
    prims.push(...r.prims);
    y = r.y;
    cortadas += r.cortadas;
    if (r.cheio) cheio = true;
    else y += s(24);
  }

  // anexos
  const anexos = dados.anexos;
  if (anexos.length && cheio) cortadas += anexos.length;
  else if (anexos.length && impresso) {
    // a impressão lista os anexos em texto: linha, "2 anexos", nome e tamanho
    const titulo = bloco(ctx, `${anexos.length} ${anexos.length === 1 ? 'anexo' : 'anexos'}`, { w: larg, tamanho: peq, peso: 700, cor: c.texto, maxLinhas: 1, lh: 1.3 });
    if (cabe(s(14) + titulo.h)) {
      prims.push(rect(x0, y, larg, Math.max(1, u), c.linha));
      y += s(14);
      prims.push(titulo.fazer(x0, y));
      y += titulo.h + s(6);
      for (let i = 0; i < anexos.length; i++) {
        const a = anexos[i];
        const b = bloco(ctx, a.tamanho ? `${a.nome}\n${a.tamanho}` : a.nome, { w: larg - s(40), tamanho: peq, cor: c.texto, maxLinhas: 2, lh: 1.3 });
        if (!cabe(b.h)) { cortadas += anexos.length - i; cheio = true; break; }
        prims.push(icone('documento', x0, y + s(2), peq * 1.2, c.icone), b.fazer(x0 + s(34), y));
        y += b.h + s(10);
      }
    } else { cortadas += anexos.length; cheio = true; }
  } else if (anexos.length) {
    const desktop = formato === 'desktop';
    const xA = desktop ? x0 + s(84) : x0;
    const wDisp = larg - (xA - x0);
    const cols = desktop ? Math.max(1, Math.floor((wDisp + s(14)) / s(340))) : 1;
    const wCard = (wDisp - (cols - 1) * s(14)) / cols;
    const h = s(80);
    for (let i = 0; i < anexos.length; i++) {
      const col = i % cols;
      if (col === 0 && !cabe(h)) { cortadas += anexos.length - i; cheio = true; break; }
      const a = anexos[i];
      const x = xA + col * (wCard + s(14));
      const d = s(48);
      prims.push(rect(x, y, wCard, h, c.anexo, s(12)));
      if (a.imagem) prims.push({ tipo: 'imagem', x: x + s(14), y: y + (h - d) / 2, w: d, h: d, src: a.imagem, raio: s(6), rotulo: 'anexo', preenche: c.linha });
      else prims.push(...seloExtensao(ctx, a, x + s(14), y + (h - d) / 2, d));
      const wTxt = wCard - s(14) - d - s(14) - s(14);
      const nomeA = bloco(ctx, a.nome, { w: wTxt, tamanho: tam * 0.86, peso: 500, cor: c.texto, maxLinhas: 1, lh: 1.25 });
      const tamA = a.tamanho ? bloco(ctx, a.tamanho, { w: wTxt, tamanho: peq * 0.95, cor: c.suave, maxLinhas: 1, lh: 1.25 }) : null;
      const hT = nomeA.h + (tamA?.h ?? 0);
      const tx = x + s(14) + d + s(14);
      prims.push(nomeA.fazer(tx, y + (h - hT) / 2));
      if (tamA) prims.push(tamA.fazer(tx, y + (h - hT) / 2 + nomeA.h));
      if (col === cols - 1 || i === anexos.length - 1) y += h + s(12);
    }
  }

  // responder e encaminhar
  if (!cheio && !impresso) {
    const h = s(76);
    if (cabe(s(12) + h)) {
      y += s(12);
      const desktop = formato === 'desktop';
      let x = desktop ? x0 + s(84) : x0;
      const wBotao = desktop ? null : (larg - s(16)) / 2;
      for (const [txt, ic] of [['Responder', 'resposta'], ['Encaminhar', 'encaminhar']]) {
        const ti = tam * 0.95;
        const b = bloco(ctx, txt, { w: s(300), tamanho: tam * 0.9, peso: 600, cor: c.texto, maxLinhas: 1, lh: 1.2 });
        const w = wBotao ?? b.w + ti + s(64);
        const wConteudo = ti + s(12) + b.w;
        prims.push(rect(x, y, w, h, null, h / 2, { traco: c.botao, larguraTraco: Math.max(1, 1.5 * k) }));
        prims.push(icone(ic, x + (w - wConteudo) / 2, y + (h - ti) / 2, ti, c.icone));
        prims.push(b.fazer(x + (w - wConteudo) / 2 + ti + s(12), y + (h - b.h) / 2));
        x += w + s(16);
      }
      y += h;
    }
  }

  return { prims, y, cortadas };
}

// ── Desktop: barra, lateral e cartão ─────────────────────────────────────────

function chromeDesktop(ctx, caixa, { busca, conta, pastas, pasta, naoLidas = 0 }) {
  const { u, c } = ctx;
  const s = n => n * u * K_DESKTOP;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.lateral)];
  const topoH = s(116);
  const lateralW = Math.min(s(420), caixa.w * 0.3);
  const cy = caixa.y + topoH / 2;

  // barra do alto: menu, logotipo, busca e a conta
  prims.push(icone('menu', caixa.x + s(34), cy - s(18), s(36), c.icone));
  const logo = logotipo(ctx, caixa.x + s(100), cy - s(26), s(52), { tamNome: s(34), corNome: c.texto });
  prims.push(...logo.prims);
  const buscaX = caixa.x + Math.max(lateralW, s(100) + logo.w + s(40));
  const buscaW = Math.max(s(200), Math.min(s(1000), caixa.x + caixa.w - s(220) - buscaX));
  const buscaH = s(78);
  prims.push(rect(buscaX, cy - buscaH / 2, buscaW, buscaH, c.campo, buscaH / 2));
  prims.push(icone('lupa', buscaX + s(26), cy - s(17), s(34), c.icone));
  const tb = bloco(ctx, busca || 'Pesquisar e-mails', { w: buscaW - s(150), tamanho: s(28), cor: busca ? c.texto : c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(tb.fazer(buscaX + s(82), cy - tb.h / 2));
  if (busca) prims.push(icone('fechar', buscaX + buscaW - s(60), cy - s(16), s(32), c.icone));
  const avD = s(60);
  const contaNome = conta || 'eu';
  prims.push(...avatar(ctx, contaNome, null, caixa.x + caixa.w - s(30) - avD, cy - avD / 2, avD, c.marca));

  // lateral: escrever e pastas
  let y = caixa.y + topoH + s(8);
  const escreverH = s(96);
  const escreverTxt = bloco(ctx, 'Escrever', { w: s(260), tamanho: s(28), peso: 600, cor: c.textoEscrever, maxLinhas: 1, lh: 1.2 });
  const escreverW = Math.min(lateralW - s(32), s(36) + s(34) + s(22) + escreverTxt.w + s(44));
  prims.push(rect(caixa.x + s(16), y, escreverW, escreverH, c.escrever, s(28)));
  prims.push(icone('lapis', caixa.x + s(16) + s(34), y + (escreverH - s(34)) / 2, s(34), c.textoEscrever));
  prims.push(escreverTxt.fazer(caixa.x + s(16) + s(34) + s(34) + s(22), y + (escreverH - escreverTxt.h) / 2));
  y += escreverH + s(22);
  const lista = pastas?.length ? pastas : PASTAS_PADRAO.map(nome => ({ nome, contagem: mesmaPasta(nome, 'Caixa de entrada') && naoLidas ? naoLidas : undefined }));
  const linhaH = s(62);
  for (const pa of lista) {
    if (y + linhaH > caixa.y + caixa.h - s(8)) break;
    const sel = mesmaPasta(pa.nome, pasta);
    if (sel) prims.push(rect(caixa.x, y, lateralW - s(16), linhaH, c.selecao, 0, { cantos: [0, linhaH / 2, linhaH / 2, 0] }));
    const cor = sel ? c.textoSelecao : c.texto;
    prims.push(icone(iconeDaPasta(pa.nome), caixa.x + s(40), y + (linhaH - s(32)) / 2, s(32), sel ? c.textoSelecao : c.icone));
    const cont = pa.contagem ? bloco(ctx, formataNumero(pa.contagem), { w: s(120), tamanho: s(24), peso: sel ? 700 : 500, cor, align: 'right', maxLinhas: 1, lh: 1.2 }) : null;
    const nomeB = bloco(ctx, pa.nome, { w: lateralW - s(16) - s(100) - (cont ? cont.w + s(28) : s(20)), tamanho: s(26), peso: sel ? 700 : 400, cor, maxLinhas: 1, lh: 1.2 });
    prims.push(nomeB.fazer(caixa.x + s(100), y + (linhaH - nomeB.h) / 2));
    if (cont) prims.push(cont.fazer(caixa.x + lateralW - s(16) - s(28) - cont.w, y + (linhaH - cont.h) / 2));
    y += linhaH;
  }

  // o cartão onde vive a lista ou a mensagem
  const cartao = { x: caixa.x + lateralW, y: caixa.y + topoH, w: caixa.w - lateralW - s(22), h: caixa.h - topoH - s(22) };
  prims.push(rect(cartao.x, cartao.y, cartao.w, cartao.h, c.fundo, s(26)));
  return { prims, cartao, s };
}

function barraDeFerramentas(ctx, x, y, h, nomes, s) {
  const { c } = ctx;
  const out = [];
  let xi = x;
  for (const nome of nomes) {
    if (nome === '|') { out.push(rect(xi + s(8), y + h * 0.3, Math.max(1, s(1.5)), h * 0.4, c.linha)); xi += s(28); continue; }
    out.push(icone(nome, xi, y + (h - s(34)) / 2, s(34), c.icone));
    xi += s(34) + s(36);
  }
  return out;
}

// ── Leitura ──────────────────────────────────────────────────────────────────

export function diagramarEmailLeitura(ctx, dados, caixa) {
  const formato = formatoDe(ctx, dados, caixa);
  if (formato === 'impresso') return paginaImpressa(ctx, dados, caixa);
  if (formato === 'desktop') {
    const { prims, cartao, s } = chromeDesktop(ctx, caixa, {
      busca: null, conta: dados.para[0], pasta: dados.rotulo ? 'Spam' : dados.pasta || 'Caixa de entrada', naoLidas: 0,
    });
    const barraH = s(96);
    prims.push(...barraDeFerramentas(ctx, cartao.x + s(36), cartao.y + s(6), barraH, ['seta-esquerda', '|', 'arquivar', 'alerta', 'lixeira', '|', 'caixa-entrada', 'relogio', '|', 'mais'], s));
    const r = mensagemAberta(ctx, dados, { x: cartao.x + s(40), y: cartao.y + barraH + s(24), w: Math.min(cartao.w - s(80), s(1800)), fim: cartao.y + cartao.h - s(24) }, { formato, k: K_DESKTOP });
    prims.push(...r.prims);
    return { primitivas: prims, alturaUsada: Math.min(caixa.h, r.y - caixa.y), cortadas: r.cortadas, suportado: true };
  }

  // celular
  const { p, u, c } = ctx;
  const margem = p.margem * u;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const topoH = p.alturaTopo * u;
  const yT = caixa.y + ctx.status;
  const r = mensagemAberta(ctx, dados, { x: caixa.x + margem, y: yT + topoH + 28 * u, w: caixa.w - 2 * margem, fim: caixa.y + caixa.h - margem / 2 }, { formato });
  prims.push(...r.prims,
    rect(caixa.x, yT, caixa.w, topoH, c.topo),
    icone('seta-esquerda', caixa.x + 20 * u, yT + topoH / 2 - 15 * u, 30 * u, c.textoTopo));
  let xi = caixa.x + caixa.w - 54 * u;
  for (const nome of ['mais', 'caixa-entrada', 'lixeira', 'arquivar']) {
    prims.push(icone(nome, xi, yT + topoH / 2 - 14 * u, 28 * u, c.textoTopo));
    xi -= 58 * u;
  }
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(dados.data), c.topo, c.textoTopo));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, r.y - caixa.y), cortadas: r.cortadas, suportado: true };
}

// ── Página impressa ──────────────────────────────────────────────────────────

function paginaImpressa(ctx, dados, caixa) {
  const { p, u, c } = ctx;
  const s = n => n * u;
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const imp = dados.impressao ?? {};
  const margem = p.margem * u;
  const x0 = caixa.x + margem;
  const larg = caixa.w - 2 * margem;
  const tamCab = s(17);

  // cabeçalho do navegador: data à esquerda, título no meio
  const dataImp = imp.data || dados.data || '';
  const titulo = imp.titulo || `Vila Mail - ${dados.assunto}`;
  const yCab = caixa.y + s(22);
  const bData = dataImp ? bloco(ctx, dataImp, { w: caixa.w * 0.28, tamanho: tamCab, cor: c.texto, maxLinhas: 1, lh: 1.2 }) : null;
  if (bData) prims.push(bData.fazer(caixa.x + s(28), yCab));
  const bTit = bloco(ctx, titulo, { w: caixa.w * 0.5, tamanho: tamCab, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(centrado(bTit, caixa.x + caixa.w * 0.25, caixa.w * 0.5, yCab));

  // conteúdo: logotipo e conta, linha, assunto, linha, a mensagem
  let y = caixa.y + s(96);
  const logo = logotipo(ctx, x0, y, s(40), { tamNome: s(26), corNome: c.suave });
  prims.push(...logo.prims);
  const conta = imp.conta || dados.para[0];
  if (conta) {
    const b = bloco(ctx, conta, { w: larg - logo.w - s(30), tamanho: s(20), peso: 700, cor: c.texto, align: 'right', maxLinhas: 1, lh: 1.2 });
    prims.push(b.fazer(x0 + larg - b.w, y + (s(40) - b.h) / 2));
  }
  y += s(40) + s(14);
  prims.push(rect(x0, y, larg, Math.max(1, s(2)), c.texto));
  y += s(26);

  const fimConteudo = caixa.y + caixa.h - s(84);
  const r = mensagemAberta(ctx, dados, { x: x0, y, w: larg, fim: fimConteudo }, { formato: 'impresso' });
  prims.push(...r.prims);

  // rodapé do navegador: endereço à esquerda, página à direita
  const url = imp.url || `https://vilamail.com.br/mail/u/0/?ik=${hexDe(dados.de.nome, 10)}&view=pt&search=all&th=${hexDe(dados.assunto, 16)}`;
  const pagina = imp.pagina || (r.cortadas > 0 ? '1/2' : '1/1');
  const yRod = caixa.y + caixa.h - s(22) - tamCab * 1.2;
  const bPag = bloco(ctx, pagina, { w: s(120), tamanho: tamCab, cor: c.texto, align: 'right', maxLinhas: 1, lh: 1.2 });
  prims.push(bPag.fazer(caixa.x + caixa.w - s(28) - bPag.w, yRod));
  const bUrl = bloco(ctx, url, { w: caixa.w - s(56) - bPag.w - s(40), tamanho: tamCab, cor: c.texto, maxLinhas: 1, lh: 1.2 });
  prims.push(bUrl.fazer(caixa.x + s(28), yRod));
  return { primitivas: prims, alturaUsada: caixa.h, cortadas: r.cortadas, suportado: true };
}

// ── Caixa de entrada ─────────────────────────────────────────────────────────

export function diagramarEmailCaixa(ctx, dados, caixa) {
  const formato = formatoDe(ctx, dados, caixa);
  if (formato === 'desktop') return caixaDesktop(ctx, dados, caixa);
  return caixaCelular(ctx, dados, caixa, formato === 'impresso');
}

const naoLidosDe = dados => dados.emails.filter(e => !e.lido).length;

function caixaCelular(ctx, dados, caixa, impresso) {
  const { p, u, c } = ctx;
  const s = n => n * u;
  const margem = s(24);
  const prims = [rect(caixa.x, caixa.y, caixa.w, caixa.h, c.fundo)];
  const busca = dados.busca?.trim() || null;
  const yS = caixa.y + ctx.status;

  // busca em pílula, com o menu e a conta
  const buscaH = s(92);
  const yB = yS + s(14);
  prims.push(rect(caixa.x + margem, yB, caixa.w - 2 * margem, buscaH, c.campo, buscaH / 2));
  prims.push(icone(busca ? 'seta-esquerda' : 'menu', caixa.x + margem + s(28), yB + (buscaH - s(34)) / 2, s(34), c.icone));
  const avD = s(56);
  prims.push(...avatar(ctx, dados.conta || 'eu', null, caixa.x + caixa.w - margem - s(20) - avD, yB + (buscaH - avD) / 2, avD, c.marca));
  const tb = bloco(ctx, busca ?? 'Pesquisar no e-mail', { w: caixa.w - 2 * margem - s(110) - avD - s(40), tamanho: s(28), cor: busca ? c.texto : c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(tb.fazer(caixa.x + margem + s(90), yB + (buscaH - tb.h) / 2));

  // nome da pasta (ou da busca)
  let y = yB + buscaH + s(30);
  const rot = bloco(ctx, busca ? 'Resultados da pesquisa' : dados.pasta, { w: caixa.w - 2 * margem, tamanho: s(23), peso: 500, cor: c.suave, maxLinhas: 1, lh: 1.2 });
  prims.push(rot.fazer(caixa.x + margem, y));
  y += rot.h + s(16);

  // a lista
  const linhaH = s(160);
  const av = s(80);
  const fim = caixa.y + caixa.h;
  let cortadas = 0;
  const tx = caixa.x + margem + av + s(26);
  const direita = caixa.x + caixa.w - margem;
  for (let i = 0; i < dados.emails.length; i++) {
    if (y + linhaH > fim) { cortadas = dados.emails.length - i; break; }
    const e = dados.emails[i];
    const forte = !e.lido;
    const yc = y + s(18);
    prims.push(...avatar(ctx, e.de, null, caixa.x + margem, yc + s(4), av));
    // 1ª linha: remetente e data
    const tamD = s(22);
    const dataB = e.data ? bloco(ctx, e.data, { w: s(200), tamanho: tamD, peso: forte ? 700 : 400, cor: forte ? c.texto : c.suave, align: 'right', maxLinhas: 1, lh: 1.3 }) : null;
    const tamN = s(29);
    const nomeB = bloco(ctx, e.de, { w: direita - tx - (dataB ? dataB.w + s(16) : 0), tamanho: tamN, peso: forte ? 700 : 400, cor: c.texto, maxLinhas: 1, lh: 1.3 });
    prims.push(...linhaComBusca(ctx, nomeB, tx, yc, busca, c.destaqueBusca));
    if (dataB) prims.push(dataB.fazer(direita - dataB.w, yc + (nomeB.h - dataB.h) / 2 + s(1)));
    // 2ª linha: rótulo e assunto
    const y2 = yc + nomeB.h + s(2);
    const tamA = s(26);
    let xa = tx;
    if (e.importante) { prims.push(icone('importante', xa, y2 + (tamA * 1.3 - s(24)) / 2, s(24), c.importante)); xa += s(30); }
    if (e.rotulo) {
      const ch = chip(ctx, e.rotulo, { tam: s(19), fundo: c.chip, cor: c.textoChip });
      if (xa + ch.w < direita - s(120)) { prims.push(...ch.fazer(xa, y2 + (tamA * 1.3 - ch.h) / 2)); xa += ch.w + s(10); }
    }
    const assB = bloco(ctx, e.assunto, { w: direita - xa, tamanho: tamA, peso: forte ? 700 : 400, cor: c.texto, maxLinhas: 1, lh: 1.3 });
    prims.push(...linhaComBusca(ctx, assB, xa, y2, busca, c.destaqueBusca));
    // 3ª linha: prévia, anexo e estrela
    const y3 = y2 + assB.h;
    const tamP = s(25);
    const ic = s(34);
    const wIcones = ic + (e.anexo ? ic + s(10) : 0) + s(10);
    if (e.previa) {
      const prevB = bloco(ctx, e.previa, { w: direita - tx - wIcones, tamanho: tamP, cor: c.suave, maxLinhas: 1, lh: 1.3 });
      prims.push(...linhaComBusca(ctx, prevB, tx, y3, busca, c.destaqueBusca));
    }
    prims.push(icone(e.estrela ? 'estrela-cheia' : 'estrela', direita - ic, y3 + (tamP * 1.3 - ic) / 2, ic, e.estrela ? c.estrela : c.suave));
    if (e.anexo) prims.push(icone('clipe', direita - 2 * ic - s(10), y3 + (tamP * 1.3 - ic) / 2, ic, c.suave));
    y += linhaH;
  }

  // escrever
  if (!impresso) {
    const escrever = bloco(ctx, 'Escrever', { w: s(300), tamanho: s(28), peso: 600, cor: c.textoEscrever, maxLinhas: 1, lh: 1.2 });
    const h = s(112);
    const w = s(36) + s(40) + s(20) + escrever.w + s(44);
    const x = caixa.x + caixa.w - s(32) - w;
    const yE = caixa.y + caixa.h - s(40) - h;
    prims.push(rect(x, yE, w, h, c.escrever, s(32), { sombra: 'rgba(0, 0, 0, 0.18)' }));
    prims.push(icone('lapis', x + s(36), yE + (h - s(40)) / 2, s(40), c.textoEscrever));
    prims.push(escrever.fazer(x + s(36) + s(40) + s(20), yE + (h - escrever.h) / 2));
  }
  prims.push(...barraStatus(ctx, caixa, horaDoPrint(dados.emails.find(e => /\d:\d\d/.test(e.data ?? ''))?.data), c.fundo, c.texto));
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, y - caixa.y), cortadas, suportado: true };
}

function caixaDesktop(ctx, dados, caixa) {
  const { c } = ctx;
  const busca = dados.busca?.trim() || null;
  const { prims, cartao, s } = chromeDesktop(ctx, caixa, { busca, conta: dados.conta, pastas: dados.pastas, pasta: dados.pasta, naoLidas: naoLidosDe(dados) });

  // barra de ferramentas e contagem
  const barraH = s(88);
  prims.push(...barraDeFerramentas(ctx, cartao.x + s(36), cartao.y + s(4), barraH, ['quadrado', 'relogio', 'mais'], s));
  const n = dados.emails.length;
  const total = dados.total ?? n;
  if (n) {
    const cont = bloco(ctx, `1–${formataNumero(n)} de ${formataNumero(Math.max(total, n))}`, { w: s(400), tamanho: s(22), cor: c.suave, align: 'right', maxLinhas: 1, lh: 1.2 });
    prims.push(cont.fazer(cartao.x + cartao.w - s(40) - cont.w, cartao.y + s(4) + (barraH - cont.h) / 2));
  }

  // linhas
  let y = cartao.y + s(4) + barraH;
  const linhaH = s(70);
  const fim = cartao.y + cartao.h - s(16);
  const x0 = cartao.x;
  const x1 = cartao.x + cartao.w;
  const tam = s(24);
  let cortadas = 0;
  for (let i = 0; i < n; i++) {
    if (y + linhaH > fim) { cortadas = n - i; break; }
    const e = dados.emails[i];
    const forte = !e.lido;
    if (e.lido) prims.push(rect(x0, y, cartao.w, linhaH, c.lido));
    prims.push(rect(x0, y + linhaH - Math.max(1, s(1.5)), cartao.w, Math.max(1, s(1.5)), c.linha));
    const ic = s(32);
    const yi = y + (linhaH - ic) / 2;
    let x = x0 + s(36);
    prims.push(icone('quadrado', x, yi, ic, c.suave));
    x += ic + s(20);
    prims.push(icone(e.estrela ? 'estrela-cheia' : 'estrela', x, yi, ic, e.estrela ? c.estrela : c.suave));
    x += ic + s(20);
    if (e.importante) prims.push(icone('importante', x, yi, ic, c.importante));
    x += ic + s(24);
    const yt = y + (linhaH - tam * 1.3) / 2;
    const nomeB = bloco(ctx, e.de, { w: s(260), tamanho: tam, peso: forte ? 700 : 400, cor: c.texto, maxLinhas: 1, lh: 1.3 });
    prims.push(...linhaComBusca(ctx, nomeB, x, yt, busca, c.destaqueBusca));
    x += s(290);
    // à direita: data e clipe
    const dataB = e.data ? bloco(ctx, e.data, { w: s(180), tamanho: s(22), peso: forte ? 700 : 400, cor: forte ? c.texto : c.suave, align: 'right', maxLinhas: 1, lh: 1.3 }) : null;
    let xd = x1 - s(36);
    if (dataB) { xd -= dataB.w; prims.push(dataB.fazer(xd, y + (linhaH - dataB.h) / 2)); }
    if (e.anexo) { xd -= ic + s(18); prims.push(icone('clipe', xd, yi, ic, c.suave)); }
    const limite = xd - s(24);
    if (e.rotulo && x + s(200) < limite) {
      const ch = chip(ctx, e.rotulo, { tam: s(19), fundo: c.chip, cor: c.textoChip });
      prims.push(...ch.fazer(x, y + (linhaH - ch.h) / 2));
      x += ch.w + s(10);
    }
    // assunto em negrito (se não lido) e a prévia na mesma linha, cortada
    const ass = bloco(ctx, e.assunto, { w: Math.max(s(40), limite - x), tamanho: tam, peso: forte ? 700 : 400, cor: c.texto, maxLinhas: 1, lh: 1.3 });
    prims.push(...linhaComBusca(ctx, ass, x, yt, busca, c.destaqueBusca));
    x += ass.w + ctx.larg(' ', tam);
    if (e.previa && limite - x > s(80)) {
      const prev = bloco(ctx, `— ${e.previa}`, { w: limite - x, tamanho: tam, cor: c.suave, maxLinhas: 1, lh: 1.3 });
      prims.push(...linhaComBusca(ctx, prev, x, yt, busca, c.destaqueBusca));
    }
    y += linhaH;
  }
  if (!n) {
    const vazio = bloco(ctx, busca ? `Nenhuma mensagem corresponde a “${busca}”.` : 'Nenhuma conversa nesta pasta.', { w: cartao.w - s(80), tamanho: s(24), cor: c.suave, align: 'center', maxLinhas: 2, lh: 1.3 });
    prims.push(centrado(vazio, cartao.x, cartao.w, y + s(60)));
  }
  return { primitivas: prims, alturaUsada: Math.min(caixa.h, y - caixa.y), cortadas, suportado: true };
}
