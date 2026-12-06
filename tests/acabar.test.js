import test from 'node:test';
import assert from 'node:assert/strict';
import { acabar } from '../src/domain/acabamento/aplicar.js';
import { createHandout, imageLayer, textLayer, addLayer, validateHandout } from '../src/domain/handouts.js';

const CATALOGO = ['oficio-creme', 'kraft'].flatMap(p => ['novo', 'usado', 'antigo'].map(i => ({ id: `casa-papel-${p}-${i}` })));

function base({ comPapel = true } = {}) {
  let h = createHandout({ name: 'Carta' });
  if (comPapel) h = addLayer(h, imageLayer({ name: 'Papel', width: h.page.width, height: h.page.height, image: { src: { library: 'casa-papel-oficio-creme-novo' } } }));
  return addLayer(h, textLayer({ name: 'Corpo', text: { content: 'oi', ink: { style: 'typewriter', wear: 0.1, seed: 1 } } }));
}
const marcadas = h => h.layers.filter(l => l.meta?.acabamento);

test('acabar troca papel e idade', () => {
  const r = acabar(base(), { papel: 'Kraft', idade: 'antigo', catalogo: CATALOGO });
  assert.equal(r.handout.layers.find(l => l.kind === 'image').image.src.library, 'casa-papel-kraft-antigo');
  validateHandout(r.handout);
});

test('acabar com papel inexistente lista os papéis', () => {
  assert.throws(() => acabar(base(), { papel: 'veludo', catalogo: CATALOGO }), /oficio-creme, kraft/);
});

test('acabar sem papel da casa ignora o papel e explica', () => {
  const r = acabar(base({ comPapel: false }), { papel: 'kraft', envelhecimento: 'usado' });
  assert.equal(r.ignorados.length, 1);
  assert.ok(marcadas(r.handout).length > 0);
});

test('aplicar duas vezes não duplica a pilha e o corte fica por último', () => {
  const a = acabar(base(), { envelhecimento: 'destruido', semente: 3 }).handout;
  const b = acabar(a, { envelhecimento: 'destruido', semente: 4 }).handout;
  assert.equal(b.layers.length, a.layers.length);
  assert.equal(b.layers.at(-1).effect.type, 'cut');
  validateHandout(b);
});

test('trocar a receita substitui a anterior e silhueta sozinha troca só o corte', () => {
  const a = acabar(base(), { envelhecimento: 'queimado' }).handout;
  const b = acabar(a, { envelhecimento: 'molhado' }).handout;
  assert.equal(b.layers.some(l => l.effect?.type === 'cut'), false);
  const c = acabar(b, { silhueta: 'picote' }).handout;
  assert.equal(c.layers.at(-1).effect.type, 'cut');
  assert.equal(marcadas(c).length, marcadas(b).length + 1);
  const d = acabar(c, { envelhecimento: 'nenhum', silhueta: 'nenhuma' }).handout;
  assert.equal(marcadas(d).length, 0);
});

test('receita com desgaste de texto o aplica e o aviso de opção inválida lista valores', () => {
  const h = acabar(base(), { envelhecimento: 'molhado' }).handout;
  assert.ok(h.layers.find(l => l.kind === 'text').text.ink.wear >= 0.7);
  const p = acabar(base(), { envelhecimento: 'pergaminho-secular' }).handout;
  assert.ok(p.layers.find(l => l.kind === 'text').text.ink.wear >= 0.25);
  assert.equal(p.layers.at(-1).effect?.type, 'cut');
  assert.throws(() => acabar(base(), { silhueta: 'x' }), /rasgado-topo/);
  assert.throws(() => acabar(base(), { idade: 'velho' }), /novo, usado, antigo/);
});
