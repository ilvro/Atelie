import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
import { aplicarCuradoria } from '../server/curadoria.js';
import { validarCuradoria } from '../scripts/library/curadoria.js';

test('aplicarCuradoria: sobrepõe nome, época, tom, descrição, etiquetas e rótulos, sem mutar o item', () => {
  const item = { id: 'a', name: '1', fields: ['Texto 1', 'Corpo'], tags: ['x'], era: undefined };
  const out = aplicarCuradoria(item, { name: ' Bilhete com fita ', era: '1950', tom: 'cotidiano', description: 'Bilhete.', tags: ['bilhete'], fieldLabels: { 'Texto 1': 'Destinatário' } });
  assert.equal(out.name, 'Bilhete com fita');
  assert.equal(out.era, '1950');
  assert.equal(out.description, 'Bilhete.');
  assert.deepEqual(out.tags, ['bilhete']);
  assert.deepEqual(out.fields, ['Destinatário', 'Corpo']);
  assert.equal(item.name, '1');
  assert.deepEqual(item.fields, ['Texto 1', 'Corpo']);
  assert.equal(aplicarCuradoria(item, undefined), item);
});

test('validarCuradoria: época e tom precisam estar nos vocabulários da casa; id desconhecido e nome numérico são erros', () => {
  const ids = new Set(['a', 'b']);
  assert.deepEqual(validarCuradoria({ a: { name: 'Bilhete', era: '1950', tom: 'horror', description: 'x' } }, ids), []);
  const erros = validarCuradoria({ a: { name: '12', era: '1700', tom: 'tédio' }, zz: { name: 'Fantasma' }, b: { description: '' } }, ids);
  assert.equal(erros.length, 5);
  assert.ok(erros.some(e => /era/.test(e)));
  assert.ok(erros.some(e => /tom/.test(e)));
  assert.ok(erros.some(e => /zz/.test(e)));
});

test('servidor: a curadoria da expansão chega à listagem da biblioteca', async (t) => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'atelie-cur-'));
  const collection = path.join(tmp, 'collection');
  const expansionsDir = path.join(tmp, 'expansions');
  const dataDir = path.join(tmp, 'data');
  const distDir = path.join(tmp, 'dist');
  const ac = path.join(expansionsDir, 'ac');
  for (const d of [collection, ac, dataDir, distDir]) await mkdir(d, { recursive: true });
  await writeFile(path.join(distDir, 'index.html'), '<html/>');
  await writeFile(path.join(collection, 'library.json'), JSON.stringify({ schema: 1, items: [] }));
  await writeFile(path.join(ac, 'expansion.json'), JSON.stringify({ id: 'ac', name: 'AC' }));
  await writeFile(path.join(ac, 'library.json'), JSON.stringify({ schema: 1, items: [{ id: 'ac-tpl-1', kind: 'template', name: '1', file: 'm.json', fields: ['Texto 1'] }] }));
  const app = await createApp({ dataDir, expansionsDir, collection, distDir });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise(r => server.close(r)); await rm(tmp, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}/api/atelie/library`;

  let item = (await (await fetch(base)).json()).items.find(i => i.id === 'ac-tpl-1');
  assert.equal(item.name, '1');
  await writeFile(path.join(ac, 'curadoria.json'), JSON.stringify({ 'ac-tpl-1': { name: 'Bilhete em papel de caderno', era: 'hoje', tom: 'cotidiano', description: 'Bilhete.', fieldLabels: { 'Texto 1': 'Recado' } } }));
  item = (await (await fetch(base)).json()).items.find(i => i.id === 'ac-tpl-1');
  assert.equal(item.name, 'Bilhete em papel de caderno');
  assert.equal(item.era, 'hoje');
  assert.deepEqual(item.fields, ['Recado']);
  assert.equal(item.source, 'ac');
});
