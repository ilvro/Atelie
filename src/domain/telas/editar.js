/**
 * Edição das telas (T9): o que o painel do editor, o Preencher e a ponte do assistente fazem com uma camada `tela`.
 * Tudo puro: recebe dados e devolve dados novos, sem tocar o DOM.
 */
import { createHandout, effectLayer, imageLayer, setField, telaLayer } from '../handouts.js';
import { TELA_ESQUEMAS, TELA_LIMITES, normalizarTela } from './esquema.js';
import { areaDaTela, encaixarTela } from './encaixar.js';
import { sorteio } from './base.js';

export const ROTULO_DA_TELA = 'Tela';
export const EFEITOS_DE_TELA = ['tela-rachada', 'foto-de-tela'];
export const FUNDOS_DO_APARELHO = ['mesa', 'nenhum'];
export const FUNDO_MESA = 'casa-superficie-wood026';
const PREFIXO_APARELHO = 'casa-aparelho-';

/** Apelidos curtos dos aparelhos da casa (além do id sem o prefixo `casa-aparelho-`). */
export const APELIDOS_DE_APARELHO = Object.freeze({
  celular: 'celular-grafite',
  'celular-preto': 'celular-grafite',
  'celular-branco': 'celular-prata',
  'celular-rosa': 'celular-coral',
  'celular-antigo': 'celular-de-teclas',
  flip: 'celular-de-abrir',
  monitor: 'monitor-crt-bege',
  crt: 'monitor-crt-bege',
});

// ── Horas e remetentes ───────────────────────────────────────────────────────

/** `HH:MM` (ou `HH:MM:SS`) mais `n` minutos, dando a volta na meia-noite. */
export function somarMinutos(hora, n) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hora ?? ''));
  if (!m) return '12:00';
  const total = (((Number(m[1]) * 60 + Number(m[2]) + n) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Quem pode falar na conversa: "eu", depois o contato ou os membros do grupo, depois os nomes que já aparecem. */
export function remetentesDe(dados) {
  const nomes = ['eu'];
  const junta = n => { if (typeof n === 'string' && n.trim() && !nomes.includes(n)) nomes.push(n); };
  if (dados?.grupo?.membros?.length) dados.grupo.membros.forEach(m => junta(m.nome));
  else junta(dados?.contato?.nome || 'ele');
  (dados?.mensagens ?? []).forEach(m => { if (m.tipo !== 'sistema') junta(m.de); });
  return nomes;
}

/** O próximo remetente: na conversa a dois, alterna eu ↔ contato; no grupo, roda pelos membros e volta ao "eu". */
export function proximoRemetente(dados, de) {
  const nomes = remetentesDe(dados);
  const i = nomes.indexOf(de);
  return nomes[(i + 1) % nomes.length] ?? 'eu';
}

/** Troca o remetente da mensagem `i`. O "eu" ganha estado (enviada); o outro lado o perde. */
export function alternarRemetente(dados, i) {
  const mensagens = [...(dados.mensagens ?? [])];
  const m = mensagens[i];
  if (!m) return dados;
  const de = proximoRemetente(dados, m.de);
  const { estado, ...resto } = m;
  mensagens[i] = de === 'eu' ? { ...resto, de, estado: estado ?? 'enviada' } : { ...resto, de };
  return { ...dados, mensagens };
}

/** Mais uma mensagem no fim: a hora herda a última +2 min, e o remetente alterna. */
export function maisUmaMensagem(dados) {
  const mensagens = [...(dados.mensagens ?? [])];
  if (mensagens.length >= TELA_LIMITES.mensagens) throw new Error(`A conversa já tem o máximo de ${TELA_LIMITES.mensagens} mensagens.`);
  const ultima = [...mensagens].reverse().find(m => m.hora);
  const anterior = [...mensagens].reverse().find(m => m.tipo !== 'sistema');
  const de = anterior ? proximoRemetente(dados, anterior.de) : remetentesDe(dados)[1] ?? 'ele';
  const nova = { de, texto: 'Nova mensagem', hora: ultima ? somarMinutos(ultima.hora, 2) : '12:00', ...(de === 'eu' ? { estado: 'enviada' } : {}) };
  return { ...dados, mensagens: [...mensagens, nova] };
}

/** Move o item `de` para a posição `para` (as outras escorregam). */
export function moverItem(lista, de, para) {
  const copia = [...lista];
  if (de < 0 || de >= copia.length) return copia;
  const [item] = copia.splice(de, 1);
  copia.splice(Math.max(0, Math.min(copia.length, para)), 0, item);
  return copia;
}

/** Troca o tipo da mensagem `i`, completando o que o tipo novo exige (texto, duração, hora). */
export function trocarTipoDaMensagem(dados, i, tipo) {
  const mensagens = [...(dados.mensagens ?? [])];
  const m = { ...mensagens[i], tipo };
  if ((tipo === 'texto' || tipo === 'sistema') && !String(m.texto ?? '').trim()) m.texto = tipo === 'sistema' ? 'Mensagens temporárias ativadas' : 'Mensagem';
  if (tipo === 'audio' && !m.duracao) m.duracao = '0:15';
  if (tipo === 'link' && !String(m.texto ?? '').trim() && !m.link?.url) m.link = { url: 'https://exemplo.com' };
  if (tipo !== 'sistema' && !m.hora) m.hora = somarMinutos(mensagens.slice(0, i).reverse().find(x => x.hora)?.hora ?? '11:58', 2);
  if (tipo === 'texto' || tipo === 'sistema') delete m.duracao;
  mensagens[i] = m;
  return { ...dados, mensagens };
}

// ── Erros legíveis ───────────────────────────────────────────────────────────

const SINGULAR = {
  mensagens: 'mensagem', comentarios: 'comentário', conversas: 'conversa', itens: 'item', linhas: 'linha', membros: 'membro',
  notificacoes: 'notificação', chamadas: 'chamada', lugares: 'lugar', fotos: 'foto', anexos: 'anexo', resultados: 'resultado',
  entradas: 'entrada', posts: 'post', corrente: 'mensagem anterior', notas: 'nota', pastas: 'pasta', arquivos: 'arquivo',
};

/**
 * Um caminho de erro da tela em português, com o motivo: `dados.mensagens[3].estado` vira
 * "Mensagem 4, campo estado: Valor inválido (…)"; `dados.grupo.membros[0].cor`, "Grupo, membro 1, campo cor: …".
 */
export function erroLegivel(caminho, motivo) {
  const partes = String(caminho ?? '').replace(/^dados\.?/, '').split('.').filter(Boolean);
  const pedacos = partes.flatMap((p, i) => {
    const m = /^(\w+)\[(\d+)\]$/.exec(p);
    if (m) return [`${SINGULAR[m[1]] ?? `item de ${m[1]}`} ${Number(m[2]) + 1}`];
    return [i === partes.length - 1 ? `campo ${p}` : p];
  });
  if (!pedacos.length) return String(motivo);
  const texto = pedacos.join(', ');
  return `${texto[0].toUpperCase()}${texto.slice(1)}: ${motivo}`;
}

/** Normaliza a tela e, se falhar, lança um erro legível (com `.caminho`). */
export function validarTela(tela) {
  try {
    return normalizarTela(tela);
  } catch (e) {
    if (e.caminho === undefined) throw e;
    const erro = new Error(erroLegivel(e.caminho, e.motivo));
    erro.caminho = e.caminho;
    throw erro;
  }
}

// ── Roteiro da conversa (Preencher) ──────────────────────────────────────────

const ETIQUETAS = { audio: 'áudio', foto: 'foto', apagada: 'apagada', 'chamada-perdida': 'chamada perdida', localizacao: 'localização', link: 'link', figurinha: 'figurinha' };
const TIPO_DA_ETIQUETA = Object.fromEntries(Object.entries(ETIQUETAS).map(([k, v]) => [v.normalize('NFD').replace(/[̀-ͯ]/g, ''), k]));

/**
 * A conversa como texto, uma mensagem por linha: `02:04 Mãe: texto`, `02:05 eu: [áudio 0:47]`,
 * `-- Marcos saiu do grupo` (sistema) e `== Ontem ==` (muda o dia das seguintes).
 */
export function roteiroDaConversa(dados) {
  const linhas = [];
  let dia;
  for (const m of dados?.mensagens ?? []) {
    if (m.data && m.data !== dia) { linhas.push(`== ${m.data} ==`); dia = m.data; }
    if (m.tipo === 'sistema') { linhas.push(`-- ${m.texto ?? ''}`); continue; }
    const tipo = m.tipo ?? 'texto';
    const etiqueta = tipo === 'texto' ? '' : `[${ETIQUETAS[tipo]}${tipo === 'audio' ? ` ${m.duracao}` : ''}]`;
    const corpo = [etiqueta, m.texto ?? ''].filter(Boolean).join(' ').replace(/\n/g, ' ⏎ ');
    linhas.push(`${m.hora ?? ''} ${m.de}: ${corpo}`.trim());
  }
  return linhas.join('\n');
}

/**
 * Lê o roteiro de volta. O que o roteiro não mostra (estado, resposta, foto, link…) vem da mensagem que estava
 * na mesma posição, se ela era do mesmo remetente e tipo. Devolve `{ dados, erros: [{ linha, motivo }] }`.
 */
export function conversaDoRoteiro(texto, dadosAtuais = {}) {
  const antigas = dadosAtuais.mensagens ?? [];
  const mensagens = [];
  const erros = [];
  let dia;
  String(texto ?? '').split('\n').forEach((bruta, n) => {
    const linha = bruta.trim();
    if (!linha) return;
    const separador = /^==\s*(.*?)\s*==$/.exec(linha);
    if (separador) { dia = separador[1] || undefined; return; }
    let m;
    if (linha.startsWith('--')) {
      m = { de: 'sistema', tipo: 'sistema', texto: linha.replace(/^--\s*/, '') };
    } else {
      const r = /^(?:(\d{1,2}:\d{2})\s+)?([^:]{1,60}):\s?(.*)$/.exec(linha);
      if (!r) { erros.push({ linha: n + 1, motivo: 'use "HH:MM Nome: texto"' }); return; }
      const [, hora, de, resto] = r;
      m = { de: de.trim(), hora: hora?.padStart(5, '0') };
      const etiqueta = /^\[([^\]\d]+?)\s*(\d{1,2}:\d{2})?\]\s*(.*)$/.exec(resto);
      const tipo = etiqueta && TIPO_DA_ETIQUETA[etiqueta[1].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
      if (tipo) {
        m.tipo = tipo;
        if (tipo === 'audio') m.duracao = etiqueta[2] ?? '0:15';
        if (etiqueta[3]) m.texto = etiqueta[3];
      } else {
        m.texto = resto;
      }
      if (m.texto) m.texto = m.texto.replace(/ ⏎ /g, '\n');
      if (!m.hora) { const antes = [...mensagens].reverse().find(x => x.hora); m.hora = antes ? somarMinutos(antes.hora, 1) : '12:00'; }
    }
    if (dia) m.data = dia;
    const velha = antigas[mensagens.length];
    if (velha && velha.de === m.de && (velha.tipo ?? 'texto') === (m.tipo ?? 'texto')) {
      for (const k of ['estado', 'resposta', 'encaminhada', 'editada', 'imagem', 'link']) if (velha[k] !== undefined && m[k] === undefined) m[k] = velha[k];
    } else if (m.de === 'eu' && m.tipo !== 'sistema') {
      m.estado = 'lida';
    }
    mensagens.push(m);
  });
  return { dados: { ...dadosAtuais, mensagens }, erros };
}

// ── As telas de um documento ─────────────────────────────────────────────────

/** As camadas `tela` do documento: `[{ rotulo, layerId, tipo, pele, tema, dados }]` (rótulo do campo ou o nome da camada). */
export function telasDoDocumento(h) {
  return (h.layers ?? []).filter(l => l.kind === 'tela' && l.tela).map(l => {
    const campo = (h.fields ?? []).find(f => f.layerId === l.id);
    return { rotulo: campo?.label ?? l.name, layerId: l.id, tipo: l.tela.tipo, pele: l.tela.pele, tema: l.tela.tema, dados: l.tela.dados };
  });
}

// ── Documento novo com uma tela ──────────────────────────────────────────────

const DESKTOP = { width: 1600, height: 1000 };
/** O tamanho natural de cada tipo, no celular e no desktop (o mesmo das folhas de referência). */
const TAMANHOS = {
  forum: { celular: { width: 720, height: 1440 }, desktop: { width: 1600, height: 1300 } },
  irc: { celular: { width: 720, height: 1000 }, desktop: { width: 1400, height: 840 } },
  terminal: { celular: { width: 1400, height: 1040 }, desktop: { width: 1400, height: 1040 } },
  'janela-retro': { celular: { width: 1400, height: 1040 }, desktop: { width: 1400, height: 1040 } },
  cctv: { celular: { width: 1280, height: 960 }, desktop: { width: 1280, height: 960 } },
  'sms-retro': { celular: { width: 576, height: 480 }, desktop: { width: 576, height: 480 } },
  pager: { celular: { width: 720, height: 272 }, desktop: { width: 720, height: 272 } },
};
const SEMPRE_DESKTOP = ['forum', 'terminal', 'janela-retro', 'cctv', 'irc'];

/** O tamanho natural da tela: `formato` nos dados manda; sem ele, alguns tipos já nascem largos. */
export function tamanhoDaTela(tipo, dados = {}, { largo } = {}) {
  const formato = dados.formato;
  const desktop = formato === 'desktop' || (formato !== 'celular' && (largo ?? SEMPRE_DESKTOP.includes(tipo)));
  const t = TAMANHOS[tipo];
  if (t) return { ...(desktop ? t.desktop : t.celular) };
  return desktop ? { ...DESKTOP } : { width: 720, height: 1440 };
}

/** O aparelho pedido no catálogo: aceita o id, o id sem `casa-aparelho-` ou um apelido. */
export function acharAparelho(catalogo, pedido) {
  const aparelhos = (catalogo ?? []).filter(i => i.meta?.tela && String(i.id).startsWith(PREFIXO_APARELHO));
  const curto = String(pedido ?? '').trim().toLowerCase().replace(PREFIXO_APARELHO, '');
  const alvo = APELIDOS_DE_APARELHO[curto] ?? curto;
  const item = aparelhos.find(i => i.id === PREFIXO_APARELHO + alvo) ?? (catalogo ?? []).find(i => i.id === pedido && i.meta?.tela);
  if (item) return item;
  const nomes = aparelhos.map(i => i.id.replace(PREFIXO_APARELHO, ''));
  throw new Error(`Não há o aparelho "${pedido}". Use ${[...nomes, ...Object.keys(APELIDOS_DE_APARELHO)].join(', ') || '(nenhum aparelho na biblioteca)'}.`);
}

/**
 * Monta o documento de uma tela: só o print (a página é a tela) ou o aparelho com a tela encaixada,
 * sobre a mesa ou sem fundo, com tela rachada e/ou foto da tela. A camada `tela` vira o campo "Tela".
 * `aparelho` é o item do catálogo (de `acharAparelho`). Lança erro legível se os dados não validam.
 */
export function montarDocumentoDeTela({ nome, tipo = 'conversa', pele, tema, dados = {}, aparelho = null, efeitos = [], fundo, mesa = true, semente = 1 }) {
  if (!Object.hasOwn(TELA_ESQUEMAS, tipo)) throw new Error(`Tipo de tela "${tipo}" não existe. Use ${Object.keys(TELA_ESQUEMAS).join(', ')}.`);
  for (const e of efeitos) if (!EFEITOS_DE_TELA.includes(e)) throw new Error(`Efeito "${e}" não existe. Use ${EFEITOS_DE_TELA.join(', ')}.`);
  const tela = validarTela({ tipo, ...(pele ? { pele } : {}), ...(tema ? { tema } : {}), dados });
  const rand = sorteio(semente);
  const doc = createHandout({ name: nome || 'Tela' });

  if (!aparelho) {
    const tam = tamanhoDaTela(tipo, tela.dados);
    doc.page = { ...doc.page, ...tam, background: tela.pele === 'impresso' ? '#ffffff' : '#00000000' };
    const camada = telaLayer({ name: ROTULO_DA_TELA, x: 0, y: 0, ...tam, tela });
    doc.layers = [camada];
    if (efeitos.includes('tela-rachada')) doc.layers.push(rachadura({ x: 0, y: 0, ...tam, rotation: 0, raio: 0 }, rand, semente));
    if (efeitos.includes('foto-de-tela')) doc.layers.push(fotoDaTela(doc.page, semente));
    return setField(doc, camada.id, ROTULO_DA_TELA);
  }

  const a = aparelho.meta.tela;
  const margem = Math.round(Math.max(aparelho.width, aparelho.height) * 0.14);
  const comMesa = (fundo ?? 'mesa') === 'mesa';
  const page = { width: aparelho.width + 2 * margem, height: aparelho.height + 2 * margem };
  doc.page = { ...doc.page, ...page, background: comMesa ? '#3a2a1e' : /^#[0-9a-f]{6}$/i.test(fundo ?? '') ? fundo : '#00000000' };
  const giro = comMesa ? Math.round((rand() * 2 - 1) * 7) : 0;
  const caixaDoAparelho = imageLayer({ name: 'Aparelho', x: margem, y: margem, width: aparelho.width, height: aparelho.height, rotation: giro, image: { src: { library: aparelho.id } } });
  const largo = a.w > a.h;
  const natural = tamanhoDaTela(tipo, tela.dados, { largo });
  const escala = Math.min(4, Math.max(0.25, Math.round((a.w / natural.width) * 100) / 100));
  const camadaTela = telaLayer({ name: ROTULO_DA_TELA, ...natural, tela: { ...tela, escala } });
  doc.layers = [
    ...(comMesa && mesa ? [imageLayer({ name: 'Mesa', x: 0, y: 0, ...page, image: { src: { library: FUNDO_MESA }, fit: 'cover' } })] : []),
    camadaTela,
    caixaDoAparelho,
  ];
  let pronto = encaixarTela(doc, caixaDoAparelho.id, aparelho, { tela: camadaTela.id, escala });
  if (efeitos.includes('tela-rachada')) pronto.layers.push(rachadura(areaDaTela(caixaDoAparelho, aparelho), rand, semente));
  if (efeitos.includes('foto-de-tela')) pronto.layers.push(fotoDaTela(pronto.page, semente));
  pronto = setField(pronto, camadaTela.id, ROTULO_DA_TELA);
  return pronto;
}

function rachadura(area, rand, semente) {
  return effectLayer({
    name: 'Tela rachada', x: area.x, y: area.y, width: area.width, height: area.height, rotation: area.rotation ?? 0,
    effect: { type: 'tela-rachada', seed: semente, amount: 0.75, params: { x: round2(0.2 + rand() * 0.6), y: round2(0.15 + rand() * 0.5), raios: 10 + Math.floor(rand() * 8), raio: area.raio ?? 0 } },
  });
}

function fotoDaTela(page, semente) {
  return effectLayer({
    name: 'Foto da tela', x: 0, y: 0, width: page.width, height: page.height,
    effect: { type: 'foto-de-tela', seed: semente, amount: 0.8, params: { moire: 0.5, reflexo: 0.5, perspectiva: 0.4, desfoque: 0.4, dedo: true, fundo: '#141416' } },
  });
}

const round2 = v => Math.round(v * 100) / 100;

/** Os campos de um tipo, compactos, para erros e descrições: `contato{nome*,status,…}, mensagens[{de*,hora,tipo:texto|audio…}]`. */
export function resumoDoEsquema(tipo) {
  const esquema = TELA_ESQUEMAS[tipo];
  if (!esquema) return '';
  const desc = d => {
    switch (d.t) {
      case 'obj': return `{${campos(d.campos)}}`;
      case 'lista': return `[${desc(d.item)}]`;
      case 'escolha': return `:${d.valores.map(String).join('|')}`;
      case 'hora': return ':HH:MM';
      case 'duracao': return ':M:SS';
      case 'imagem': return ':{library}';
      case 'cor': return ':#rrggbb';
      case 'num': return ':n';
      case 'bool': return ':bool';
      default: return '';
    }
  };
  const campos = c => Object.entries(c).map(([k, d]) => `${k}${d.obrig && d.padrao === undefined ? '*' : ''}${desc(d)}`).join(',');
  return campos(esquema.dados);
}
