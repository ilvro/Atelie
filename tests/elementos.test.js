import test from 'node:test';
import assert from 'node:assert/strict';
import { posicionar, ONDES } from '../src/domain/acabamento/posicionar.js';
import { acrescentarCamadas, acharElemento, listarElementos } from '../src/domain/acabamento/elementos.js';
import { acabar } from '../src/domain/acabamento/aplicar.js';
import { createHandout, imageLayer, textLayer, addLayer, setField, validateHandout } from '../src/domain/handouts.js';

const PAGE = { width: 1240, height: 1754 };

const CATALOGO = [
  { id: 'casa-papel-oficio-creme-novo', kind: 'element', name: 'Ofício creme', category: 'Papéis', width: 1240, height: 1754 },
  { id: 'casa-carimbo-confidencial', kind: 'element', name: 'Carimbo CONFIDENCIAL', category: 'Carimbos', tags: ['carimbo', 'sigilo'], width: 446, height: 88 },
  { id: 'casa-carimbo-arquivado', kind: 'element', name: 'Carimbo ARQUIVADO', category: 'Carimbos', tags: ['carimbo'], width: 345, height: 88 },
  { id: 'casa-fita-crepe-curta', kind: 'element', name: 'Fita crepe curta', category: 'Fitas', tags: ['fita'], width: 140, height: 60 },
  { id: 'casa-prendedor-clipe-prata-1', kind: 'element', name: 'Clipe prata', category: 'Prendedores', width: 60, height: 180 },
  { id: 'casa-etiqueta-cantoneira-preta', kind: 'element', name: 'Cantoneira preta', category: 'Etiquetas', width: 80, height: 80 },
  { id: 'casa-investigacao-alfinete-vermelho', kind: 'element', name: 'Alfinete', category: 'Marcas de investigação', width: 110, height: 140 },
  { id: 'casa-moldura-polaroide', kind: 'element', name: 'Polaroide', category: 'Molduras', width: 500, height: 600 },
  { id: 'casa-foto-retrato-x', kind: 'element', name: 'Retrato', category: 'Fotografias', width: 700, height: 900 },
  { id: 'casa-manchas-cafe-1', kind: 'element', name: 'Café 1', category: 'Manchas', width: 1024, height: 1024 },
  { id: 'casa-manchas-cafe-2', kind: 'element', name: 'Café 2', category: 'Manchas', width: 1024, height: 1024 },
  { id: 'casa-font-caveat', kind: 'font', name: 'Caveat', category: 'Letra à mão' },
  { id: 'tpl-x', kind: 'template', name: 'Carta', category: 'Cartas' },
];

function ficha() {
  let h = createHandout({ name: 'Ficha' });
  h = addLayer(h, imageLayer({ name: 'Papel', width: h.page.width, height: h.page.height, image: { src: { library: 'casa-papel-oficio-creme-novo' } } }));
  const nome = textLayer({ name: 'Nome', x: 200, y: 300, width: 600, height: 80, text: { content: 'J. Doe' } });
  const foto = imageLayer({ name: 'Foto 3x4', x: 900, y: 200, width: 240, height: 320 });
  const corpo = textLayer({ name: 'Corpo', x: 100, y: 500, width: 1000, height: 900, text: { content: 'Relato' } });
  h = addLayer(addLayer(addLayer(h, nome), foto), corpo);
  return setField(setField(h, nome.id, 'Nome'), foto.id, 'Foto');
}

const dentro = (c, page = PAGE) => c.x >= 0 && c.y >= 0 && c.x + c.width <= page.width && c.y + c.height <= page.height;

test('posicionar: cantos, margens e centro caem no lugar certo e dentro da página', () => {
  for (const onde of ONDES) assert.ok(dentro(posicionar(PAGE, onde, 'medio', 1.5, 3)), onde);
  const se = posicionar(PAGE, 'canto-sup-esq', 'pequeno', 1, 1);
  const id = posicionar(PAGE, 'canto-inf-dir', 'pequeno', 1, 1);
  assert.ok(se.x < PAGE.width * 0.2 && se.y < PAGE.height * 0.15);
  assert.ok(id.x + id.width > PAGE.width * 0.8 && id.y + id.height > PAGE.height * 0.85);
  const me = posicionar(PAGE, 'margem-esq', 'pequeno', 0.5, 1);
  assert.ok(Math.abs(me.y + me.height / 2 - PAGE.height / 2) < 40);
  const topo = posicionar(PAGE, 'topo', 'medio', 2, 1);
  assert.ok(Math.abs(topo.x + topo.width / 2 - PAGE.width / 2) < 40);
});

test('posicionar: tamanho é o lado maior, a proporção se mantém e a semente dá desvio', () => {
  const a = posicionar(PAGE, 'centro', 'grande', 0.25, 1);
  assert.equal(a.height, Math.round(PAGE.width * 0.45));
  assert.equal(a.width, Math.round(a.height * 0.25));
  const b = posicionar(PAGE, 'centro', 'grande', 0.25, 2);
  assert.notDeepEqual([a.x, a.y], [b.x, b.y]);
  assert.deepEqual(a, posicionar(PAGE, 'centro', 'grande', 0.25, 1));
  assert.throws(() => posicionar(PAGE, 'lá', 'medio', 1, 1), /canto-sup-esq/);
  assert.throws(() => posicionar(PAGE, 'centro', 'enorme', 1, 1), /pequeno/);
});

test('posicionar: sobre:<campo> centra na caixa do campo e erra listando os campos', () => {
  const campos = [{ rotulo: 'Nome', x: 200, y: 300, width: 600, height: 80 }];
  const c = posicionar(PAGE, 'sobre:nome', 'pequeno', 2, 1, { campos });
  assert.ok(Math.abs(c.x + c.width / 2 - 500) < 25 && Math.abs(c.y + c.height / 2 - 340) < 25);
  assert.throws(() => posicionar(PAGE, 'sobre:Idade', 'pequeno', 1, 1, { campos }), /"Nome"/);
});

test('listar e achar elementos: só elementos, busca por tag e sugestões', () => {
  const r = listarElementos(CATALOGO, { busca: 'sigilo' });
  assert.deepEqual(r.elementos.map(e => e.id), ['casa-carimbo-confidencial']);
  assert.equal(listarElementos(CATALOGO).elementos.some(e => e.id === 'tpl-x' || e.id === 'casa-font-caveat'), false);
  assert.equal(acharElemento(CATALOGO, 'Fita crepe curta').id, 'casa-fita-crepe-curta');
  assert.throws(() => acharElemento(CATALOGO, 'carimbo-secreto'), /casa-carimbo-confidencial.*casa-carimbo-arquivado|casa-carimbo-arquivado.*casa-carimbo-confidencial/);
});

test('carimbo e fita ficam acima do texto; mancha fica abaixo do texto e acima do papel', () => {
  const { handout } = acrescentarCamadas(ficha(), [
    { tipo: 'elemento', elemento: 'casa-carimbo-confidencial', onde: 'topo' },
    { tipo: 'elemento', elemento: 'casa-fita-crepe-curta', onde: 'canto-sup-esq', tamanho: 'pequeno' },
    { tipo: 'mancha', de: 'cafe', onde: 'canto-inf-dir' },
  ], { catalogo: CATALOGO, semente: 7 });
  validateHandout(handout);
  const i = nome => handout.layers.findIndex(l => l.name === nome || l.name?.startsWith(nome));
  const textos = handout.layers.map((l, n) => (l.kind === 'text' ? n : -1)).filter(n => n >= 0);
  assert.ok(i('Carimbo CONFIDENCIAL') > Math.max(...textos));
  assert.ok(i('Fita crepe curta') > Math.max(...textos));
  const mancha = i('Café');
  assert.ok(mancha > i('Papel') && mancha < Math.min(...textos));
  const carimbo = handout.layers[i('Carimbo CONFIDENCIAL')];
  assert.equal(carimbo.blend, 'multiply');
  assert.equal(carimbo.image.tint.amount, 1);
  const fita = handout.layers[i('Fita crepe curta')];
  assert.ok(fita.rotation > 300 || fita.rotation < 60, 'fita no canto vai na diagonal');
});

test('as peças ficam abaixo da pilha de acabamento e do corte', () => {
  const acabado = acabar(ficha(), { envelhecimento: 'queimado', silhueta: 'rasgado-topo', semente: 2 }).handout;
  const { handout } = acrescentarCamadas(acabado, [{ tipo: 'elemento', elemento: 'casa-carimbo-arquivado' }], { catalogo: CATALOGO, semente: 1 });
  assert.equal(handout.layers.at(-1).effect.type, 'cut');
  const n = handout.layers.findIndex(l => l.name === 'Carimbo ARQUIVADO');
  assert.ok(handout.layers.slice(n + 1).every(l => l.meta?.acabamento));
});

test('carimbo de texto: borda à mão e texto com tinta de carimbo, girados juntos', () => {
  for (const forma of ['retangulo', 'oval', 'circulo', 'data']) {
    const { handout } = acrescentarCamadas(ficha(), [{ tipo: 'carimbo', texto: 'ARQUIVADO\n12 MAR 1958', forma, cor: 'roxo', onde: 'centro' }], { catalogo: CATALOGO, semente: 4 });
    validateHandout(handout);
    const borda = handout.layers.find(l => l.name === 'Carimbo (borda)');
    const texto = handout.layers.find(l => l.name === 'Carimbo: ARQUIVADO');
    assert.equal(borda.shape.type, 'path');
    assert.equal(borda.shape.brush.kind, 'drybrush');
    assert.equal(texto.text.ink.style, 'stamp');
    assert.equal(texto.text.color, '#4b2a6b');
    assert.equal(borda.rotation, texto.rotation);
    const centro = l => [l.x + l.width / 2, l.y + l.height / 2];
    const [bx, by] = centro(borda);
    const [tx, ty] = centro(texto);
    assert.ok(Math.abs(bx - tx) < 12 && Math.abs(by - ty) < 12, `${forma}: mesmo centro`);
  }
  assert.throws(() => acrescentarCamadas(ficha(), [{ tipo: 'carimbo', texto: 'X', forma: 'estrela' }], { catalogo: CATALOGO }), /Pedido 1 \(carimbo\).*retangulo/);
});

test('foto: polaroide com clipe; campo de imagem recebe a foto e as cantoneiras', () => {
  const r = acrescentarCamadas(ficha(), [{ tipo: 'foto', imagem: 'casa-foto-retrato-x', moldura: 'polaroide', presa: 'clipe', onde: 'canto-sup-dir' }], { catalogo: CATALOGO, semente: 3 });
  validateHandout(r.handout);
  const nomes = r.handout.layers.slice(-3).map(l => l.name);
  assert.deepEqual(nomes, ['Moldura (polaroide)', 'Retrato', 'Foto presa (clipe)']);
  const moldura = r.handout.layers.at(-3);
  const foto = r.handout.layers.at(-2);
  assert.ok(foto.width < moldura.width && foto.height < moldura.height * 0.75);

  const c = acrescentarCamadas(ficha(), [{ tipo: 'foto', campo: 'Foto', imagem: 'casa-foto-retrato-x', presa: 'cantoneiras' }], { catalogo: CATALOGO, semente: 3 });
  validateHandout(c.handout);
  assert.equal(c.handout.layers.find(l => l.name === 'Foto 3x4').image.src.library, 'casa-foto-retrato-x');
  const cantos = c.handout.layers.filter(l => l.name === 'Foto presa (cantoneiras)');
  assert.deepEqual(cantos.map(l => l.rotation), [0, 90, 180, 270]);
  assert.throws(() => acrescentarCamadas(ficha(), [{ tipo: 'foto', campo: 'Nome', presa: 'fita' }], { catalogo: CATALOGO }), /"Foto"/);
});

test('acrescentar é determinístico pela semente e não muta o original', () => {
  const h = ficha();
  const copia = structuredClone(h);
  const pedidos = [{ tipo: 'mancha', de: 'cafe' }, { tipo: 'carimbo', texto: 'PAGO' }];
  const a = acrescentarCamadas(h, pedidos, { catalogo: CATALOGO, semente: 9 }).handout;
  const b = acrescentarCamadas(h, pedidos, { catalogo: CATALOGO, semente: 9 }).handout;
  const semIds = x => x.layers.map(({ id, ...l }) => l);
  assert.deepEqual(semIds(a), semIds(b));
  assert.deepEqual(h, copia);
});

// ---- O limite da R4: as peças desviam do texto ----------------------------------------------------
import { linhasDaPagina, caixaDoTrecho } from '../src/domain/acabamento/texto-na-pagina.js';

function carta() {
  let h = createHandout({ name: 'Carta' });
  h = addLayer(h, imageLayer({ name: 'Papel', width: h.page.width, height: h.page.height, image: { src: { library: 'casa-papel-oficio-creme-novo' } } }));
  const data = textLayer({ name: 'Data', x: 700, y: 110, width: 440, height: 60, text: { content: 'São Paulo, 14 de outubro de 1932', size: 26, align: 'right' } });
  const corpo = textLayer({ name: 'Corpo', x: 120, y: 260, width: 1000, height: 1200, text: { content: 'Prezado senhor,\n\nEscrevo sobre os documentos achados no porão da casa da família Ramos, na Rua Hanover.', size: 30 } });
  return addLayer(addLayer(h, data), corpo);
}
const cobre = (a, b) => Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);

test('linhasDaPagina usa as linhas diagramadas, não a caixa inteira', () => {
  const linhas = linhasDaPagina(carta());
  const doCorpo = linhas.filter(l => l.y > 250);
  assert.ok(doCorpo.length >= 3);
  assert.ok(Math.max(...doCorpo.map(l => l.y + l.height)) < 600, 'o corpo curto não ocupa a página toda');
  const data = linhas.find(l => l.y < 200);
  assert.ok(data.x > 700 && data.x + data.width <= 1141, 'a data alinhada à direita');
});

test('carimbo no canto de cima desvia da data; com sobreTexto pode cobrir', () => {
  const doc = carta();
  const linhas = linhasDaPagina(doc);
  for (let semente = 1; semente <= 12; semente++) {
    const { handout } = acrescentarCamadas(doc, [{ tipo: 'carimbo', texto: 'ARQUIVADO\n12 MAR 1958', forma: 'data', onde: 'canto-sup-dir' }], { catalogo: CATALOGO, semente });
    const borda = handout.layers.find(l => l.name === 'Carimbo (borda)');
    assert.ok(!linhas.some(l => cobre(l, borda)), `semente ${semente}: não cobre texto`);
  }
  // Com sobreTexto, o carimbo fica no lugar pedido, como sem texto nenhum na página.
  const semTexto = createHandout({ name: 'vazia' });
  const pedido = [{ tipo: 'elemento', elemento: 'casa-carimbo-confidencial', onde: 'canto-sup-dir', tamanho: 'grande' }];
  const livre = acrescentarCamadas(semTexto, pedido, { catalogo: CATALOGO, semente: 4 }).handout.layers.at(-1);
  const sobre = acrescentarCamadas(doc, [{ ...pedido[0], sobreTexto: true }], { catalogo: CATALOGO, semente: 4 }).handout.layers.find(l => l.name === 'Carimbo CONFIDENCIAL');
  assert.deepEqual([sobre.x, sobre.y], [livre.x, livre.y]);
  assert.ok(linhas.some(l => cobre(l, sobre)));
});

test('peças da mesma chamada não se empilham no mesmo canto', () => {
  const { handout } = acrescentarCamadas(carta(), [
    { tipo: 'elemento', elemento: 'casa-carimbo-confidencial', onde: 'canto-inf-dir' },
    { tipo: 'elemento', elemento: 'casa-carimbo-arquivado', onde: 'canto-inf-dir' },
  ], { catalogo: CATALOGO, semente: 3 });
  const [a, b] = ['Carimbo CONFIDENCIAL', 'Carimbo ARQUIVADO'].map(n => handout.layers.find(l => l.name === n));
  assert.ok(!cobre(a, b));
});

test('perto:<trecho> fica ao lado do trecho sem cobrir texto; livre acha um vazio', () => {
  const doc = carta();
  const alvo = caixaDoTrecho(doc, 'Rua Hanover');
  assert.ok(alvo && alvo.y > 260);
  const { handout } = acrescentarCamadas(doc, [{ tipo: 'elemento', elemento: 'casa-investigacao-alfinete-vermelho', onde: 'perto:rua hanover', tamanho: 'pequeno' }], { catalogo: CATALOGO, semente: 2 });
  const pino = handout.layers.find(l => l.name === 'Alfinete');
  const distancia = Math.hypot(pino.x + pino.width / 2 - (alvo.x + alvo.width / 2), pino.y + pino.height / 2 - (alvo.y + alvo.height / 2));
  assert.ok(distancia < 400, `perto (${Math.round(distancia)} px)`);
  assert.ok(!linhasDaPagina(doc).some(l => cobre(l, pino)));
  assert.throws(() => acrescentarCamadas(doc, [{ tipo: 'carimbo', texto: 'X', onde: 'perto:Baker Street' }], { catalogo: CATALOGO }), /Baker Street/);
  const livre = acrescentarCamadas(doc, [{ tipo: 'carimbo', texto: 'CONFIDENCIAL', onde: 'livre', tamanho: 'grande' }], { catalogo: CATALOGO, semente: 4 }).handout;
  assert.ok(!linhasDaPagina(doc).some(l => cobre(l, livre.layers.find(x => x.name === 'Carimbo (borda)'))));
});

test('as peças novas também desviam das que o modelo já tem (foto), mas não das manchas', () => {
  const { handout } = acrescentarCamadas(ficha(), [{ tipo: 'elemento', elemento: 'casa-carimbo-arquivado', onde: 'canto-sup-dir', tamanho: 'pequeno' }], { catalogo: CATALOGO, semente: 2 });
  const foto = handout.layers.find(l => l.name === 'Foto 3x4');
  const carimbo = handout.layers.find(l => l.name === 'Carimbo ARQUIVADO');
  assert.ok(!cobre(foto, carimbo));
});
