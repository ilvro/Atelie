import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTextoRico, CORES_MARCA_TEXTO, CORES_TRACO } from '../src/domain/acabamento/texto-rico.js';
import { marksError } from '../src/domain/text-marks.js';
import { createHandout, addLayer, textLayer, validateHandout } from '../src/domain/handouts.js';

function validarNoHandout(textoLimpo, marks) {
  assert.equal(marksError(marks, textoLimpo.length), null);
  let h = createHandout({ name: 'Teste texto rico' });
  h = addLayer(h, textLayer({ text: { content: textoLimpo, marks } }));
  validateHandout(h);
}

test('parseTextoRico: reconhece todas as marcações inline com intervalos exatos', () => {
  const entrada = 'Veja ==cofre== na ((Rua 12)), __assine__, ~~risque~~, [[[caixa]]] e ██segredo██ ou ##oculto##.';
  const { textoLimpo, marks } = parseTextoRico(entrada, { semente: 42 });

  assert.equal(textoLimpo, 'Veja cofre na Rua 12, assine, risque, caixa e segredo ou oculto.');
  assert.equal(marks.length, 7);

  const resumo = marks.map(m => [m.kind, textoLimpo.slice(m.start, m.end), m.color]);
  assert.deepEqual(resumo, [
    ['highlight', 'cofre', '#f5e050'],
    ['circle', 'Rua 12', '#b1222b'],
    ['underline', 'assine', '#b3262e'],
    ['strike', 'risque', '#1d1d1f'],
    ['box', 'caixa', '#1f3a8a'],
    ['redact', 'segredo', '#141414'],
    ['redact', 'oculto', '#141414'],
  ]);
  validarNoHandout(textoLimpo, marks);
});

test('parseTextoRico: aceita cores opcionais por nome, hex e [uv] na tarja', () => {
  const entrada = '==[verde]A== ==[rosa]B== ==[azul]C== ==[vermelho]D== (([azul]E)) [[[[#224466]F]]] ##[uv]G##';
  const { textoLimpo, marks } = parseTextoRico(entrada, { semente: 7 });

  assert.equal(textoLimpo, 'A B C D E F G');
  assert.equal(marks.length, 7);
  assert.equal(marks[0].color, CORES_MARCA_TEXTO.verde);
  assert.equal(marks[1].color, CORES_MARCA_TEXTO.rosa);
  assert.equal(marks[2].color, CORES_MARCA_TEXTO.azul);
  assert.equal(marks[3].color, CORES_MARCA_TEXTO.vermelho);
  assert.equal(marks[4].color, CORES_TRACO.azul);
  assert.equal(marks[5].color, '#224466');
  assert.equal(marks[6].kind, 'redact');
  assert.equal(marks[6].uvReveals, true);
  validarNoHandout(textoLimpo, marks);
});

test('parseTextoRico: suporta marcas aninhadas simples com posições exatas no textoLimpo', () => {
  const { textoLimpo, marks } = parseTextoRico('Encontre ==a chave no ((cofre 4)) hoje==.', { semente: 9 });
  assert.equal(textoLimpo, 'Encontre a chave no cofre 4 hoje.');
  assert.equal(marks.length, 2);
  assert.equal(marks[0].kind, 'highlight');
  assert.equal(textoLimpo.slice(marks[0].start, marks[0].end), 'a chave no cofre 4 hoje');
  assert.equal(marks[1].kind, 'circle');
  assert.equal(textoLimpo.slice(marks[1].start, marks[1].end), 'cofre 4');
  validarNoHandout(textoLimpo, marks);
});

test('parseTextoRico: marcadores isolados sem par e linhas de formulário não quebram nem somem', () => {
  const entrada = '2 == 2, ((aberto, [[[sem fim, __sozinho, ~~meio, ## titulo, Assinatura: ________';
  const { textoLimpo, marks } = parseTextoRico(entrada, { semente: 3 });
  assert.equal(textoLimpo, entrada);
  assert.deepEqual(marks, []);
});

test('parseTextoRico: é determinístico pela semente e preserva [desconhecido] literal', () => {
  const a = parseTextoRico('==[inexistente]texto== e ((ok))', { semente: 123 });
  const b = parseTextoRico('==[inexistente]texto== e ((ok))', { semente: 123 });
  assert.deepEqual(a, b);
  assert.equal(a.textoLimpo, '[inexistente]texto e ok');
  assert.equal(a.marks.length, 2);
  validarNoHandout(a.textoLimpo, a.marks);
});
