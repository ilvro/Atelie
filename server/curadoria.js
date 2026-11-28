/**
 * Curadoria das expansões (D3): `curadoria.json` ao lado do `library.json` sobrepõe nome, época, tom,
 * descrição, etiquetas e rótulos de campo de cada modelo. O arquivo vive em `data-private/` (fora do git).
 * Formato: `{ "<id>": { name, era, tom, description, tags, fieldLabels: { "<rótulo antigo>": "<rótulo novo>" } } }`.
 */
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';

export const NOME_DO_ARQUIVO = 'curadoria.json';

/** Aplica a entrada ao item, sem mutá-lo. Campos ausentes na entrada ficam como estão. */
export function aplicarCuradoria(item, entrada) {
  if (!entrada || typeof entrada !== 'object') return item;
  const saida = { ...item };
  for (const campo of ['name', 'era', 'tom', 'description']) {
    if (typeof entrada[campo] === 'string' && entrada[campo].trim()) saida[campo] = entrada[campo].trim();
  }
  if (Array.isArray(entrada.tags)) saida.tags = entrada.tags.map(String);
  if (entrada.fieldLabels && Array.isArray(saida.fields)) {
    saida.fields = saida.fields.map(r => entrada.fieldLabels[r] ?? r);
  }
  return saida;
}

/** Lê a curadoria da pasta da expansão: `{ mtimeMs, entradas }` (`entradas` vazio se não houver arquivo ou for inválido). */
export async function lerCuradoria(dir) {
  const arquivo = path.join(dir, NOME_DO_ARQUIVO);
  let st;
  try { st = await stat(arquivo); } catch { return { mtimeMs: 0, entradas: {} }; }
  try {
    const dados = JSON.parse(await readFile(arquivo, 'utf8'));
    return { mtimeMs: st.mtimeMs, entradas: dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {} };
  } catch (err) {
    console.warn(`[atelie] curadoria.json ignorado (${err.message}).`);
    return { mtimeMs: st.mtimeMs, entradas: {} };
  }
}
