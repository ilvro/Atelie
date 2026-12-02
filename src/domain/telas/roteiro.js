/**
 * A conversa como texto (o roteiro do Preencher e dos campos de modelo), sem depender do documento:
 * `handouts.js` usa este módulo ao preencher campos de tela.
 */

/** `HH:MM` (ou `HH:MM:SS`) mais `n` minutos, dando a volta na meia-noite. */
export function somarMinutos(hora, n) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hora ?? ''));
  if (!m) return '12:00';
  const total = (((Number(m[1]) * 60 + Number(m[2]) + n) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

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

