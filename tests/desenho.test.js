import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizarSvg,
  estilizarSvgComoTinta,
  tracosParaCamadas,
  inserirCamadaDeImagem,
  ESTILOS_SVG,
} from '../src/domain/acabamento/desenho.js';
import { acabar } from '../src/domain/acabamento/aplicar.js';
import { strokesOf } from '../src/domain/brush.js';
import { addLayer, createHandout, imageLayer, setField, textLayer, validateHandout } from '../src/domain/handouts.js';

const CATALOGO = [
  { id: 'casa-papel-oficio-creme-novo', kind: 'element', name: 'Ofício creme', category: 'Papéis', width: 1240, height: 1754 },
  { id: 'casa-fita-crepe-curta', kind: 'element', name: 'Fita crepe curta', category: 'Fitas', width: 140, height: 60 },
  { id: 'casa-prendedor-clipe-prata-1', kind: 'element', name: 'Clipe prata', category: 'Prendedores', width: 60, height: 180 },
  { id: 'casa-etiqueta-cantoneira-preta', kind: 'element', name: 'Cantoneira preta', category: 'Etiquetas', width: 80, height: 80 },
  { id: 'casa-investigacao-alfinete-vermelho', kind: 'element', name: 'Alfinete', category: 'Marcas de investigação', width: 110, height: 140 },
  { id: 'casa-moldura-polaroide', kind: 'element', name: 'Polaroide', category: 'Molduras', width: 500, height: 600 },
  { id: 'casa-moldura-foto-antiga-serrilhada', kind: 'element', name: 'Serrilhada', category: 'Molduras', width: 600, height: 460 },
];

function docBase() {
  let h = createHandout({ name: 'Dossiê Teste' });
  h = addLayer(h, imageLayer({ name: 'Papel', width: h.page.width, height: h.page.height, image: { src: { library: 'casa-papel-oficio-creme-novo' } } }));
  const titulo = textLayer({ name: 'Título', x: 100, y: 120, width: 800, height: 80, text: { content: 'Relatório do Acampamento' } });
  const mapa = imageLayer({ name: 'Mapa Principal', x: 140, y: 300, width: 600, height: 450, rotation: 3.5 });
  h = addLayer(addLayer(h, titulo), mapa);
  return { doc: setField(setField(h, titulo.id, 'Título'), mapa.id, 'Mapa'), mapaId: mapa.id };
}

// --- sanitizarSvg ---

test('sanitizarSvg: extrai dimensões de viewBox e width/height, injeta xmlns e permite #id interno', () => {
  const comViewBox = `<svg viewBox="0 0 400 200">
    <defs>
      <linearGradient id="g1"><stop offset="0%" stop-color="#111"/></linearGradient>
      <path id="sigil" d="M10 10 L90 90"/>
    </defs>
    <style>.linha { stroke: #111; fill: url(#g1); }</style>
    <rect x="0" y="0" width="400" height="200" class="linha"/>
    <use href="#sigil" stroke="#000"/>
    <use xlink:href="#sigil" x="20"/>
  </svg>`;

  const r1 = sanitizarSvg(comViewBox);
  assert.equal(r1.largura, 400);
  assert.equal(r1.altura, 200);
  assert.equal(r1.proporcao, 2);
  assert.match(r1.svgLimpo, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(r1.svgLimpo, /xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink"/);
  assert.match(r1.svgLimpo, /width="400"/);
  assert.match(r1.svgLimpo, /height="200"/);

  const semDim = sanitizarSvg('<svg><circle cx="50" cy="50" r="40" stroke="#000" fill="none"/></svg>');
  assert.equal(semDim.largura, 512);
  assert.equal(semDim.altura, 512);
  assert.equal(semDim.proporcao, 1);
  assert.match(semDim.svgLimpo, /viewBox="0 0 512 512"/);

  const comWidthHeight = sanitizarSvg('<?xml version="1.0"?><!-- comentario --><svg width="300px" height="600px"><line x1="0" y1="0" x2="300" y2="600"/></svg>');
  assert.equal(comWidthHeight.largura, 300);
  assert.equal(comWidthHeight.altura, 600);
  assert.equal(comWidthHeight.proporcao, 0.5);
  assert.doesNotMatch(comWidthHeight.svgLimpo, /comentario/);
});

test('sanitizarSvg: rejeita tamanho excessivo, tags proibidas, handlers on*, URLs externas e @import', () => {
  assert.throws(() => sanitizarSvg(''), /não vazia/);
  assert.throws(() => sanitizarSvg('<svg></svg>'), /vazio/);
  assert.throws(() => sanitizarSvg('<div>oi</div>'), /elemento raiz <svg/);
  assert.throws(() => sanitizarSvg('<svg><rect/></svg><svg><rect/></svg>'), /exatamente um elemento raiz/);
  assert.throws(() => sanitizarSvg('<svg><rect/></svg>', { maxBytes: 10 }), /excede o limite/);

  const perigosos = [
    ['<svg><script>alert(1)</script><rect/></svg>', /<script>/],
    ['<svg><svg:script>alert(1)</svg:script></svg>', /<svg:script>/],
    ['<svg><foreignObject><div>x</div></foreignObject></svg>', /<foreignObject>/],
    ['<svg><iframe src="https://evil.test"></iframe></svg>', /<iframe>/],
    ['<svg><object data="x"></object></svg>', /<object>/],
    ['<svg><embed/></svg>', /<embed>/],
    ['<svg><audio/></svg>', /<audio>/],
    ['<svg><video/></svg>', /<video>/],
    ['<svg><rect><animate attributeName="x" from="0" to="10"/></rect></svg>', /<animate>/],
    ['<svg><rect><set attributeName="x" to="10"/></rect></svg>', /<set>/],
    ['<!DOCTYPE svg [<!ENTITY x "a">]><svg><rect/></svg>', /DOCTYPE\/ENTITY/],
    ['<svg><rect onclick="alert(1)"/></svg>', /onclick/],
    ['<svg onload="evil()"><rect/></svg>', /onload/],
    ['<svg><a href="https://evil.test"><rect/></a></svg>', /href/],
    ['<svg><a href="http://evil.test"><rect/></a></svg>', /href/],
    ['<svg><a href="//evil.test/x"><rect/></a></svg>', /href/],
    ['<svg><use xlink:href="javascript:alert(1)"/></svg>', /xlink:href/],
    ['<svg><use href="&#106;avascript:alert(1)"/></svg>', /href/],
    ['<svg><use href="data:text/html,<script>1</script>"/></svg>', /href/],
    ['<svg><image src="https://evil.test/a.png"/></svg>', /src/],
    ['<svg><style>@import url("https://evil.test/a.css");</style><rect/></svg>', /@import/],
    ['<svg><style>.a { background: url(https://evil.test/a.png); }</style><rect/></svg>', /url\(\) externa/],
    ['<svg><rect style="fill: url(http://evil.test/x#a)"/></svg>', /url\(\) externa/],
    ['<svg><rect filter="url(https://evil.test/f.svg#x)"/></svg>', /url\(\) externa/],
  ];

  for (const [svg, padrao] of perigosos) {
    assert.throws(() => sanitizarSvg(svg), padrao, `Deveria rejeitar: ${svg}`);
  }
});

// --- estilizarSvgComoTinta ---

test('estilizarSvgComoTinta: configura blend, removeLightBg, tint, opacidade e filtro de tremor', () => {
  const { svgLimpo } = sanitizarSvg('<svg viewBox="0 0 100 100"><path d="M10 10 L90 90" stroke="#000"/></svg>');

  const limpo = estilizarSvgComoTinta(svgLimpo, { estilo: 'limpo', tremor: true });
  assert.equal(limpo.blend, 'normal');
  assert.equal(limpo.removeLightBg, false);
  assert.equal(limpo.tint, null);
  assert.equal(limpo.opacity, 1);
  assert.equal(limpo.tremor, false);
  assert.doesNotMatch(limpo.svg, /feDisplacementMap/);

  const tinta = estilizarSvgComoTinta(svgLimpo, { estilo: 'tinta' });
  assert.equal(tinta.blend, 'multiply');
  assert.equal(tinta.removeLightBg, true);
  assert.equal(tinta.tint, null);
  assert.equal(tinta.opacity, 0.92);

  const tintaCor = estilizarSvgComoTinta(svgLimpo, { estilo: 'tinta', cor: '#1a2b3c' });
  assert.deepEqual(tintaCor.tint, { color: '#1a2b3c', amount: 1 });

  const sepia = estilizarSvgComoTinta(svgLimpo, { estilo: 'sepia', tremor: true });
  assert.equal(sepia.blend, 'multiply');
  assert.equal(sepia.removeLightBg, true);
  assert.deepEqual(sepia.tint, { color: '#3b2818', amount: 0.9 });
  assert.equal(sepia.opacity, 0.9);
  assert.equal(sepia.tremor, true);
  assert.match(sepia.svg, /<filter id="hand-ink"/);
  assert.match(sepia.svg, /feTurbulence/);
  assert.match(sepia.svg, /feDisplacementMap[^>]*scale="1\.2"/);
  assert.match(sepia.svg, /<g filter="url\(#hand-ink\)">/);

  // Não duplica filtro se já existe
  const sepiaSegundaVez = estilizarSvgComoTinta(sepia.svg, { estilo: 'sepia', tremor: true });
  assert.equal(sepiaSegundaVez.tremor, false);
  assert.equal((sepiaSegundaVez.svg.match(/id="hand-ink"/g) || []).length, 1);

  for (const nome of Object.keys(ESTILOS_SVG)) {
    const r = estilizarSvgComoTinta(svgLimpo, { estilo: nome });
    assert.equal(r.estilo, nome);
  }

  assert.throws(() => estilizarSvgComoTinta(svgLimpo, { estilo: 'neon' }), /não existe/);
});

// --- tracosParaCamadas ---

test('tracosParaCamadas: gera todas as primitivas válidas, com UV e abaixo do acabamento/corte', () => {
  const { doc } = docBase();
  const acabado = acabar(doc, { envelhecimento: 'usado', silhueta: 'rasgado-topo', semente: 4 }).handout;

  const { handout, camadasCriadas, ids } = tracosParaCamadas(acabado, [
    { tipo: 'livre', pontos: [[0.1, 0.1, 0.4], [0.2, 0.15, 0.7], null, [0.25, 0.1], [0.3, 0.2]], ponta: 'pen', cor: 'preto', nome: 'Rabisco' },
    { tipo: 'livre', tracos: [[[0.1, 0.3], [0.2, 0.35]], [[0.2, 0.3], [0.1, 0.35]]], ponta: 'pencil', grao: 0.6 },
    { tipo: 'seta', de: [0.2, 0.4], para: [0.7, 0.55], curvatura: 0.18, ponta: 'nib', cor: 'vermelho', espessura: 0.004 },
    { tipo: 'circulo', centro: [0.5, 0.5], raioX: 0.12, voltas: 1.2, ponta: 'drybrush', cor: '#9b1c22', espessura: 6 },
    { tipo: 'x', centro: [0.6, 0.6], raio: 0.04, ponta: 'chalk', cor: 'vermelho', opacidade: 0.85 },
    { tipo: 'contagem', x: 0.15, y: 0.75, quantidade: 12, altura: 0.05, ponta: 'pencil', cor: 'grafite' },
    { tipo: 'linha', de: [0.15, 0.88], para: [0.85, 0.88], pontilhada: true, ponta: 'marker', cor: 'azul', luz: 'uv', nome: 'Rota UV' },
  ], { semente: 42 });

  validateHandout(handout);
  assert.equal(ids.length, 7);
  assert.equal(camadasCriadas.length, 7);

  // Fica abaixo da camada de corte/acabamento
  assert.equal(handout.layers.at(-1).effect?.type, 'cut');
  const idxCorte = handout.layers.length - 1;
  for (const id of ids) {
    const idx = handout.layers.findIndex(l => l.id === id);
    assert.ok(idx > 0 && idx < idxCorte, `Camada ${id} deve ficar abaixo do acabamento/corte`);
  }

  // Confere propriedades específicas
  const porId = id => handout.layers.find(l => l.id === id);
  const livre1 = porId(ids[0]);
  assert.equal(livre1.name, 'Rabisco');
  assert.equal(strokesOf(livre1.shape.points).length, 2);

  const seta = porId(ids[2]);
  assert.equal(seta.shape.brush.kind, 'nib');
  assert.equal(strokesOf(seta.shape.points).length, 2, 'seta tem corpo + ponta em V');

  const circulo = porId(ids[3]);
  assert.equal(circulo.shape.brush.kind, 'drybrush');
  assert.equal(circulo.blend, 'multiply');
  // Sem raioY explícito, círculo mantém proporção quase 1:1 mesmo em página A4 retrato
  assert.ok(Math.abs(circulo.width / circulo.height - 1) < 0.25);

  const xis = porId(ids[4]);
  assert.equal(strokesOf(xis.shape.points).length, 2);

  const contagem = porId(ids[5]);
  assert.equal(strokesOf(contagem.shape.points).length, 12, '12 marcas = 2 grupos de 5 + 2 barras');

  const rotaUv = porId(ids[6]);
  assert.equal(rotaUv.light, 'uv');
  assert.equal(rotaUv.name, 'Rota UV');
  assert.ok(strokesOf(rotaUv.shape.points).length >= 3, 'linha pontilhada gera múltiplos segmentos');

  // Determinismo pela semente
  const repetido = tracosParaCamadas(acabado, [
    { tipo: 'seta', de: [0.2, 0.4], para: [0.7, 0.55], cor: 'vermelho' },
  ], { semente: 99 });
  const repetido2 = tracosParaCamadas(acabado, [
    { tipo: 'seta', de: [0.2, 0.4], para: [0.7, 0.55], cor: 'vermelho' },
  ], { semente: 99 });
  assert.deepEqual(
    repetido.handout.layers.find(l => l.id === repetido.ids[0]).shape.points,
    repetido2.handout.layers.find(l => l.id === repetido2.ids[0]).shape.points,
  );
});

test('tracosParaCamadas: rejeita pedidos inválidos com mensagem clara', () => {
  const { doc } = docBase();
  assert.throws(() => tracosParaCamadas(doc, []), /ao menos um pedido/);
  assert.throws(() => tracosParaCamadas(doc, [{ tipo: 'estrela' }]), /tipo/);
  assert.throws(() => tracosParaCamadas(doc, [{ tipo: 'x', centro: [1.5, 0.5], raio: 0.05 }]), /entre 0 e 1/);
  assert.throws(() => tracosParaCamadas(doc, [{ tipo: 'x', centro: [0.5, 0.5], ponta: 'spray' }]), /ponta/);
  assert.throws(() => tracosParaCamadas(doc, [{ tipo: 'contagem', x: 0.2, y: 0.2, quantidade: 0 }]), /quantidade/);
});

// --- inserirCamadaDeImagem ---

test('inserirCamadaDeImagem: substitui por layerId e por campo preservando caixa e aplicando tintaNoPapel', () => {
  const { doc, mapaId } = docBase();

  const rLayer = inserirCamadaDeImagem(doc, {
    uploadId: 'up-mapa-novo',
    layerId: mapaId,
    tintaNoPapel: true,
    cor: 'sepia',
  });
  validateHandout(rLayer.handout);
  assert.equal(rLayer.layerId, mapaId);
  const camada = rLayer.handout.layers.find(l => l.id === mapaId);
  assert.deepEqual(camada.image.src, { upload: 'up-mapa-novo' });
  assert.equal(camada.x, 140);
  assert.equal(camada.y, 300);
  assert.equal(camada.width, 600);
  assert.equal(camada.height, 450);
  assert.equal(camada.rotation, 3.5);
  assert.equal(camada.image.filter.removeLightBg, true);
  assert.equal(camada.blend, 'multiply');
  assert.deepEqual(camada.image.tint, { color: '#3b2818', amount: 1 });

  // Substituição por rótulo de campo (sem acento/maiúsculas) + fita
  const rCampo = inserirCamadaDeImagem(doc, {
    uploadId: 'up-foto-2',
    campo: 'mapa',
    tintaNoPapel: false,
    presa: 'fita',
    catalogo: CATALOGO,
    semente: 3,
  });
  validateHandout(rCampo.handout);
  assert.equal(rCampo.layerId, mapaId);
  assert.equal(rCampo.ids.length, 3, 'camada + 2 fitas');
  const camada2 = rCampo.handout.layers.find(l => l.id === mapaId);
  assert.equal(camada2.image.filter.removeLightBg, false);
  assert.equal(camada2.blend, 'normal');
});

test('inserirCamadaDeImagem: insere nova camada via xRel/yRel ou posicionar com moldura, presa e luz UV', () => {
  const { doc } = docBase();
  const acabado = acabar(doc, { envelhecimento: 'usado', silhueta: 'rasgado-topo', semente: 2 }).handout;

  const rRel = inserirCamadaDeImagem(acabado, {
    uploadId: 'up-svg-1',
    nome: 'Símbolo Oculto',
    xRel: 0.2,
    yRel: 0.3,
    larguraRel: 0.4,
    proporcao: 2,
    tintaNoPapel: true,
    luz: 'uv',
  });
  validateHandout(rRel.handout);
  const cRel = rRel.handout.layers.find(l => l.id === rRel.layerId);
  assert.equal(cRel.name, 'Símbolo Oculto');
  assert.equal(cRel.x, Math.round(0.2 * acabado.page.width));
  assert.equal(cRel.y, Math.round(0.3 * acabado.page.height));
  assert.equal(cRel.width, Math.round(0.4 * acabado.page.width));
  assert.equal(cRel.height, Math.round(cRel.width / 2));
  assert.equal(cRel.light, 'uv');
  assert.equal(cRel.image.filter.removeLightBg, true);
  assert.equal(cRel.blend, 'multiply');
  assert.equal(rRel.handout.layers.at(-1).effect?.type, 'cut');

  const rMoldura = inserirCamadaDeImagem(doc, {
    uploadId: 'up-foto-polaroid',
    nome: 'Evidência 04',
    onde: 'canto-inf-dir',
    tamanho: 'medio',
    moldura: 'polaroide',
    presa: 'clipe',
    catalogo: CATALOGO,
    semente: 5,
  });
  validateHandout(rMoldura.handout);
  assert.equal(rMoldura.ids.length, 3, 'moldura + imagem + clipe');
  const cFoto = rMoldura.handout.layers.find(l => l.id === rMoldura.layerId);
  assert.equal(cFoto.image.fit, 'cover');
  assert.equal(cFoto.blend, 'normal');

  assert.throws(() => inserirCamadaDeImagem(doc, { uploadId: '' }), /uploadId/);
  assert.throws(() => inserirCamadaDeImagem(doc, { uploadId: 'u1', layerId: 'inexistente' }), /não existe/);
  assert.throws(() => inserirCamadaDeImagem(doc, { uploadId: 'u1', campo: 'Inexistente' }), /Campos de imagem: "Mapa"/);
});
