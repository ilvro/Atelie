import test from 'node:test';
import assert from 'node:assert/strict';
import { converterPendente, buscarPsdPendente } from '../src/editor/pending-template.js';

const tpl = { id: 'ac-jit-1', name: 'Bilhete', source: 'arquivos-confidenciais', file: 'psds/B/1.psd', status: 'pending' };

test('converterPendente: usa o PSD do IndexedDB e devolve o handout, avisando o progresso', async () => {
  const psd = { fake: 'psd' };
  const avisos = [];
  const chamadas = [];
  const api = { expansions: { openDB: async () => 'db', getFile: async (src, file) => { chamadas.push([src, file]); return psd; } } };
  const handout = await converterPendente(tpl, {
    api, notify: m => avisos.push(m),
    converter: async args => { chamadas.push(args); return { handout: { name: 'ok' } }; },
  });
  assert.deepEqual(handout, { name: 'ok' });
  assert.deepEqual(chamadas[0], ['arquivos-confidenciais', 'psds/B/1.psd']);
  assert.equal(chamadas[1].psdFile, psd);
  assert.equal(chamadas[1].db, 'db');
  assert.equal(avisos.length, 1);
});

test('converterPendente: sem PSD em lugar nenhum dá erro com o nome do modelo', async () => {
  await assert.rejects(converterPendente(tpl, { api: {}, converter: async () => ({}) }), /Bilhete/);
});

test('buscarPsdPendente: PSD já em mãos é usado direto', async () => {
  const psdFile = { n: 1 };
  const r = await buscarPsdPendente({ ...tpl, psdFile, fontFiles: ['f'] }, { api: {} });
  assert.equal(r.psdFile, psdFile);
  assert.deepEqual(r.fontFiles, ['f']);
});
