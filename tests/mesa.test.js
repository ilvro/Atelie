import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBarramento, criarRef } from '../vendor/mesa-core/index.js';
import { gerarMiniatura, iniciarMesa, refDoDocumento, registrarPista, removerPista } from '../src/mesa.js';

/** Dois canais ligados: o que um posta, o outro recebe (como duas abas). */
function parDeCanais() {
  const a = { postMessage: m => queueMicrotask(() => b.onmessage?.({ data: m })), onmessage: null, close() {} };
  const b = { postMessage: m => queueMicrotask(() => a.onmessage?.({ data: m })), onmessage: null, close() {} };
  return [() => a, () => b];
}
const ambienteDe = (criarCanal) => ({ BroadcastChannel: class {}, criarCanal });
const DOC = '6f1c0d52-1c7e-4a58-9d4c-2f4b6c9a1e01';

test('refDoDocumento: mesa:atelie/documento/<id>', () => {
  assert.deepEqual(refDoDocumento(DOC), { app: 'atelie', tipo: 'documento', id: DOC });
});

test('sem BroadcastChannel o módulo não faz nada e não quebra', () => {
  const sem = iniciarMesa({ existe: async () => true, abrir: async () => {} }, { BroadcastChannel: undefined });
  assert.doesNotThrow(() => { sem.documentoSalvo({ id: DOC, revision: 1 }); sem.parar(); });
});

test('atelie.abrir: abre o documento pedido e responde ok', async () => {
  const [canalAtelie, canalPedinte] = parDeCanais();
  const abertos = [];
  iniciarMesa({ existe: async id => id === DOC, abrir: async id => { abertos.push(id); } }, ambienteDe(canalAtelie));
  const atlas = criarBarramento({ app: 'atlas', campanhaId: null, criarCanal: canalPedinte });
  const r = await atlas.pedir('atelie.abrir', { ref: refDoDocumento(DOC) });
  assert.equal(r.ok, true);
  assert.deepEqual(abertos, [DOC]);
});

test('atelie.abrir: documento que não existe aqui é recusado com motivo, sem abrir nada', async () => {
  const [canalAtelie, canalPedinte] = parDeCanais();
  const abertos = [];
  iniciarMesa({ existe: async () => false, abrir: async id => { abertos.push(id); } }, ambienteDe(canalAtelie));
  const atlas = criarBarramento({ app: 'atlas', campanhaId: null, criarCanal: canalPedinte });
  const r = await atlas.pedir('atelie.abrir', { ref: refDoDocumento(DOC) });
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'recusado');
  assert.match(r.detalhe, /não existe/);
  assert.deepEqual(abertos, []);
});

test('atelie.abrir: ref de outro aplicativo ou tipo é recusada; erro ao procurar vira "não existe"', async () => {
  const [canalAtelie, canalPedinte] = parDeCanais();
  const abertos = [];
  iniciarMesa({ existe: async () => { throw new Error('banco fora do ar'); }, abrir: async id => { abertos.push(id); } }, ambienteDe(canalAtelie));
  const atlas = criarBarramento({ app: 'atlas', campanhaId: null, criarCanal: canalPedinte });
  const outro = await atlas.pedir('atelie.abrir', { ref: criarRef('ficha', 'ficha', 'sheet-1') });
  assert.equal(outro.ok, false); assert.match(outro.detalhe, /só abre documentos seus/);
  const tipo = await atlas.pedir('atelie.abrir', { ref: criarRef('atelie', 'pasta', 'x') });
  assert.equal(tipo.ok, false);
  const erro = await atlas.pedir('atelie.abrir', { ref: refDoDocumento(DOC) });
  assert.equal(erro.ok, false); assert.match(erro.detalhe, /não existe/);
  assert.deepEqual(abertos, []);
});

test('documentoSalvo emite atelie.documento-salvo com a ref e a revisão', async () => {
  const [canalAtelie, canalOuvinte] = parDeCanais();
  const mesa = iniciarMesa({ existe: async () => true, abrir: async () => {} }, ambienteDe(canalAtelie));
  const ouvinte = criarBarramento({ app: 'mesa', campanhaId: null, criarCanal: canalOuvinte });
  const recebidos = [];
  ouvinte.ouvir('atelie.documento-salvo', e => recebidos.push(e));
  mesa.documentoSalvo({ id: DOC, revision: 7 });
  mesa.documentoSalvo({});            // sem id: ignorado
  await new Promise(r => setTimeout(r, 20));
  assert.equal(recebidos.length, 1);
  assert.deepEqual(recebidos[0].dados.documento, refDoDocumento(DOC));
  assert.equal(recebidos[0].dados.revisao, 7);
  assert.equal(recebidos[0].app, 'atelie');
});

test('o manifesto do Ateliê é válido no contrato', async () => {
  const { validarManifesto } = await import('../vendor/mesa-core/index.js');
  const { readFile } = await import('node:fs/promises');
  const v = validarManifesto(JSON.parse(await readFile(new URL('../public/mesa.json', import.meta.url), 'utf8')));
  assert.equal(v.ok, true, v.erro);
  assert.deepEqual(v.manifesto.atende, ['atelie.abrir']);
});

test('gerarMiniatura devolve o próprio blob de imagem quando <= 256 KB e null para entradas inválidas', async () => {
  const pequeno = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
  assert.equal(await gerarMiniatura(pequeno), pequeno);
  assert.equal(await gerarMiniatura(null), null);
  assert.equal(await gerarMiniatura(new Blob(['texto'], { type: 'text/plain' })), null);
});

test('registrarPista grava retrato ao criar e atualiza retrato quando entidade é do ateliê', async () => {
  const criadas = [];
  const salvas = [];
  let existente = null;
  const repoFalso = {
    async entidadeDaRef() { return existente; },
    async criarEntidade(dados) {
      criadas.push(dados);
      return { id: 'ent-1', criadaPor: 'atelie', ...dados };
    },
    async salvarEntidade(dados) {
      salvas.push(dados);
      return dados;
    },
    fechar() {},
  };

  const blob1 = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' });
  const r1 = await registrarPista(
    { id: DOC, name: 'Carta Rasgada', normalBlob: blob1 },
    { campanhaId: 'camp-1', abrir: async () => repoFalso, indexedDB: null },
  );
  assert.equal(r1.registrada, true);
  assert.equal(r1.entidadeId, 'ent-1');
  assert.equal(criadas.length, 1);
  assert.equal(criadas[0].retrato, blob1);

  const blob2 = new Blob([new Uint8Array([5, 6, 7, 8])], { type: 'image/webp' });
  existente = { id: 'ent-1', criadaPor: 'atelie', nome: 'Carta Rasgada', refs: [refDoDocumento(DOC)], retrato: blob1 };
  const r2 = await registrarPista(
    { id: DOC, name: 'Carta Rasgada', thumbnailBlob: blob2 },
    { campanhaId: 'camp-1', abrir: async () => repoFalso, indexedDB: null },
  );
  assert.equal(r2.registrada, true);
  assert.equal(salvas.length, 1);
  assert.equal(salvas[0].retrato, blob2);

  existente = { id: 'ent-2', criadaPor: 'mesa', nome: 'Pista da Mesa', refs: [refDoDocumento(DOC)] };
  await registrarPista(
    { id: DOC, name: 'Outro Nome' },
    { campanhaId: 'camp-1', abrir: async () => repoFalso, normalBlob: blob2, indexedDB: null },
  );
  assert.equal(salvas.length, 1);
});

test('removerPista: remove entidade criada pelo ateliê, desvincula ref quando é de outro app e trata ausências', async () => {
  assert.deepEqual(await removerPista(''), { removida: false, motivo: 'documento sem id' });

  let abriu = false;
  const semCamp = await removerPista(DOC, { campanhaId: null, abrir: async () => { abriu = true; } });
  assert.equal(semCamp.removida, false);
  assert.match(semCamp.motivo, /sem campanha ativa/);
  assert.equal(abriu, false);

  const removidas = [];
  const salvas = [];
  let existente = null;
  const repoFalso = {
    async entidadeDaRef() { return existente; },
    async removerEntidade(id) { removidas.push(id); },
    async salvarEntidade(e) { salvas.push(e); },
    fechar() {},
  };
  const amb = { campanhaId: 'camp-1', abrir: async () => repoFalso };

  // Não encontrada
  const naoAchou = await removerPista(DOC, amb);
  assert.equal(naoAchou.removida, false);
  assert.match(naoAchou.motivo, /não encontrada/);

  // Criada pelo ateliê → remove entidade inteira
  existente = { id: 'ent-atelie', criadaPor: 'atelie', nome: 'Carta', refs: [refDoDocumento(DOC)] };
  const r1 = await removerPista(DOC, amb);
  assert.deepEqual(r1, { removida: true, entidadeId: 'ent-atelie' });
  assert.deepEqual(removidas, ['ent-atelie']);
  assert.equal(salvas.length, 0);

  // Criada por outro app (mesa) → desvincula apenas a ref do ateliê, preservando as demais refs
  const refMesa = criarRef('mesa', 'nota', 'n-1');
  existente = { id: 'ent-mesa', criadaPor: 'mesa', nome: 'Dossiê', refs: [refMesa, refDoDocumento(DOC)] };
  const r2 = await removerPista(DOC, amb);
  assert.deepEqual(r2, { removida: false, refDesvinculada: true, entidadeId: 'ent-mesa', motivo: 'entidade criada por mesa' });
  assert.equal(removidas.length, 1);
  assert.equal(salvas.length, 1);
  assert.deepEqual(salvas[0].refs, [refMesa]);
});
