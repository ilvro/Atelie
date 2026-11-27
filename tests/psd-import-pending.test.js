import test from 'node:test';
import assert from 'node:assert/strict';
import { montarItemDoModelo, aplicarConversaoAoManifesto } from '../scripts/library/import-psd.js';

const handout = {
  name: 'Bilhete', category: 'Bilhetes e Notas', tags: ['bilhetes'], page: { width: 800, height: 600 },
  fields: [{ label: 'Destinatário', layerId: 'a' }, { label: 'Corpo', layerId: 'b' }],
  layers: [{}, {}, {}],
};

test('montarItemDoModelo: fields é a lista de rótulos, não a contagem', () => {
  const item = montarItemDoModelo({ tplId: 'ac-tpl-x-1-abc123', handout, bundleName: 'Bundle 1', relativePath: 'Bundle 1/1.psd', prevRelPath: 'previews/ac-tpl-x-1-abc123.webp' });
  assert.deepEqual(item.fields, ['Destinatário', 'Corpo']);
  assert.equal(item.layers, 3);
  assert.equal(item.status, undefined);
  assert.equal(item.file, 'templates/ac-tpl-x-1-abc123.json');
});

test('aplicarConversaoAoManifesto: troca o pendente pelo modelo e acrescenta as imagens, sem status', () => {
  const manifest = { schema: 1, generatedAt: 'x', items: [
    { id: 'ac-jit-1', kind: 'template', status: 'pending', fields: [] },
    { id: 'ac-jit-2', kind: 'template', status: 'pending', fields: [] },
  ] };
  const templateItem = { ...montarItemDoModelo({ tplId: 'ac-tpl-1', handout, bundleName: 'B', relativePath: 'B/1.psd', prevRelPath: 'p.webp' }), status: 'pending', revisar: true };
  const out = aplicarConversaoAoManifesto(manifest, 'ac-jit-1', { templateItem, rasterItems: [{ id: 'ac-tpl-1/01', kind: 'layer' }] });
  assert.deepEqual(out.items.map(i => i.id).sort(), ['ac-jit-2', 'ac-tpl-1', 'ac-tpl-1/01']);
  const novo = out.items.find(i => i.id === 'ac-tpl-1');
  assert.equal(novo.status, undefined);
  assert.equal(novo.revisar, true);
  assert.equal(Array.isArray(novo.fields), true);
  assert.equal(manifest.items.length, 2);
});
