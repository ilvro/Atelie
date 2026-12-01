/**
 * Painel da camada `tela` (T9), dentro do painel de propriedades.
 *
 * Os controles usam `data-field="tela:…"`: o painel de propriedades já cuida do foco ao redesenhar e
 * encaminha cada mudança a `aplicarCampoDaTela`, que devolve a tela nova (validada) ou um erro legível.
 * Botões (mais uma mensagem, alternar, subir, descer, excluir) e o arrastar para reordenar ficam em `ligarPainelDaTela`.
 */
import { escapeHTML as esc } from '../ui/icons.js';
import { numberField, choiceField, checkField } from '../ui/controls.js';
import { TELA_PELES, TELA_TEMAS, TELA_ESQUEMAS } from '../domain/telas/esquema.js';
import {
  alternarRemetente, maisUmaMensagem, moverItem, remetentesDe, trocarTipoDaMensagem, validarTela,
} from '../domain/telas/editar.js';

const TIPOS_DE_MENSAGEM = [
  ['texto', 'Texto'], ['audio', 'Áudio'], ['foto', 'Foto'], ['apagada', 'Apagada'], ['sistema', 'Aviso do sistema'],
  ['chamada-perdida', 'Chamada perdida'], ['localizacao', 'Localização'], ['link', 'Link'], ['figurinha', 'Figurinha'],
];
const ESTADOS = [['enviando', 'Enviando'], ['enviada', 'Enviada ✓'], ['entregue', 'Entregue ✓✓'], ['lida', 'Lida ✓✓ azul']];
const NOME_DO_TIPO = {
  conversa: 'Conversa', 'lista-conversas': 'Lista de conversas', 'email-leitura': 'E-mail aberto', 'email-caixa': 'Caixa de entrada',
  bloqueio: 'Tela de bloqueio', chamadas: 'Chamadas', post: 'Post', perfil: 'Perfil', comentarios: 'Comentários', 'noticia-web': 'Notícia',
  forum: 'Fórum', busca: 'Busca', historico: 'Histórico', localizacao: 'Linha do tempo', galeria: 'Galeria', 'notas-app': 'Notas',
  comprovante: 'Comprovante', 'sms-retro': 'SMS retrô', pager: 'Pager', irc: 'IRC', terminal: 'Terminal', 'janela-retro': 'Janela retrô', cctv: 'Câmera de segurança',
};

/** O `<details>` dos dados em JSON fica aberto entre um redesenho e outro. */
let jsonAberto = false;
/** O cartão de mensagem que está sendo arrastado. */
let arrastando = null;

const opcoes = (lista, atual) => lista.map(([v, n]) => `<option value="${esc(v)}" ${v === atual ? 'selected' : ''}>${esc(n)}</option>`).join('');

function cartaoDaMensagem(m, i, total, remetentes, locked) {
  const dis = locked ? 'disabled' : '';
  const tipo = m.tipo ?? 'texto';
  const de = m.de === 'eu' ? 'eu' : m.de;
  const nomes = remetentes.includes(de) || tipo === 'sistema' ? remetentes : [...remetentes, de];
  const lado = tipo === 'sistema' ? 'is-sistema' : de === 'eu' ? 'is-eu' : 'is-outro';
  const semTexto = ['apagada', 'chamada-perdida', 'figurinha'].includes(tipo);
  return `
    <li class="tela-msg ${lado}" data-tela-msg="${i}" draggable="${locked ? 'false' : 'true'}">
      <div class="tela-msg-topo">
        <span class="tela-msg-alca" title="Arraste para reordenar" aria-hidden="true">⋮⋮</span>
        ${tipo === 'sistema'
          ? '<span class="tela-msg-de">Sistema</span>'
          : `<select class="tela-msg-de" data-field="tela:m.${i}.de" aria-label="Remetente" ${dis}>${opcoes(nomes.map(n => [n, n === 'eu' ? 'Eu' : n]), de)}</select>`}
        <select data-field="tela:m.${i}.tipo" aria-label="Tipo da mensagem" ${dis}>${opcoes(TIPOS_DE_MENSAGEM, tipo)}</select>
      </div>
      ${semTexto ? '' : `<textarea data-field="tela:m.${i}.texto" rows="2" aria-label="Texto" placeholder="${tipo === 'foto' ? 'Legenda' : tipo === 'audio' ? 'Transcrição (opcional)' : 'Mensagem'}" ${dis}>${esc(m.texto ?? '')}</textarea>`}
      <div class="tela-msg-pe">
        ${tipo === 'sistema' ? '' : `<input type="text" class="tela-msg-hora" data-field="tela:m.${i}.hora" value="${esc(m.hora ?? '')}" placeholder="HH:MM" maxlength="8" aria-label="Hora" title="Hora" ${dis}/>`}
        ${tipo === 'audio' ? `<label class="tela-msg-mini" title="Duração do áudio">Dura <input type="text" data-field="tela:m.${i}.duracao" value="${esc(m.duracao ?? '')}" placeholder="0:47" maxlength="8" ${dis}/></label>` : ''}
        ${de === 'eu' && tipo !== 'sistema' ? `<select data-field="tela:m.${i}.estado" aria-label="Estado" ${dis}><option value="">Sem visto</option>${opcoes(ESTADOS, m.estado)}</select>` : ''}
        <label class="tela-msg-mini" title="Dia da mensagem (Ontem, Hoje, 12 de março): muda o separador">Dia <input type="text" data-field="tela:m.${i}.data" value="${esc(m.data ?? '')}" placeholder="—" maxlength="40" ${dis}/></label>
        <span class="tela-msg-acoes">
          ${tipo === 'sistema' ? '' : `<button type="button" class="at-btn is-sm" data-tela-acao="alternar" data-i="${i}" title="Trocar quem envia" ${dis}>⇄</button>`}
          <button type="button" class="at-btn is-sm" data-tela-acao="subir" data-i="${i}" title="Subir" ${i === 0 || locked ? 'disabled' : ''}>↑</button>
          <button type="button" class="at-btn is-sm" data-tela-acao="descer" data-i="${i}" title="Descer" ${i === total - 1 || locked ? 'disabled' : ''}>↓</button>
          <button type="button" class="at-btn is-sm" data-tela-acao="excluir" data-i="${i}" title="Excluir a mensagem" aria-label="Excluir a mensagem" ${dis}>×</button>
        </span>
      </div>
    </li>`;
}

function conversaMarkup(d, locked) {
  const dis = locked ? 'disabled' : '';
  const contato = d.contato ?? {};
  const remetentes = remetentesDe(d);
  const mensagens = d.mensagens ?? [];
  const outros = remetentes.filter(n => n !== 'eu');
  return `
    <fieldset class="prop-group" ${dis}>
      <legend class="prop-legend">Contato</legend>
      <label class="field"><span class="field-label">Nome</span><input type="text" data-field="tela:contato.nome" value="${esc(contato.nome ?? '')}" maxlength="60" ${dis}/></label>
      <div class="field-row">
        <label class="field"><span class="field-label">Visto por último<small>03:12 ou texto</small></span><input type="text" data-field="tela:contato.visto" value="${esc(contato.visto ?? '')}" maxlength="40" ${dis}/></label>
        <label class="field"><span class="field-label">Status</span><input type="text" data-field="tela:contato.status" value="${esc(contato.status ?? '')}" maxlength="80" ${dis}/></label>
      </div>
      ${checkField('tela:contato.online', 'Online agora', Boolean(contato.online))}
      ${checkField('tela:grupo', 'Conversa em grupo', Boolean(d.grupo))}
      ${d.grupo ? `
        <label class="field"><span class="field-label">Nome do grupo</span><input type="text" data-field="tela:grupo.nome" value="${esc(d.grupo.nome ?? '')}" maxlength="60" ${dis}/></label>
        <label class="field"><span class="field-label">Membros<small>separados por vírgula</small></span><input type="text" data-field="tela:grupo.membros" value="${esc((d.grupo.membros ?? []).map(m => m.nome).join(', '))}" ${dis}/></label>
      ` : ''}
      <div class="field-row">
        <label class="field"><span class="field-label">Digitando…</span><select data-field="tela:digitando" ${dis}><option value="">Ninguém</option>${opcoes(outros.map(n => [n, n]), d.digitando)}</select></label>
        ${numberField('tela:naoLidas', 'Não lidas', d.naoLidas ?? 0, { min: 0, step: 1, disabled: locked })}
      </div>
    </fieldset>
    <fieldset class="prop-group" ${dis}>
      <legend class="prop-legend">Mensagens <small class="tela-contagem">${mensagens.length}</small></legend>
      ${mensagens.length ? `<ol class="tela-msgs">${mensagens.map((m, i) => cartaoDaMensagem(m, i, mensagens.length, remetentes, locked)).join('')}</ol>` : '<p class="text-mark-hint">Nenhuma mensagem ainda.</p>'}
      <button type="button" class="at-btn tela-mais" data-tela-acao="mais" ${dis}>+ Mais uma mensagem</button>
    </fieldset>`;
}

/** O HTML do painel da tela. */
export function telaPanelMarkup(layer, { locked = false } = {}) {
  const t = layer.tela;
  const dis = locked ? 'disabled' : '';
  const peles = Object.entries(TELA_PELES).map(([id, nome]) => [id, nome]);
  return `
    <fieldset class="prop-group" ${dis}>
      <legend class="prop-legend">Tela · ${esc(NOME_DO_TIPO[t.tipo] ?? t.tipo)}</legend>
      <label class="field"><span class="field-label">Pele</span><select data-field="tela:pele" ${dis}>${opcoes(peles, t.pele)}</select></label>
      ${choiceField('tela:tema', 'Tema', t.tema, TELA_TEMAS.map(v => [v, v === 'claro' ? 'Claro' : 'Escuro']), { disabled: locked })}
      ${numberField('tela:escala', 'Escala da interface', t.escala, { min: 0.25, max: 4, step: 0.05, disabled: locked })}
    </fieldset>
    ${t.tipo === 'conversa' ? conversaMarkup(t.dados, locked) : ''}
    <details class="prop-group tela-json" ${jsonAberto ? 'open' : ''}>
      <summary class="prop-legend">Dados (JSON)</summary>
      <p class="text-mark-hint">${t.tipo === 'conversa' ? 'Tudo o que a conversa guarda, inclusive resposta, foto e link.' : 'O conteúdo desta tela. Campos: ' + esc(Object.keys(TELA_ESQUEMAS[t.tipo]?.dados ?? {}).join(', ')) + '.'}</p>
      <textarea class="tela-json-texto" data-field="tela:dados" rows="12" spellcheck="false" ${dis}>${esc(JSON.stringify(t.dados, null, 2))}</textarea>
    </details>
    <p class="tela-erro" role="alert" hidden></p>`;
}

const RE_MSG = /^m\.(\d+)\.(\w+)$/;

/**
 * Aplica um controle do painel: devolve `{ tela, label, coalesce }`, `{ erro }` ou null (nada a fazer).
 * A tela devolvida já foi validada.
 */
export function aplicarCampoDaTela(layer, field, valor, { digitando = false } = {}) {
  const t = layer.tela;
  if (!t || !field.startsWith('tela:')) return null;
  const k = field.slice(5);
  let dados = t.dados;
  let tela = t;
  let label = 'Editar a tela';
  let coalesce = k;
  const vazio = v => (v === '' || v === undefined || v === null ? undefined : v);
  const sem = (obj, chave, v) => { const o = { ...obj }; if (v === undefined) delete o[chave]; else o[chave] = v; return o; };

  try {
    if (k === 'pele' || k === 'tema') { tela = { ...t, [k]: valor }; label = k === 'pele' ? 'Trocar a pele da tela' : 'Trocar o tema da tela'; }
    else if (k === 'escala') { tela = { ...t, escala: Number(valor) || 1 }; label = 'Escala da tela'; }
    else if (k === 'dados') {
      try { dados = JSON.parse(String(valor)); } catch (e) { return { erro: `JSON inválido: ${e.message}` }; }
      label = 'Editar os dados da tela';
      // Enquanto digita, só confere: o JSON é aplicado ao sair do campo, para não ser reformatado sob o cursor.
      if (digitando) { validarTela({ ...tela, dados }); return { erro: '' }; }
    } else if (k.startsWith('contato.')) {
      const c = k.slice(8);
      dados = { ...dados, contato: sem(dados.contato ?? {}, c, c === 'online' ? Boolean(valor) || undefined : vazio(valor)) };
      label = 'Editar o contato';
    } else if (k === 'grupo') {
      dados = valor
        ? { ...dados, grupo: dados.grupo ?? { nome: dados.contato?.nome || 'Grupo', membros: remetentesDe(dados).filter(n => n !== 'eu').map(nome => ({ nome })) } }
        : sem(dados, 'grupo', undefined);
      label = valor ? 'Virar conversa em grupo' : 'Virar conversa a dois';
      coalesce = null;
    } else if (k === 'grupo.nome') {
      dados = { ...dados, grupo: { ...dados.grupo, nome: valor } };
    } else if (k === 'grupo.membros') {
      const antigos = dados.grupo?.membros ?? [];
      const membros = String(valor).split(',').map(s => s.trim()).filter(Boolean).map(nome => antigos.find(m => m.nome === nome) ?? { nome });
      dados = { ...dados, grupo: { ...dados.grupo, membros } };
      label = 'Membros do grupo';
    } else if (k === 'digitando') {
      dados = sem(dados, 'digitando', vazio(valor));
      coalesce = null;
    } else if (k === 'naoLidas') {
      dados = sem(dados, 'naoLidas', Number(valor) > 0 ? Math.round(Number(valor)) : undefined);
    } else if (RE_MSG.test(k)) {
      const [, si, campo] = RE_MSG.exec(k);
      const i = Number(si);
      if (!dados.mensagens?.[i]) return null;
      label = `Mensagem ${i + 1}`;
      coalesce = `m.${i}.${campo}`;
      if (campo === 'tipo') {
        dados = trocarTipoDaMensagem(dados, i, valor);
        if (valor === 'sistema') dados.mensagens[i] = { ...dados.mensagens[i], de: 'sistema' };
        else if (dados.mensagens[i].de === 'sistema') dados.mensagens[i] = { ...dados.mensagens[i], de: remetentesDe(dados)[1] ?? 'eu' };
        coalesce = null;
      } else {
        const mensagens = [...dados.mensagens];
        let m = sem(mensagens[i], campo, campo === 'texto' ? valor : vazio(valor));
        if (campo === 'de') {
          m = valor === 'eu' ? { ...m, estado: m.estado ?? 'enviada' } : sem(m, 'estado', undefined);
          coalesce = null;
        }
        mensagens[i] = m;
        dados = { ...dados, mensagens };
      }
    } else {
      return null;
    }
    return { tela: validarTela({ ...tela, dados }), label, coalesce };
  } catch (e) {
    return { erro: e.message };
  }
}

/** Ações por botão sobre os dados da conversa: `{ dados, label }` ou `{ erro }`. */
export function acaoDaTela(dados, acao, i) {
  try {
    const mensagens = dados.mensagens ?? [];
    if (acao === 'mais') return { dados: maisUmaMensagem(dados), label: 'Mais uma mensagem' };
    if (acao === 'alternar') return { dados: alternarRemetente(dados, i), label: 'Trocar quem envia' };
    if (acao === 'excluir') return { dados: { ...dados, mensagens: mensagens.filter((_, j) => j !== i) }, label: 'Excluir mensagem' };
    if (acao === 'subir') return { dados: { ...dados, mensagens: moverItem(mensagens, i, i - 1) }, label: 'Subir mensagem' };
    if (acao === 'descer') return { dados: { ...dados, mensagens: moverItem(mensagens, i, i + 1) }, label: 'Descer mensagem' };
  } catch (e) {
    return { erro: e.message };
  }
  return null;
}

export function mostrarErroDaTela(container, erro) {
  const el = container.querySelector('.tela-erro');
  if (!el) return;
  el.textContent = erro;
  el.hidden = !erro;
}

/**
 * Liga os botões e o arrastar. `aplicar(dados, label)` grava os dados novos (validados aqui).
 */
export function ligarPainelDaTela(container, { getLayer, aplicar }) {
  const gravar = r => {
    if (!r) return;
    if (r.erro) { mostrarErroDaTela(container, r.erro); return; }
    const layer = getLayer();
    try {
      aplicar(validarTela({ ...layer.tela, dados: r.dados }), r.label);
    } catch (e) {
      mostrarErroDaTela(container, e.message);
    }
  };
  container.querySelectorAll('[data-tela-acao]').forEach(btn => {
    btn.addEventListener('click', () => {
      const layer = getLayer();
      if (!layer || layer.locked || layer.kind !== 'tela') return;
      gravar(acaoDaTela(layer.tela.dados, btn.dataset.telaAcao, Number(btn.dataset.i)));
    });
  });
  container.querySelector('.tela-json')?.addEventListener('toggle', e => { jsonAberto = e.target.open; });

  const lista = container.querySelector('.tela-msgs');
  if (!lista) return;
  lista.addEventListener('dragstart', e => {
    const card = e.target.closest?.('[data-tela-msg]');
    // Arrastar começa pela alça ou pelo fundo do cartão, nunca de dentro de um campo de texto.
    if (!card || e.target.closest('input, textarea, select')) { e.preventDefault(); return; }
    arrastando = Number(card.dataset.telaMsg);
    card.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(arrastando));
  });
  lista.addEventListener('dragover', e => {
    if (arrastando === null) return;
    e.preventDefault();
    const card = e.target.closest('[data-tela-msg]');
    lista.querySelectorAll('.is-drop-before, .is-drop-after').forEach(c => c.classList.remove('is-drop-before', 'is-drop-after'));
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.classList.add(e.clientY < r.top + r.height / 2 ? 'is-drop-before' : 'is-drop-after');
  });
  lista.addEventListener('drop', e => {
    if (arrastando === null) return;
    e.preventDefault();
    const card = e.target.closest('[data-tela-msg]');
    const de = arrastando;
    arrastando = null;
    if (!card) return;
    const alvo = Number(card.dataset.telaMsg);
    const r = card.getBoundingClientRect();
    let para = e.clientY < r.top + r.height / 2 ? alvo : alvo + 1;
    if (de < para) para -= 1;
    if (para === de) { lista.querySelectorAll('.is-dragging, .is-drop-before, .is-drop-after').forEach(c => c.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after')); return; }
    const layer = getLayer();
    gravar({ dados: { ...layer.tela.dados, mensagens: moverItem(layer.tela.dados.mensagens, de, para) }, label: 'Reordenar mensagens' });
  });
  lista.addEventListener('dragend', () => {
    arrastando = null;
    lista.querySelectorAll('.is-dragging, .is-drop-before, .is-drop-after').forEach(c => c.classList.remove('is-dragging', 'is-drop-before', 'is-drop-after'));
  });
}
