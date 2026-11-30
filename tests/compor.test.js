import test from 'node:test';
import assert from 'node:assert/strict';
import { compor, FORMATOS } from '../src/domain/acabamento/compor.js';
import { validateHandout } from '../src/domain/handouts.js';

const CATALOGO = [
  { id: 'casa-papel-oficio-creme-usado', kind: 'element', name: 'Papel' },
  { id: 'casa-papel-kraft-antigo', kind: 'element', name: 'Kraft' },
  { id: 'casa-emblema-universo-banco', kind: 'element', name: 'Emblema do Banco', category: 'Emblemas', width: 400, height: 400 },
  { id: 'casa-foto-retrato-x', kind: 'element', name: 'Retrato', category: 'Fotografias', width: 700, height: 900 },
];

const carta = {
  nome: 'Carta do banco', formato: 'A4', papel: 'oficio-creme', idade: 'usado',
  blocos: [
    { tipo: 'timbre', texto: 'Banco Comercial do Prata', subtitulo: 'Rua da Praça, 12', emblema: 'casa-emblema-universo-banco' },
    { tipo: 'titulo', texto: 'Aviso de débitos' },
    { tipo: 'paragrafos', textos: ['Ao Sr. X,', 'Vimos informar os débitos em aberto em seu nome.'] },
    { tipo: 'tabela', colunas: [{ titulo: 'Data', largura: 1 }, { titulo: 'Histórico', largura: 3 }, { titulo: 'Valor', largura: 1, alinhar: 'direita' }], linhas: [['02/03/1957', 'Empréstimo', '12.000'], ['14/04/1957', 'Juros', '1.440']] },
    { tipo: 'assinatura', nome: 'J. Mendes', cargo: 'Gerente' },
  ],
};

const caixa = l => ({ y0: l.y, y1: l.y + l.height });

test('compor: carta do banco sai válida, com papel, campos e blocos nomeados', () => {
  const { handout, resumo } = compor(carta, { catalogo: CATALOGO });
  validateHandout(handout);
  assert.equal(handout.layers[0].image.src.library, 'casa-papel-oficio-creme-usado');
  assert.equal(handout.page.width, FORMATOS.A4.largura);
  const campos = handout.fields.map(f => f.label);
  for (const c of ['Timbre', 'Título', 'Texto', 'Data', 'Histórico', 'Valor', 'Assinatura']) assert.ok(campos.includes(c), c);
  assert.deepEqual(resumo.campos, campos);
  assert.ok(handout.layers.some(l => l.kind === 'image' && l.image.src.library === 'casa-emblema-universo-banco'));
});

test('compor: os blocos não se sobrepõem (cada texto começa abaixo do anterior no fluxo)', () => {
  const { handout } = compor(carta, { catalogo: CATALOGO });
  const nomes = ['Timbre', 'Título', 'Texto', 'Assinatura'];
  const caixas = nomes.map(n => caixa(handout.layers.find(l => l.name === n)));
  for (let i = 1; i < caixas.length; i++) assert.ok(caixas[i].y0 >= caixas[i - 1].y1, `${nomes[i]} sobrepõe ${nomes[i - 1]}`);
  for (const l of handout.layers.slice(1)) assert.ok(l.y + l.height <= handout.page.height, `${l.name} passa do fim`);
});

test('compor: a folha cresce até o limite e depois a letra diminui', () => {
  const longo = { nome: 'Longo', blocos: Array.from({ length: 3 }, () => ({ tipo: 'paragrafos', textos: Array.from({ length: 4 }, () => 'palavra '.repeat(60)) })) };
  const { handout, resumo } = compor(longo);
  validateHandout(handout);
  assert.ok(handout.page.height > FORMATOS.A4.altura, 'cresceu');
  assert.equal(resumo.folhaCresceu, true);
  const enorme = { nome: 'Enorme', formato: 'bilhete', blocos: Array.from({ length: 4 }, () => ({ tipo: 'paragrafos', texto: 'palavra '.repeat(100) })) };
  const r = compor(enorme);
  validateHandout(r.handout);
  assert.ok(r.resumo.letra, 'reduziu a letra');
  assert.ok(r.handout.page.height <= Math.round(FORMATOS.bilhete.altura * 1.6));
  assert.ok(r.handout.layers.slice(1).every(l => l.y + l.height <= r.handout.page.height));
});

test('compor: conteúdo que não cabe nem reduzido dá erro claro', () => {
  const absurdo = { nome: 'X', formato: 'cartao', blocos: Array.from({ length: 30 }, () => ({ tipo: 'paragrafos', texto: 'palavra '.repeat(600) })) };
  assert.throws(() => compor(absurdo), /não cabe/);
});

test('compor: erros listam as opções válidas', () => {
  assert.throws(() => compor({ nome: 'x', blocos: [{ tipo: 'poema' }] }), /Tipo de bloco.*timbre/);
  assert.throws(() => compor({ nome: 'x', formato: 'A0', blocos: [{ tipo: 'separador' }] }), /Formato "A0".*A4/);
  assert.throws(() => compor({ nome: 'x', blocos: [{ tipo: 'paragrafos', texto: 'a', fonte: 'comic' }] }), /Fonte "comic".*maquina/);
  assert.throws(() => compor({ nome: 'x', papel: 'ouro', blocos: [{ tipo: 'separador' }] }, { catalogo: CATALOGO }), /papel "ouro".*oficio-creme/);
  assert.throws(() => compor({ nome: 'x', blocos: [{ tipo: 'foto' }] }), /imagem é obrigatória/);
  assert.throws(() => compor({ nome: 'x', blocos: [] }), /ao menos um bloco/);
  assert.throws(() => compor({ nome: 'x', blocos: [{ tipo: 'foto', imagem: 'inexistente' }] }, { catalogo: CATALOGO }), /blocos\[0\] \(foto\)/);
});

test('compor: formulário, foto, separador e rodapé com código', () => {
  const { handout } = compor({
    nome: 'Ficha', formato: 'carta', fonte: 'maquina-antiga',
    blocos: [
      { tipo: 'formulario', colunas: 2, pares: [{ rotulo: 'Nome', valor: 'Maria' }, { rotulo: 'Idade', valor: '34' }, { rotulo: 'Endereço', valor: 'Rua A, 10' }] },
      { tipo: 'separador', estilo: 'dupla' },
      { tipo: 'foto', imagem: 'casa-foto-retrato-x', legenda: 'A suspeita', alinhamento: 'direita' },
      { tipo: 'rodape-codigo', texto: 'Processo 4411', codigo: '*4411*' },
    ],
  }, { catalogo: CATALOGO });
  validateHandout(handout);
  assert.deepEqual(handout.fields.map(f => f.label).sort(), ['A suspeita', 'Endereço', 'Idade', 'Nome']);
  const foto = handout.layers.find(l => l.name === 'Foto');
  assert.equal(foto.image.src.library, 'casa-foto-retrato-x');
  const codigo = handout.layers.find(l => l.name === 'Código de barras');
  assert.ok(codigo.y > handout.page.height * 0.8, 'rodapé ancorado no fim');
  assert.equal(codigo.text.font.family, 'Libre Barcode 39 Text');
});

test('compor: rótulos repetidos ganham número', () => {
  const { handout } = compor({ nome: 'x', blocos: [{ tipo: 'paragrafos', texto: 'um' }, { tipo: 'paragrafos', texto: 'dois' }] });
  assert.deepEqual(handout.fields.map(f => f.label), ['Texto', 'Texto 2']);
});
