/**
 * Campos de modelo que apontam para um trecho dos dados de uma tela (T10).
 *
 * Um campo `{ layerId, label, caminho: 'contato.nome' }` numa camada `tela` é lido e escrito como texto,
 * guiado pelo esquema do tipo: listas de textos viram linhas (ou vírgulas, como "para"), a conversa vira o
 * roteiro do Preencher, números viram números e imagens passam como `{ library }`/`{ upload }`.
 * Sem `caminho`, o campo é a tela inteira (os dados em objeto), como na T1.
 * Não depende de `handouts.js` (que usa este módulo em `fillFields` e `validateHandout`).
 */
import { TELA_ESQUEMAS, normalizarTela } from './esquema.js';
import { roteiroDaConversa, conversaDoRoteiro, somarMinutos } from './roteiro.js';

export const CAMINHO_RE = /^[A-Za-z]\w*(?:\[\d+\])?(?:\.[A-Za-z]\w*(?:\[\d+\])?)*$/;
/** Listas de textos lidas e escritas separadas por vírgula (as demais, uma por linha). */
const POR_VIRGULA = new Set(['para', 'cc', 'nicks', 'botoes', 'sugestoes']);

/** `contato.nome` → `['contato', 'nome']`; `anexos[0].nome` → `['anexos', 0, 'nome']`. */
export function partesDoCaminho(caminho) {
  if (typeof caminho !== 'string' || !CAMINHO_RE.test(caminho)) return null;
  return caminho.split('.').flatMap(p => {
    const m = /^(\w+)\[(\d+)\]$/.exec(p);
    return m ? [m[1], Number(m[2])] : [p];
  });
}

/** O descritor do esquema no caminho (ou null se o caminho não existe no tipo). */
export function descritorDoCaminho(tipo, caminho) {
  const partes = partesDoCaminho(caminho);
  if (!partes || !TELA_ESQUEMAS[tipo]) return null;
  let d = { t: 'obj', campos: TELA_ESQUEMAS[tipo].dados };
  for (const p of partes) {
    if (typeof p === 'number') { if (d.t !== 'lista') return null; d = d.item; continue; }
    if (d.t !== 'obj' || !Object.hasOwn(d.campos, p)) return null;
    d = d.campos[p];
  }
  return d;
}

function ler(dados, partes) {
  let v = dados;
  for (const p of partes) { if (v == null) return undefined; v = v[p]; }
  return v;
}

function escrever(dados, partes, valor) {
  const raiz = structuredClone(dados ?? {});
  let cur = raiz;
  partes.forEach((p, i) => {
    if (i === partes.length - 1) {
      if (valor === undefined) { if (Array.isArray(cur)) cur.splice(p, 1); else delete cur[p]; } else cur[p] = valor;
      return;
    }
    if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = typeof partes[i + 1] === 'number' ? [] : {};
    cur = cur[p];
  });
  return raiz;
}

// Listas de mensagens simples (SMS retrô, pager, IRC): `HH:MM Nome: texto`, uma por linha.
const SIMPLES = { 'sms-retro:mensagens': 'de', 'pager:mensagens': 'de', 'irc:linhas': 'nick' };

function roteiroSimples(lista, chave) {
  return (lista ?? []).map(m => [m.hora, m[chave] ? `${m[chave]}:` : '', m.texto].filter(Boolean).join(' ')).join('\n');
}

function simplesDoRoteiro(texto, chave, antigos = []) {
  const itens = [];
  let hora;
  for (const linha of String(texto ?? '').split('\n').map(l => l.trim()).filter(Boolean)) {
    const r = /^(?:(\d{1,2}:\d{2}(?::\d{2})?)\s+)?(?:([^:\s][^:]{0,39}):\s)?(.*)$/.exec(linha);
    const item = { ...(antigos[itens.length] ?? {}) };
    if (r[1]) hora = r[1];
    else if (hora) hora = somarMinutos(hora, 1);
    if (hora) item.hora = hora; else delete item.hora;
    // Sem nome, a linha continua com quem falou antes (ou fica sem, onde o tipo permite).
    const nome = r[2]?.trim() ?? itens.at(-1)?.[chave];
    if (nome) item[chave] = nome; else delete item[chave];
    item.texto = r[3];
    itens.push(item);
  }
  return itens;
}

/** O valor do campo como texto (ou a imagem, em campo de imagem). */
export function textoDoCampo(tela, caminho) {
  const d = descritorDoCaminho(tela?.tipo, caminho);
  if (!d) return '';
  const v = ler(tela.dados, partesDoCaminho(caminho));
  if (d.t === 'imagem') return v ?? null;
  if (tela.tipo === 'conversa' && caminho === 'mensagens') return roteiroDaConversa(tela.dados);
  const simples = SIMPLES[`${tela.tipo}:${caminho}`];
  if (simples) return roteiroSimples(v, simples);
  if (d.t === 'lista' && d.item.t !== 'obj') return (v ?? []).join(POR_VIRGULA.has(String(caminho.split('.').pop())) ? ', ' : '\n');
  if (v == null) return '';
  if (typeof v === 'object') return JSON.stringify(v, null, 2);
  return String(v);
}

/** O valor bruto que vai nos dados, a partir do texto (ou da imagem) do campo. Lança se não der para converter. */
function valorDoTexto(tela, caminho, d, entrada) {
  const ultima = String(caminho.split('.').pop()).replace(/\[\d+\]$/, '');
  if (d.t === 'imagem') return entrada ?? null;
  const texto = String(entrada ?? '');
  if (tela.tipo === 'conversa' && caminho === 'mensagens') {
    const r = conversaDoRoteiro(texto, tela.dados);
    if (r.erros.length) throw Object.assign(new Error(`Linha ${r.erros[0].linha}: ${r.erros[0].motivo}.`), { caminho });
    return r.dados.mensagens;
  }
  const simples = SIMPLES[`${tela.tipo}:${caminho}`];
  if (simples) return simplesDoRoteiro(texto, simples, ler(tela.dados, partesDoCaminho(caminho)) ?? []);
  if (d.t === 'lista' && d.item.t !== 'obj') {
    const partes = POR_VIRGULA.has(ultima) ? texto.split(/[,\n]/) : texto.split('\n');
    return (POR_VIRGULA.has(ultima) ? partes.map(s => s.trim()).filter(Boolean) : partes);
  }
  if (d.t === 'lista' || d.t === 'obj') {
    try { return JSON.parse(texto); } catch { throw Object.assign(new Error('Este campo espera JSON.'), { caminho }); }
  }
  if (d.t === 'num') { const n = Number(texto.replace(/\./g, '').replace(',', '.')); return texto.trim() === '' ? undefined : n; }
  if (d.t === 'bool') return /^(sim|s|true|1|verdadeiro)$/i.test(texto.trim());
  if (texto === '' && !d.obrig) return undefined;
  return texto;
}

/**
 * A tela com o campo preenchido, já validada. Lança `Error` com `.caminho` (relativo à tela) se o valor
 * não serve (hora inválida, roteiro com linha sem nome…).
 */
export function telaComCampo(tela, caminho, entrada) {
  const d = descritorDoCaminho(tela?.tipo, caminho);
  if (!d) throw Object.assign(new Error(`A tela ${tela?.tipo ?? '?'} não tem o campo "${caminho}".`), { caminho: '' });
  const valor = valorDoTexto(tela, caminho, d, entrada);
  return normalizarTela({ ...tela, dados: escrever(tela.dados, partesDoCaminho(caminho), valor) });
}

/** O campo espera uma imagem? */
export const campoDeImagem = (tela, caminho) => descritorDoCaminho(tela?.tipo, caminho)?.t === 'imagem';

/** A chave de `fillFields` de um campo: o `layerId`, ou `layerId#caminho` num trecho de tela. */
export const chaveDoCampo = f => (f.caminho ? `${f.layerId}#${f.caminho}` : f.layerId);
