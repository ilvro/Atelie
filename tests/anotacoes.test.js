import test from 'node:test';
import assert from 'node:assert/strict';
import { anotar, anotacoesDoDocumento, nomeDaMao, tracoDeSeta, MAOS, ONDES_DE_ANOTACAO } from '../src/domain/acabamento/anotacoes.js';
import { caixaDoTrecho } from '../src/domain/acabamento/texto-na-pagina.js';
import { acabar } from '../src/domain/acabamento/aplicar.js';
import { denormalizeStroke } from '../src/domain/brush.js';
import { createHandout, imageLayer, textLayer, addLayer, setField, validateHandout } from '../src/domain/handouts.js';

const RELATO = 'Às 23h40 o vigia ouviu dois disparos vindos do armazém. O suspeito afirma que estava em casa desde as 22h e que não conhece a vítima.';

/** Um relatório policial: papel, título, campo "Hora" e o corpo do relato no meio da página. */
function relatorio() {
  let h = createHandout({ name: 'Relatório' });
  h = addLayer(h, imageLayer({ name: 'Papel', width: h.page.width, height: h.page.height, image: { src: { library: 'casa-papel-oficio-creme-novo' } } }));
  const titulo = textLayer({ name: 'Título', x: 180, y: 160, width: 880, height: 80, text: { content: 'RELATÓRIO DE OCORRÊNCIA', size: 48, font: { family: 'Courier Prime', library: null, weight: 700, italic: false } } });
  const hora = textLayer({ name: 'Hora', x: 180, y: 300, width: 400, height: 60, text: { content: '23h40', size: 36 } });
  const corpo = textLayer({ name: 'Corpo', x: 180, y: 420, width: 860, height: 900, text: { content: RELATO, size: 34, font: { family: 'Courier Prime', library: null, weight: 400, italic: false } } });
  h = addLayer(addLayer(addLayer(h, titulo), hora), corpo);
  return setField(setField(h, hora.id, 'Hora'), corpo.id, 'Relato');
}

/** A caixa girada da camada, para conferir que nada sai da página. */
function caixaGirada(l) {
  const r = ((l.rotation || 0) * Math.PI) / 180;
  const w = Math.abs(l.width * Math.cos(r)) + Math.abs(l.height * Math.sin(r));
  const h = Math.abs(l.width * Math.sin(r)) + Math.abs(l.height * Math.cos(r));
  return { x: l.x + l.width / 2 - w / 2, y: l.y + l.height / 2 - h / 2, width: w, height: h };
}
const dentro = (c, page) => c.x >= -0.5 && c.y >= -0.5 && c.x + c.width <= page.width + 0.5 && c.y + c.height <= page.height + 0.5;
const anotacoesDe = h => h.layers.filter(l => l.meta?.anotacao && l.kind === 'text');
const setasDe = h => h.layers.filter(l => l.meta?.anotacao && l.kind === 'shape');

test('relatório policial: "não bate com o depoimento!" em vermelho na margem, com seta até a hora do crime', () => {
  const doc = relatorio();
  const { handout, anotadas } = anotar(doc, [{ texto: 'não bate com o depoimento!', onde: 'margem-dir', mao: 'caneta-vermelha', seta: '23h40' }], { semente: 7 });
  validateHandout(handout);
  const [nota] = anotacoesDe(handout);
  const [seta] = setasDe(handout);
  assert.ok(nota && seta, 'uma anotação e uma seta');
  assert.equal(nota.text.color, MAOS['caneta-vermelha'].cor);
  assert.equal(nota.text.ink.style, 'handwriting');
  assert.equal(nota.text.box, 'point');
  assert.ok(nota.x > 180 + 860 * 0.75, 'fica à direita do texto, na margem');
  assert.ok(Math.abs(nota.rotation > 180 ? nota.rotation - 360 : nota.rotation) <= 8);
  assert.ok(dentro(caixaGirada(nota), handout.page));
  assert.match(anotadas[0], /seta até "23h40"/);
  // Sem campo, a seta vai à primeira ocorrência do trecho (o campo Hora); a ponta chega perto dela, o começo, perto da nota.
  const alvo = caixaDoTrecho(doc, '23h40');
  const pts = denormalizeStroke(seta).filter(Boolean);
  const perto = ([x, y], c, folga) => x >= c.x - folga && x <= c.x + c.width + folga && y >= c.y - folga && y <= c.y + c.height + folga;
  assert.ok(perto(pts[0], nota, 30), 'a seta sai da anotação');
  const ponta = pts[pts.length - 2];
  assert.ok(perto(ponta, alvo, 30), 'a ponta chega ao trecho');
  // Anotação e seta ficam por cima do texto do documento.
  const i = handout.layers.indexOf(nota);
  assert.ok(handout.layers.slice(0, i).some(l => l.name === 'Corpo'));
});

test('todos os lugares caem dentro da página, e margem, topo e rodapé ficam fora do texto', () => {
  const doc = relatorio();
  for (const onde of [...ONDES_DE_ANOTACAO, 'perto:disparos', 'sobre:Hora']) {
    for (const semente of [1, 2, 3]) {
      const { handout } = anotar(doc, [{ texto: 'ELE MENTE', onde, mao: 'marcador' }], { semente });
      validateHandout(handout);
      const [nota] = anotacoesDe(handout);
      assert.ok(dentro(caixaGirada(nota), handout.page), `${onde} (${semente})`);
    }
  }
  const de = onde => anotacoesDe(anotar(doc, [{ texto: '?!', onde }], { semente: 4 }).handout)[0];
  assert.ok(de('margem-esq').x + de('margem-esq').width < 200);
  assert.ok(de('topo').y + de('topo').height < 200);
  assert.ok(de('rodape').y > 1300);
  const perto = de('perto:disparos');
  const trecho = caixaDoTrecho(doc, 'disparos');
  assert.ok(Math.hypot(perto.x - trecho.x, perto.y - trecho.y) < 500, 'perto: fica junto do trecho');
});

test('mesma pessoa, mesma letra (também numa segunda chamada); outra pessoa, outra letra', () => {
  const doc = relatorio();
  const a = anotar(doc, [
    { texto: 'mentira', mao: 'caneta-azul', pessoa: 'Detetive' },
    { texto: 'conferir', onde: 'rodape', mao: 'caneta-vermelha', pessoa: 'Detetive' },
    { texto: 'quem é?', onde: 'topo', mao: 'caneta-azul', pessoa: 'Escrivão' },
  ], { semente: 11 }).handout;
  const [d1, d2, e1] = anotacoesDe(a);
  assert.equal(d1.text.font.family, d2.text.font.family);
  assert.notEqual(d1.text.font.family, e1.text.font.family);
  const b = anotar(a, [{ texto: 'de novo', onde: 'margem-esq', pessoa: 'Detetive' }], { semente: 99 }).handout;
  assert.equal(anotacoesDe(b)[3].text.font.family, d1.text.font.family);
  assert.deepEqual(anotacoesDoDocumento(b).map(x => x.pessoa), ['Detetive', 'Detetive', 'Escrivão', 'Detetive']);
  // Sem `pessoa`, a mão é a pessoa: duas notas de lápis, a mesma letra.
  const c = anotar(doc, [{ texto: 'um', mao: 'lapis' }, { texto: 'dois', mao: 'lapis', onde: 'topo' }], { semente: 5 }).handout;
  assert.equal(anotacoesDe(c)[0].text.font.family, anotacoesDe(c)[1].text.font.family);
  assert.ok(anotacoesDe(c)[0].text.ink.grain > 0, 'o lápis tem grão');
});

test('as anotações não se cobrem e desviam do texto', () => {
  const { handout } = anotar(relatorio(), [{ texto: 'um' }, { texto: 'dois' }, { texto: 'três' }], { semente: 3 });
  const [a, b, c] = anotacoesDe(handout);
  const toca = (p, q) => p.x < q.x + q.width && q.x < p.x + p.width && p.y < q.y + q.height && q.y < p.y + p.height;
  assert.ok(!toca(a, b) && !toca(b, c) && !toca(a, c));
});

test('determinístico pela semente; limpar tira as anteriores; acabamento continua por último', () => {
  const doc = relatorio();
  const pedido = [{ texto: 'ELE MENTE', mao: 'sangue', seta: 'suspeito' }];
  assert.deepEqual(
    anotar(doc, pedido, { semente: 5 }).handout.layers.map(({ id, ...l }) => l),
    anotar(doc, pedido, { semente: 5 }).handout.layers.map(({ id, ...l }) => l),
  );
  const acabado = acabar(doc, { envelhecimento: 'molhado', silhueta: 'rasgado-bordas', semente: 2 }).handout;
  const anotado = anotar(acabado, pedido, { semente: 5 }).handout;
  const ultima = anotado.layers[anotado.layers.length - 1];
  assert.ok(ultima.meta?.acabamento || ultima.effect?.type === 'cut', 'a anotação fica abaixo do acabamento e do corte');
  const { handout, removidas } = anotar(anotado, [{ texto: 'nova' }], { semente: 6, limpar: true });
  assert.equal(removidas, 1);
  assert.equal(anotacoesDe(handout).length, 1);
  assert.equal(setasDe(handout).length, 0);
});

test('validação: texto, mão, seta e trecho', () => {
  const doc = relatorio();
  assert.throws(() => anotar(doc, [{ onde: 'topo' }]), /Anotação 1: "texto"/);
  assert.throws(() => anotar(doc, [{ texto: 'x', mao: 'pena-de-ganso' }]), /caneta-azul/);
  assert.throws(() => anotar(doc, [{ texto: 'x', seta: 'meia-noite' }]), /não achei "meia-noite"/);
  assert.throws(() => anotar(doc, [{ texto: 'x', seta: true }]), /perto:/);
  assert.throws(() => anotar(doc, [{ texto: 'x', onde: 'perto:elefante' }]), /elefante/);
  assert.throws(() => anotar(doc, [{ texto: 'x', onde: 'lá' }]), /Lugar "lá"/);
  assert.throws(() => anotar(doc, [{ texto: 'x', tamanho: 'enorme' }]), /pequeno/);
  assert.throws(() => anotar(doc, [{ texto: 'x', inclinacao: 90 }]), /inclinacao/);
  assert.throws(() => anotar(doc, [{ texto: 'ok' }, { texto: '' }]), /Anotação 2/);
  // Tinta com grão fora de 0 a 1 não valida.
  const ruim = anotar(doc, [{ texto: 'x', mao: 'lapis' }], { semente: 1 }).handout;
  anotacoesDe(ruim)[0].text.ink.grain = 2;
  assert.throws(() => validateHandout(ruim), /grain/);
});

test('tracoDeSeta: liga as duas caixas; caixas encostadas não têm seta', () => {
  const de = { x: 1000, y: 400, width: 200, height: 80 };
  const ate = { x: 200, y: 300, width: 120, height: 40 };
  const pts = tracoDeSeta(de, ate, { espessura: 4, rand: () => 0.5 });
  const corrida = pts.slice(0, pts.indexOf(null));
  assert.ok(corrida[0][0] <= de.x + 2 && corrida[0][0] >= de.x - 20, 'começa na borda esquerda da anotação');
  assert.ok(corrida.at(-1)[0] >= ate.x + ate.width && corrida.at(-1)[0] <= ate.x + ate.width + 20, 'acaba logo à direita do trecho');
  assert.equal(pts.slice(pts.indexOf(null) + 1).length, 3, 'a ponta em V');
  assert.equal(tracoDeSeta(de, { x: 1010, y: 410, width: 20, height: 20 }, { espessura: 4 }), null);
});

test('mãos: aceita acento, espaços e apelidos ("pena" escreve como caneta preta); o resto lista as mãos', () => {
  assert.equal(nomeDaMao('Lápis'), 'lapis');
  assert.equal(nomeDaMao('giz de cera'), 'giz-de-cera');
  assert.equal(nomeDaMao('pena'), 'caneta-preta');
  assert.equal(nomeDaMao('bico de pena'), 'caneta-preta');
  for (const apelido of ['caneta', 'nanquim', 'canetinha', 'giz']) assert.ok(Object.hasOwn(MAOS, nomeDaMao(apelido)), apelido);
  assert.throws(() => nomeDaMao('pincel'), /Mão "pincel" não existe\. Use "caneta-azul"/);
  const { handout } = anotar(relatorio(), [{ texto: 'falso!', mao: 'pena' }]);
  assert.equal(anotacoesDoDocumento(handout)[0].mao, 'caneta-preta');
});
