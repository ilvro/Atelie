/**
 * Marcas por trecho literal, para a ponte: `{ trecho: 'Hanover Street', tipo: 'marca-texto', cor: 'verde' }`
 * acha o trecho no documento e grava a marca (`text.marks`) na camada de texto onde ele está.
 */
import { findExcerpt, makeMark, MARK_KINDS } from '../text-marks.js';
import { mulberry32 } from '../noise.js';

export const TIPOS_DE_MARCA = Object.freeze({
  'marca-texto': 'highlight', tarja: 'redact', risco: 'strike', sublinhado: 'underline', circulo: 'circle', caixa: 'box',
});

/** Cores por nome: as do marca-texto são claras; as de caneta, escuras. */
export const CORES_DE_MARCA = Object.freeze({
  amarelo: '#f2d23c', verde: '#9ad46a', rosa: '#f39ac4', laranja: '#f5a742', 'azul-claro': '#8cc8f0', lilas: '#c9a8ef',
  vermelho: '#b3262e', azul: '#1f3a8a', preto: '#141414', roxo: '#4b2a6b', 'verde-escuro': '#2b580c', grafite: '#4a4a4f',
});

const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const lista = itens => itens.map(i => `"${i}"`).join(', ');

function tipoDe(tipo) {
  const t = norm(tipo);
  const kind = TIPOS_DE_MARCA[t] ?? (MARK_KINDS.includes(t) ? t : null);
  if (!kind) throw new Error(`Tipo de marca "${tipo}" não existe. Use ${lista(Object.keys(TIPOS_DE_MARCA))}.`);
  return kind;
}

function corDe(cor) {
  if (cor === undefined || cor === null || cor === '') return undefined;
  if (/^#[0-9a-f]{6}$/i.test(cor)) return cor.toLowerCase();
  const c = CORES_DE_MARCA[norm(cor).replace(/\s+/g, '-')];
  if (!c) throw new Error(`Cor "${cor}" não existe. Use ${lista(Object.keys(CORES_DE_MARCA))} ou #rrggbb.`);
  return c;
}

/** Camadas de texto onde procurar: a do campo pedido, ou todas (as da luz normal primeiro). */
function camadasDeBusca(handout, campo) {
  const textos = (handout.layers || []).filter(l => l.kind === 'text' && l.text);
  if (campo === undefined) return [...textos.filter(l => l.light !== 'uv'), ...textos.filter(l => l.light === 'uv')];
  const campos = (handout.fields || []).map(f => ({ f, l: textos.find(l => l.id === f.layerId) })).filter(x => x.l);
  const achado = campos.find(x => x.f.label === campo || x.l.id === campo) ?? campos.find(x => norm(x.f.label) === norm(campo));
  if (!achado) throw new Error(`O documento não tem o campo de texto "${campo}". Campos: ${campos.length ? lista(campos.map(x => x.f.label)) : '(nenhum)'}.`);
  return [achado.l];
}

/** Onde está a enésima ocorrência do trecho, contando pelas camadas em ordem: `{ layer, start, end }` ou null. */
export function localizarTrecho(handout, trecho, { campo, ocorrencia = 1 } = {}) {
  let falta = Math.max(1, Math.floor(ocorrencia) || 1);
  for (const layer of camadasDeBusca(handout, campo)) {
    for (let n = 1; ; n++) {
      const r = findExcerpt(layer.text.content, trecho, n);
      if (!r) break;
      if (--falta === 0) return { layer, ...r };
    }
  }
  return null;
}

/**
 * `marcarTrechos(handout, pedidos, { semente, limpar })` → `{ handout, marcadas, removidas }`.
 * Pedido: `{ trecho, tipo, cor?, ocorrencia?, campo?, uvRevela?, remover? }`. `remover: true` tira as marcas
 * que tocam o trecho; `limpar: true` tira todas antes de marcar. Erro em qualquer pedido cancela todos.
 */
export function marcarTrechos(handout, pedidos, { semente = 1, limpar = false } = {}) {
  if (!Array.isArray(pedidos)) throw new Error('"marcas" deve ser uma lista.');
  const rand = mulberry32(semente);
  const doc = structuredClone(handout);
  let removidas = 0;
  if (limpar) {
    for (const l of doc.layers) if (l.kind === 'text' && l.text?.marks?.length) { removidas += l.text.marks.length; delete l.text.marks; }
  }
  const marcadas = [];
  pedidos.forEach((p, i) => {
    try {
      if (!p || typeof p !== 'object') throw new Error('deve ser um objeto.');
      if (typeof p.trecho !== 'string' || !p.trecho.trim()) throw new Error('"trecho" é obrigatório (o texto exato a marcar).');
      const achado = localizarTrecho(doc, p.trecho, { campo: p.campo, ocorrencia: p.ocorrencia });
      if (!achado) throw new Error(`não achei "${p.trecho}"${p.ocorrencia > 1 ? ` (ocorrência ${p.ocorrencia})` : ''}${p.campo ? ` no campo "${p.campo}"` : ''}. Confira com atelie_documento_ler.`);
      const camada = achado.layer;
      if (p.remover) {
        const antes = camada.text.marks?.length ?? 0;
        camada.text.marks = (camada.text.marks ?? []).filter(m => m.end <= achado.start || m.start >= achado.end);
        removidas += antes - camada.text.marks.length;
        if (!camada.text.marks.length) delete camada.text.marks;
        return;
      }
      const kind = tipoDe(p.tipo ?? 'marca-texto');
      const mark = makeMark({ start: achado.start, end: achado.end, kind, color: corDe(p.cor), seed: 1 + Math.floor(rand() * 99998), uvReveals: p.uvRevela === true });
      camada.text.marks = [...(camada.text.marks ?? []), mark];
      marcadas.push(`${p.tipo ?? 'marca-texto'} em "${camada.text.content.slice(achado.start, achado.end)}" (${camada.name})`);
    } catch (erro) {
      throw new Error(`Marca ${i + 1}: ${erro.message}`);
    }
  });
  return { handout: doc, marcadas, removidas };
}
