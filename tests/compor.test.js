import test from 'node:test';
import assert from 'node:assert/strict';
import { compor, FORMATOS } from '../src/domain/acabamento/compor.js';
import { validateHandout } from '../src/domain/handouts.js';

const CATALOGO = [
  { id: 'casa-papel-oficio-creme-usado', kind: 'element', name: 'Papel' },
  { id: 'casa-papel-kraft-antigo', kind: 'element', name: 'Kraft' },
  { id: 'casa-papel-caderno-usado', kind: 'element', name: 'Caderno' },
  { id: 'casa-emblema-universo-banco', kind: 'element', name: 'Emblema do Banco', category: 'Emblemas', width: 400, height: 400 },
  { id: 'casa-foto-retrato-x', kind: 'element', name: 'Retrato', category: 'Fotografias', width: 700, height: 900 },
  { id: 'casa-moldura-vitoriana-1', kind: 'element', name: 'Moldura vitoriana', category: 'Molduras', width: 800, height: 600 },
  { id: 'casa-moldura-fio-duplo-retangular', kind: 'element', name: 'Moldura fio duplo', category: 'Molduras', width: 800, height: 600 },
  { id: 'casa-moldura-polaroide', kind: 'element', name: 'Polaroide', category: 'Molduras', width: 500, height: 600 },
  { id: 'casa-fita-crepe-curta', kind: 'element', name: 'Fita crepe', category: 'Fitas', width: 240, height: 70 },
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

// ── Fase 3: tinta fundida, moldura, marca-d'água, novos blocos, página dupla e modo livre ──

test('compor: tinta fundida usa multiply + opacidade 0.93 em texto escuro e normal em texto claro', () => {
  const { handout } = compor({
    nome: 'Tinta',
    blocos: [
      { tipo: 'paragrafos', texto: 'Texto escuro no papel', campo: 'Escuro' },
      { tipo: 'paragrafos', texto: 'Texto claro', cor: '#f5f2e8', campo: 'Claro' },
    ],
  });
  validateHandout(handout);
  const escuro = handout.layers.find(l => l.kind === 'text' && l.text.content === 'Texto escuro no papel');
  const claro = handout.layers.find(l => l.kind === 'text' && l.text.content === 'Texto claro');
  assert.equal(escuro.blend, 'multiply');
  assert.equal(escuro.opacity, 0.93);
  assert.equal(claro.blend, 'normal');
  assert.equal(claro.opacity, 1);
});

test('compor: moldura de página e marca-d\'água (texto e elemento) ajustam margem e ordem das camadas', () => {
  const semMoldura = compor({
    nome: 'Sem moldura',
    blocos: [{ tipo: 'paragrafos', texto: 'Linha de teste' }],
  }, { catalogo: CATALOGO });
  const comMoldura = compor({
    nome: 'Com moldura',
    moldura: 'vitoriana',
    marcaDagua: { texto: 'CONFIDENCIAL', opacidade: 0.11 },
    blocos: [{ tipo: 'paragrafos', texto: 'Linha de teste com ==destaque==' }],
  }, { catalogo: CATALOGO });
  validateHandout(comMoldura.handout);

  const layers = comMoldura.handout.layers;
  const idxPapel = layers.findIndex(l => l.name === 'Papel');
  const idxMarca = layers.findIndex(l => l.name === "Marca-d'água");
  const idxMoldura = layers.findIndex(l => l.name === 'Moldura');
  const idxTexto = layers.findIndex(l => l.name === 'Texto');

  assert.equal(idxPapel, 0);
  assert.ok(idxMarca > idxPapel && idxMarca < idxTexto, 'marca-d\'água fica entre papel e texto');
  assert.ok(idxMoldura > idxPapel && idxMoldura < idxTexto, 'moldura fica acima do papel');
  assert.equal(layers[idxMarca].blend, 'multiply');
  assert.equal(layers[idxMarca].opacity, 0.11);
  assert.equal(layers[idxMoldura].image.src.library, 'casa-moldura-vitoriana-1');
  assert.equal(layers[idxMoldura].blend, 'multiply');
  assert.equal(layers[idxMoldura].opacity, 0.85);
  assert.equal(layers[idxMoldura].width, comMoldura.handout.page.width);

  const xSem = semMoldura.handout.layers.find(l => l.name === 'Texto').x;
  const xCom = layers[idxTexto].x;
  assert.ok(xCom > xSem + 40, `margem com moldura (${xCom}) deve ser maior que sem (${xSem})`);
  assert.equal(layers[idxTexto].text.content, 'Linha de teste com destaque');
  assert.equal(layers[idxTexto].text.marks.length, 1);

  // Marca-d'água por id de elemento direto
  const comEl = compor({
    nome: 'Com emblema',
    marcaDagua: 'casa-emblema-universo-banco',
    blocos: [{ tipo: 'titulo', texto: 'Ata' }],
  }, { catalogo: CATALOGO });
  validateHandout(comEl.handout);
  const marcaEl = comEl.handout.layers.find(l => l.name === "Marca-d'água");
  assert.equal(marcaEl.kind, 'image');
  assert.equal(marcaEl.image.src.library, 'casa-emblema-universo-banco');
  assert.equal(marcaEl.blend, 'multiply');
});

test('compor: tabela zebrada suporta texto rico inline e alinha linhas com wrap automático', () => {
  const { handout } = compor({
    nome: 'Inventário',
    blocos: [{
      tipo: 'tabela',
      zebrada: true,
      colunas: [{ titulo: 'Item', largura: 1 }, { titulo: 'Observação', largura: 2 }],
      linhas: [
        ['==Chave==', 'Encontrada no porão da casa antiga junto a vários papéis rasgados e úmidos'],
        ['Diário', 'Capa de couro ((manchada)) de óleo'],
        ['Lanterna', 'Sem pilhas'],
      ],
      total: 'Total: 3 itens',
    }],
  });
  validateHandout(handout);

  const faixas = handout.layers.filter(l => /^Faixa \d+ da tabela$/.test(l.name));
  assert.equal(faixas.length, 1, 'linha ímpar (2ª linha) recebe faixa zebrada');
  assert.equal(faixas[0].blend, 'multiply');

  const colItem = handout.layers.find(l => l.name === 'Item');
  const colObs = handout.layers.find(l => l.name === 'Observação');
  assert.ok(colItem.text.marks.some(m => m.kind === 'highlight'));
  assert.ok(colObs.text.marks.some(m => m.kind === 'circle'));
  // A 1ª linha da coluna Observação quebrou em várias linhas; não deve ter criado linhas extras após ela.
  assert.ok(!colObs.text.content.includes('\n\n'), 'célula mais alta não recebe \\n extra');
  assert.ok(colItem.text.content.includes('\n\n'), 'célula menor recebe \\n para acompanhar a maior');
});

test('compor: blocos assinaturas (com campos vazios para mesa), titulo-circulado e lado-a-lado', () => {
  const { handout } = compor({
    nome: 'Contrato da Sociedade',
    blocos: [
      { tipo: 'titulo-circulado', texto: 'Anotaçoes de Campo', fonte: 'marcador', nota: 'Conferir datas!' },
      {
        tipo: 'lado-a-lado',
        proporcao: [2, 1],
        esquerda: [
          { tipo: 'paragrafos', texto: 'Relatório do local com ==ponto crítico== marcado.' },
          { tipo: 'paragrafos', texto: 'Segunda observação relevante da coluna esquerda.' },
        ],
        direita: { tipo: 'foto', imagem: 'casa-foto-retrato-x', largura: 'total', legenda: 'Suspeito A' },
      },
      {
        tipo: 'assinaturas',
        colunas: 2,
        itens: [
          { nome: 'Arthur Cervero', cargo: 'Sócio', assinado: 'A. Cervero' },
          { nome: 'Dante', cargo: 'Sócio', vazio: true },
          { rotulo: 'Testemunha 1' },
          { rotulo: 'Testemunha 2', valor: 'RG ___________' },
        ],
      },
    ],
  }, { catalogo: CATALOGO });
  validateHandout(handout);

  const tit = handout.layers.find(l => l.name === 'Título');
  assert.equal(tit.text.font.family, 'Permanent Marker');
  assert.ok(tit.text.marks.some(m => m.kind === 'circle' && m.color === '#b1222b'));
  assert.ok(handout.layers.some(l => l.name === 'Nota do título'));

  // Lado-a-lado: foto está à direita do parágrafo
  const textoEsq = handout.layers.find(l => l.name === 'Texto');
  const fotoDir = handout.layers.find(l => l.name === 'Foto');
  assert.ok(fotoDir.x >= textoEsq.x + textoEsq.width, 'coluna direita não invade a esquerda');

  // Assinaturas: 4 linhas horizontais e só 1 assinatura manuscrita preenchida (3 vazias para mesa)
  const linhasAssin = handout.layers.filter(l => l.name === 'Linha da assinatura');
  assert.equal(linhasAssin.length, 4);
  const textosAssin = handout.layers.filter(l => l.name.startsWith('Assinatura'));
  assert.equal(textosAssin.length, 1);
  // Assinaturas começam abaixo tanto da coluna esquerda quanto da foto à direita
  const yFimFoto = fotoDir.y + fotoDir.height;
  assert.ok(Math.min(...linhasAssin.map(l => l.y)) > yFimFoto, 'assinaturas ficam abaixo do lado-a-lado');
});

test('compor: formato pagina-dupla cria 2200x1560 com papel caderno, lombada, capa e páginas esquerda/direita', () => {
  const { handout, resumo } = compor({
    nome: 'Diário de Campo',
    formato: 'pagina-dupla',
    capa: true,
    esquerda: [
      { tipo: 'titulo-circulado', texto: 'Dia 14' },
      { tipo: 'paragrafos', texto: 'Ouvimos passos atrás da parede ==às 03:15==.' },
    ],
    direita: [
      { tipo: 'titulo', texto: 'Croqui' },
      { tipo: 'ilustracao', imagem: 'casa-foto-retrato-x', tintaNoPapel: true },
    ],
  }, { catalogo: CATALOGO });
  validateHandout(handout);

  assert.equal(resumo.formato, 'pagina-dupla');
  assert.equal(handout.page.width, 2200);
  assert.equal(handout.page.height, 1560);
  assert.equal(handout.layers[0].image.src.library, 'casa-papel-caderno-usado');
  assert.ok(handout.layers.some(l => l.name === 'Lombada (vinco)'));
  assert.ok(handout.layers.some(l => l.name === 'Capa (topo)'));

  const textoEsq = handout.layers.find(l => l.name === 'Texto');
  const iluDir = handout.layers.find(l => l.name === 'Ilustração');
  assert.ok(textoEsq.x + textoEsq.width < 1100, 'página esquerda respeita a lombada central');
  assert.ok(iluDir.x > 1100, 'página direita começa após a lombada central');
  assert.equal(iluDir.blend, 'multiply');
  assert.equal(iluDir.image.filter.removeLightBg, true);
});

test('compor: modo livre (itens sem blocos + setas à mão, moldura polaroide, fita e tintaNoPapel)', () => {
  const { handout } = compor({
    nome: 'Quadro Nidere',
    formato: 'quadrado',
    itens: [
      { id: 'foto1', tipo: 'foto', imagem: 'casa-foto-retrato-x', x: 0.08, y: 0.1, largura: 0.32, moldura: 'polaroide', presa: 'fita', legenda: 'Local B', rotacao: -4 },
      { id: 'nota1', tipo: 'nota', texto: 'Ele esteve ==aqui== na ((terça))!', x: 0.56, y: 0.16, largura: 0.34, fundo: '#f4e8b8', presa: 'fita' },
      { id: 'esboco', tipo: 'ilustracao', imagem: 'casa-emblema-universo-banco', x: 0.55, y: 0.55, largura: 0.3, tintaNoPapel: true },
      { tipo: 'carimbo', texto: 'URGENTE', x: 0.12, y: 0.72, largura: 0.28 },
    ],
    setas: [
      { de: 'nota1', para: 'foto1', cor: 'vermelho' },
      { de: 1, para: 2, mao: 'caneta-azul' },
    ],
  }, { catalogo: CATALOGO, semente: 19 });
  validateHandout(handout);

  assert.ok(handout.layers.some(l => l.image?.src?.library === 'casa-moldura-polaroide'));
  assert.ok(handout.layers.some(l => l.image?.src?.library === 'casa-fita-crepe-curta'));
  const esboco = handout.layers.find(l => l.image?.src?.library === 'casa-emblema-universo-banco');
  assert.equal(esboco.blend, 'multiply');
  assert.equal(esboco.image.filter.removeLightBg, true);
  const nota = handout.layers.find(l => l.kind === 'text' && l.text.content === 'Ele esteve aqui na terça!');
  assert.equal(nota.text.marks.length, 2);
  const setas = handout.layers.filter(l => l.kind === 'shape' && l.shape.type === 'path' && l.name.startsWith('Seta '));
  assert.equal(setas.length, 2);
  assert.ok(handout.layers.some(l => l.name.startsWith('Carimbo:')));
});
