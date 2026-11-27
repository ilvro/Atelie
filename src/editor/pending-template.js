/**
 * Modelos de expansão ainda não convertidos (`status: 'pending'`, etapa 30): busca o PSD e converte no navegador.
 * Usado pela gaveta (com diálogo, no clique humano) e pelo editor (sem diálogo, para a ponte do assistente).
 */
import { convertPsdJit } from './client-psd-converter.js';

/** Acha o arquivo PSD do modelo pendente: já em mãos, no IndexedDB da expansão ou no servidor. Devolve `{ psdFile, fontFiles, db }`. */
export async function buscarPsdPendente(tpl, { api, notify } = {}) {
  let psdFile = tpl.psdFile;
  const fontFiles = tpl.fontFiles || [];
  let db = null;
  if (api?.expansions?.openDB) {
    db = await api.expansions.openDB().catch(() => null);
  }
  if (!psdFile && db && api?.expansions?.getFile) {
    psdFile = await api.expansions.getFile(tpl.source, tpl.file || tpl.psdPath);
  }
  if (!psdFile && api?.library?.fileURL) {
    try {
      notify?.('Carregando arquivo do modelo...', { tone: 'neutral' });
      const res = await fetch(api.library.fileURL(tpl));
      if (res.ok) {
        const blob = await res.blob();
        psdFile = new File([blob], tpl.fileName || `${tpl.name}.psd`, { type: 'image/vnd.adobe.photoshop' });
      }
    } catch (err) {
      console.warn('[atelie] Erro ao buscar PSD do servidor:', err);
    }
  }
  return { psdFile, fontFiles, db };
}

/**
 * Converte um modelo pendente sem diálogo e devolve o handout. Avisa o progresso por `notify`.
 * `converter` é injetável (testes).
 */
export async function converterPendente(tpl, { api, notify, converter = convertPsdJit } = {}) {
  const { psdFile, fontFiles, db } = await buscarPsdPendente(tpl, { api, notify });
  if (!psdFile) throw new Error(`Não encontrei o arquivo PSD do modelo "${tpl.name ?? tpl.id}".`);
  notify?.(`Convertendo "${tpl.name ?? tpl.id}"...`, { tone: 'neutral' });
  const resultado = await converter({ psdFile, fontFiles, templateItem: tpl, db });
  if (!resultado?.handout) throw new Error(`A conversão de "${tpl.name ?? tpl.id}" não gerou documento.`);
  return resultado.handout;
}
