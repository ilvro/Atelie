// A ligação do Ateliê com a mesa (contrato v1, ver Atlas/docs/PLATAFORMA.md): atende `atelie.abrir { ref }` abrindo o documento
// e avisa `atelie.documento-salvo` quando um documento é arquivado. É só o barramento de eventos da mesa: o contrato com o
// Tabletop (banco `mesa-handouts-v1`, canal `mesa:handout`, janela e HTTP) continua como está, em `data/exchange.js`.
// Sem BroadcastChannel, ou sem a campanha ativa, nada muda: o Ateliê funciona como antes.
import { abrirRepositorioCampanha, criarBarramento, criarRef, mesmaRef } from '../vendor/mesa-core/index.js';

const CHAVE_CAMPANHA_ATIVA = 'mesa:campanha-ativa';
const BANCO_DE_PISTAS = 'mesa-handouts-v1';
const MAX_BYTES_MINIATURA = 256 * 1024;
const MAX_LADO_MINIATURA = 512;

export const refDoDocumento = id => criarRef('atelie', 'documento', String(id));

/**
 * Reduz um Blob de imagem para servir como miniatura leve de entidade na campanha:
 * retorna o próprio blob se `<= 256 KB`; acima disso, redimensiona proporcionalmente
 * para no máximo `512 px` de lado em `image/webp` (`quality: 0.85`) quando o ambiente
 * suporta `createImageBitmap` e `OffscreenCanvas`.
 */
export async function gerarMiniatura(blob) {
  if (!(blob instanceof Blob) || blob.size === 0) return null;
  if (blob.type && !blob.type.startsWith('image/')) return null;
  if (blob.size <= MAX_BYTES_MINIATURA) return blob;
  const criarBitmap = globalThis.createImageBitmap;
  const Canvas = globalThis.OffscreenCanvas;
  if (typeof criarBitmap !== 'function' || typeof Canvas !== 'function') return blob;
  try {
    const bmp = await criarBitmap(blob);
    try {
      const maior = Math.max(bmp.width || 1, bmp.height || 1);
      const escala = maior > MAX_LADO_MINIATURA ? MAX_LADO_MINIATURA / maior : 1;
      const w = Math.max(1, Math.round((bmp.width || 1) * escala));
      const h = Math.max(1, Math.round((bmp.height || 1) * escala));
      const canvas = new Canvas(w, h);
      const ctx = canvas.getContext('2d');
      if (!ctx) return blob;
      ctx.drawImage(bmp, 0, 0, w, h);
      return await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
    } finally {
      bmp.close?.();
    }
  } catch {
    return blob;
  }
}

async function lerBakeNormalDoBanco(id, idb = globalThis.indexedDB) {
  if (!id || !idb) return null;
  try {
    if (typeof idb.databases === 'function') {
      const dbs = await idb.databases();
      if (!dbs.some(d => d.name === BANCO_DE_PISTAS)) return null;
    }
    const db = await new Promise(resolve => {
      try {
        const req = idb.open(BANCO_DE_PISTAS);
        req.onupgradeneeded = () => {
          try { req.transaction?.abort(); } catch { /* ignora */ }
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        req.onsuccess = () => {
          const banco = req.result;
          if (banco.objectStoreNames.contains('bakes')) resolve(banco);
          else { banco.close(); resolve(null); }
        };
      } catch {
        resolve(null);
      }
    });
    if (!db) return null;
    try {
      return await new Promise(resolve => {
        const tx = db.transaction('bakes', 'readonly');
        const req = tx.objectStore('bakes').get([String(id), 'normal']);
        req.onsuccess = () => resolve(req.result?.blob instanceof Blob ? req.result.blob : null);
        req.onerror = () => resolve(null);
        tx.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

const campanhaAtiva = () => {
  try { return localStorage.getItem(CHAVE_CAMPANHA_ATIVA) || null; } catch { return null; }
};

/**
 * Liga o Ateliê à mesa. `atelie` entrega o que o aplicativo sabe fazer: `existe(id)` (o documento está aqui?) e `abrir(id)`.
 * Devolve `{ documentoSalvo, parar }`, seguros de chamar mesmo sem plataforma.
 */
export function iniciarMesa(atelie, ambiente = {}) {
  const semMesa = { documentoSalvo() {}, parar() {} };
  const BC = ambiente.BroadcastChannel ?? globalThis.BroadcastChannel;
  if (typeof BC === 'undefined') return semMesa;
  let barramento;
  try {
    barramento = criarBarramento({ app: 'atelie', campanhaId: campanhaAtiva(), ...(ambiente.criarCanal ? { criarCanal: ambiente.criarCanal } : {}) });
  } catch (erro) {
    console.warn('Ateliê: sem a plataforma da mesa', erro);
    return semMesa;
  }

  barramento.atender('atelie.abrir', async dados => {
    const ref = dados?.ref;
    if (ref?.app !== 'atelie' || ref.tipo !== 'documento') return { ok: false, motivo: 'O Ateliê só abre documentos seus.' };
    let achou = false;
    try { achou = await atelie.existe(ref.id); } catch { /* trata como ausente */ }
    if (!achou) return { ok: false, motivo: 'Este documento não existe neste Ateliê.' };
    await atelie.abrir(ref.id);
    try { globalThis.focus?.(); } catch { /* o navegador pode não deixar trazer a aba à frente */ }
    return { ok: true };
  });

  return {
    /** Avisa que o documento foi arquivado (nova revisão). Não depende de "Compartilhar com o Tabletop". */
    documentoSalvo(handout) {
      if (!handout?.id) return;
      barramento.campanhaId = campanhaAtiva();
      try { barramento.emitir('atelie.documento-salvo', { documento: refDoDocumento(handout.id), ...(Number.isInteger(handout.revision) ? { revisao: handout.revision } : {}) }); }
      catch (erro) { console.warn('Ateliê: documento salvo não avisado', erro); }
    },
    parar() { barramento.fechar(); },
  };
}

/**
 * Registra o documento como `pista` na campanha ativa da Mesa (usado pela ponte do assistente, só em desenvolvimento).
 * Sem duplicar: se a ref já tem entidade e ela é do Ateliê, só atualiza o nome. Sem campanha ativa não faz nada.
 * `ambiente` (testes): `campanhaId`, `abrir` (padrão: `abrirRepositorioCampanha({ app: 'atelie' })`).
 * Devolve `{ registrada: boolean, motivo?: string, entidadeId?: string }`.
 */
export async function registrarPista(handout, ambiente = {}) {
  if (!handout?.id) return { registrada: false, motivo: 'documento sem id' };
  const campanhaId = ambiente.campanhaId === undefined ? campanhaAtiva() : ambiente.campanhaId;
  if (!campanhaId) return { registrada: false, motivo: 'sem campanha ativa na Mesa' };
  const abrir = ambiente.abrir ?? (() => abrirRepositorioCampanha({ app: 'atelie' }));
  const ref = refDoDocumento(handout.id);
  const idb = ambiente.indexedDB !== undefined ? ambiente.indexedDB : globalThis.indexedDB;
  const blobBruto =
    handout.normalBlob ??
    handout.thumbnailBlob ??
    ambiente.normalBlob ??
    await lerBakeNormalDoBanco(handout.id, idb);
  const retrato = blobBruto ? await gerarMiniatura(blobBruto) : null;
  const repo = await abrir();
  try {
    const existente = await repo.entidadeDaRef(campanhaId, ref);
    if (existente) {
      if (existente.criadaPor === 'atelie') {
        const novoNome = handout.name ?? existente.nome;
        if (novoNome !== existente.nome || retrato) {
          await repo.salvarEntidade({
            ...existente,
            nome: novoNome,
            ...(retrato ? { retrato } : {}),
          });
        }
      }
      return { registrada: true, entidadeId: existente.id };
    }
    const nova = await repo.criarEntidade({
      campanhaId,
      tipo: 'pista',
      nome: handout.name || 'Documento',
      refs: [ref],
      ...(retrato ? { retrato } : {}),
    });
    return { registrada: true, entidadeId: nova.id };
  } finally {
    try { repo.fechar?.(); } catch { /* ignora */ }
  }
}

/**
 * Remove a entidade `pista` ligada ao documento na campanha ativa da Mesa.
 * Se a entidade foi criada pelo Ateliê, remove-a (e suas ligações) via `removerEntidade`.
 * Se foi criada por outro app (ex.: Mesa), apenas desvincula a ref `atelie/documento/<id>` via `salvarEntidade`.
 * `ambiente` (testes): `campanhaId`, `abrir` (padrão: `abrirRepositorioCampanha({ app: 'atelie' })`).
 */
export async function removerPista(handoutId, ambiente = {}) {
  if (!handoutId) return { removida: false, motivo: 'documento sem id' };
  const campanhaId = ambiente.campanhaId === undefined ? campanhaAtiva() : ambiente.campanhaId;
  if (!campanhaId) return { removida: false, motivo: 'sem campanha ativa na Mesa' };
  const abrir = ambiente.abrir ?? (() => abrirRepositorioCampanha({ app: 'atelie' }));
  const ref = refDoDocumento(handoutId);
  const repo = await abrir();
  try {
    const existente = await repo.entidadeDaRef(campanhaId, ref);
    if (!existente) return { removida: false, motivo: 'pista não encontrada na campanha ativa' };
    if (existente.criadaPor === 'atelie') {
      await repo.removerEntidade(existente.id);
      return { removida: true, entidadeId: existente.id };
    }
    const refsRestantes = (existente.refs || []).filter(r => !mesmaRef(r, ref));
    await repo.salvarEntidade({ ...existente, refs: refsRestantes });
    return {
      removida: false,
      refDesvinculada: true,
      entidadeId: existente.id,
      motivo: `entidade criada por ${existente.criadaPor}`,
    };
  } finally {
    try { repo.fechar?.(); } catch { /* ignora */ }
  }
}
