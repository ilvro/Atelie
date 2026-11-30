import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { variarDocumento, irmasDeTextura, ehPecaSolta } from '../src/domain/acabamento/index.js';
import { validateHandout } from '../src/domain/handouts.js';

const modelo = JSON.parse(readFileSync(new URL('../public/colecao/modelos/carta-envelhecida.json', import.meta.url)));
const catalogo = JSON.parse(readFileSync(new URL('../public/colecao/library.json', import.meta.url))).items;

const textos = h => h.layers.filter(l => l.kind === 'text').map(l => l.text.content);
const lib = l => l.image?.src?.library ?? '';

test('a mesma semente dá o mesmo documento', () => {
  assert.deepEqual(variarDocumento(modelo, { semente: 7, catalogo }), variarDocumento(modelo, { semente: 7, catalogo }));
});

test('sementes diferentes mudam efeitos, tinta e peças soltas; texto, campos e papel ficam', () => {
  const a = variarDocumento(modelo, { semente: 1, catalogo });
  const b = variarDocumento(modelo, { semente: 2, catalogo });
  validateHandout({ ...a, id: modelo.id });
  validateHandout({ ...b, id: modelo.id });

  assert.deepEqual(textos(a), textos(modelo));
  assert.deepEqual(a.fields, modelo.fields);
  assert.equal(a.layers.length, modelo.layers.length);
  assert.deepEqual(a.page, modelo.page);

  const papel = i => a.layers[i];
  const iPapel = modelo.layers.findIndex(l => lib(l).startsWith('casa-papel-'));
  assert.deepEqual(papel(iPapel), modelo.layers[iPapel]);

  const sementes = h => h.layers.filter(l => l.kind === 'effect').map(l => l.effect.seed);
  assert.notDeepEqual(sementes(a), sementes(b));
  assert.notDeepEqual(sementes(a), sementes(modelo));

  const iCarimbo = modelo.layers.findIndex(l => lib(l).includes('carimbo'));
  const pose = (h, i) => [h.layers[i].x, h.layers[i].y, h.layers[i].rotation];
  assert.notDeepEqual(pose(a, iCarimbo), pose(b, iCarimbo));
  const delta = Math.abs(((a.layers[iCarimbo].rotation - modelo.layers[iCarimbo].rotation + 540) % 360) - 180);
  assert.ok(delta <= 1.5 + 1e-9, `giro de ${delta}° passa de 1,5°`);
});

test('camadas presas a campos não saem do lugar', () => {
  const v = variarDocumento(modelo, { semente: 3, catalogo, forca: 5 });
  for (const f of modelo.fields) {
    const antes = modelo.layers.find(l => l.id === f.layerId);
    const depois = v.layers.find(l => l.id === f.layerId);
    assert.deepEqual([depois.x, depois.y, depois.width, depois.height, depois.rotation], [antes.x, antes.y, antes.width, antes.height, antes.rotation]);
  }
});

test('cinco variações trocam a mancha de café por irmãs do catálogo', () => {
  const iMancha = modelo.layers.findIndex(l => lib(l).startsWith('casa-manchas-cafe-'));
  const vistas = new Set(Array.from({ length: 5 }, (_, s) => lib(variarDocumento(modelo, { semente: s + 1, catalogo }).layers[iMancha])));
  assert.ok(vistas.size >= 2, `só saiu ${[...vistas]}`);
  for (const id of vistas) assert.ok(catalogo.some(i => i.id === id), `${id} não existe`);
});

test('sem catálogo não troca texturas; sobreposição de página inteira espelha em vez de mover', () => {
  const v = variarDocumento(modelo, { semente: 11 });
  modelo.layers.forEach((l, i) => assert.equal(lib(v.layers[i]), lib(l)));
  const page = modelo.page;
  modelo.layers.forEach((l, i) => {
    if (l.kind === 'image' && lib(l).startsWith('casa-sujeira') && l.width >= page.width * 0.85 && l.height >= page.height * 0.85) {
      assert.deepEqual([v.layers[i].x, v.layers[i].y, v.layers[i].rotation], [l.x, l.y, l.rotation]);
    }
  });
});

test('irmasDeTextura só junta texturas da mesma proporção', () => {
  const irmas = irmasDeTextura(catalogo);
  assert.ok(irmas.get('casa-manchas-cafe-1').includes('casa-manchas-cafe-3'));
  assert.equal(irmas.get('casa-prendedor-clipe-prata-1'), undefined);
  assert.ok(ehPecaSolta({ kind: 'image', name: 'Qualquer', image: { src: { library: 'casa-fita-crepe-curta' } } }));
  assert.ok(!ehPecaSolta({ kind: 'image', name: 'Papel', image: { src: { library: 'casa-papel-oficio-creme-antigo' } } }));
});
