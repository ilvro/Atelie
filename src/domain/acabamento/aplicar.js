/**
 * Acabamento de um documento já montado: papel (imagem da casa), idade, receita de envelhecimento e silhueta.
 * `acabar` é pura e idempotente: a pilha que ela mesma cria leva `meta.acabamento: true` e é trocada, nunca somada.
 * O corte (silhueta) vai sempre por último, porque só apaga o que está abaixo dele.
 */
import { isPaperLayer, newLayerId } from '../handouts.js';
import { AGING_PRESETS, AGING_HINTS, aging } from './receitas.js';
import { SILHOUETTES, silhouette } from './silhuetas.js';
import { camadasDe } from './camadas.js';

export const IDADES = ['novo', 'usado', 'antigo'];
export const ENVELHECIMENTOS = Object.keys(AGING_PRESETS);
export { SILHOUETTES as SILHUETAS };

const PAPEL_DA_CASA = /^casa-papel-(.+)-(novo|usado|antigo)$/;
const slug = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idDaBiblioteca = l => (l?.kind === 'image' && typeof l.image?.src?.library === 'string' ? l.image.src.library : null);
const ehCorte = l => l.kind === 'effect' && l.effect?.type === 'cut';
const marcada = l => l.meta?.acabamento === true;

/** Papéis da casa no catálogo: `[{ id, papel, idade }]`. */
export function papeisDaCasa(catalogo = []) {
  return catalogo.map(i => ({ id: i?.id, m: PAPEL_DA_CASA.exec(i?.id ?? '') })).filter(x => x.m).map(({ id, m }) => ({ id, papel: m[1], idade: m[2] }));
}

const lista = (rotulo, itens) => `${rotulo}: ${itens.join(', ')}.`;

/**
 * `acabar(handout, { papel, idade, envelhecimento, intensidade, silhueta, semente, catalogo })`
 * → `{ handout, mudancas, ignorados }`. Cada opção é opcional e só o que vier muda.
 * `envelhecimento: 'nenhum'` e `silhueta: 'nenhuma'` tiram o que foi aplicado. `catalogo` valida o papel pedido.
 * Erros (opção desconhecida) listam os valores aceitos.
 */
export function acabar(handout, { papel, idade, envelhecimento, intensidade = 1, silhueta, semente = 1, catalogo = null } = {}) {
  const doc = structuredClone(handout);
  const mudancas = [];
  const ignorados = [];

  if (envelhecimento !== undefined && envelhecimento !== 'nenhum' && !AGING_PRESETS[envelhecimento]) throw new Error(`Envelhecimento "${envelhecimento}" não existe. ${lista('Use', [...ENVELHECIMENTOS, 'nenhum'])}`);
  if (silhueta !== undefined && silhueta !== 'nenhuma' && !SILHOUETTES.includes(silhueta)) throw new Error(`Silhueta "${silhueta}" não existe. ${lista('Use', [...SILHOUETTES, 'nenhuma'])}`);
  if (idade !== undefined && !IDADES.includes(idade)) throw new Error(`Idade "${idade}" não existe. ${lista('Use', IDADES)}`);
  if (!Number.isFinite(intensidade) || intensidade < 0 || intensidade > 1.5) throw new Error('"intensidade" deve estar entre 0 e 1,5.');

  // Papel.
  if (papel !== undefined || idade !== undefined) {
    const camada = doc.layers.find(l => PAPEL_DA_CASA.test(idDaBiblioteca(l) ?? '') && isPaperLayer(l));
    if (!camada) {
      ignorados.push('papel/idade: este documento não tem papel da casa (casa-papel-…); só o envelhecimento e a silhueta valem aqui.');
    } else {
      const [, atual, idadeAtual] = PAPEL_DA_CASA.exec(idDaBiblioteca(camada));
      const alvo = `casa-papel-${papel !== undefined ? slug(papel) : atual}-${idade ?? idadeAtual}`;
      if (catalogo) {
        const papeis = papeisDaCasa(catalogo);
        if (!papeis.some(p => p.id === alvo)) {
          const nomes = [...new Set(papeis.map(p => p.papel))];
          throw new Error(`Não há o papel "${papel ?? atual}" na idade "${idade ?? idadeAtual}". ${lista('Papéis', nomes)} ${lista('Idades', IDADES)}`);
        }
      }
      if (alvo !== idDaBiblioteca(camada)) {
        camada.image = { ...camada.image, src: { ...camada.image.src, library: alvo } };
        mudancas.push(`papel: ${alvo}`);
      }
    }
  }

  // Envelhecimento e silhueta: a pilha anterior sai e a nova entra.
  if (envelhecimento !== undefined || silhueta !== undefined) {
    const anteriores = doc.layers.filter(marcada);
    let pilha = anteriores.filter(l => !ehCorte(l));
    let cortes = anteriores.filter(ehCorte);
    const novas = specs => camadasDe({ slug: 'acabamento', layers: specs }, doc.page).map(l => ({ ...l, id: newLayerId(), meta: { acabamento: true } }));
    if (envelhecimento !== undefined) {
      const feitas = envelhecimento === 'nenhum' ? [] : novas(aging(envelhecimento, { seed: semente, intensity: intensidade, page: doc.page }));
      pilha = feitas.filter(l => !ehCorte(l));
      cortes = feitas.filter(ehCorte);
      mudancas.push(envelhecimento === 'nenhum' ? 'envelhecimento removido' : `envelhecimento: ${envelhecimento} (intensidade ${intensidade})`);
      const desgaste = AGING_HINTS[envelhecimento]?.textWear;
      if (desgaste) {
        for (const l of doc.layers) {
          if (l.kind === 'text' && l.light !== 'uv' && l.text?.ink && l.text.ink.style !== 'clean') l.text.ink = { ...l.text.ink, wear: Math.min(1, Math.max(l.text.ink.wear ?? 0, desgaste * intensidade)) };
        }
        mudancas.push('texto com mais desgaste de tinta');
      }
    }
    if (silhueta !== undefined) {
      cortes = silhueta === 'nenhuma' ? [] : novas([silhouette(silhueta, { seed: semente, page: doc.page })]);
      mudancas.push(silhueta === 'nenhuma' ? 'silhueta removida' : `silhueta: ${silhueta}`);
    }
    doc.layers = [...doc.layers.filter(l => !marcada(l)), ...pilha, ...cortes];
  }
  return { handout: doc, mudancas, ignorados };
}
