import test from 'node:test';
import assert from 'node:assert/strict';
import { ferramentasDoAtelie, criarRegistroDeCriados, aplicarPedido, NOME_DA_CAMADA_UV } from '../src/ponte.js';
import { registrarPista, refDoDocumento } from '../src/mesa.js';
import { createHandout, textLayer, imageLayer, setField, addLayer } from '../src/domain/handouts.js';

const MODELOS = [
  { id: 'tpl-carta', kind: 'template', name: 'Carta envelhecida', category: 'Cartas e bilhetes', era: '1890', tom: 'horror', fields: ['Destinatário', 'Corpo'], tags: ['carta'] },
  { id: 'tpl-jornal', kind: 'template', name: 'Jornal sensacionalista', category: 'Imprensa', era: '1920', tom: 'investigação', fields: ['Manchete'], tags: [] },
];

const CATALOGO = [
  ...MODELOS,
  { id: 'casa-carimbo-confidencial', kind: 'element', name: 'Carimbo CONFIDENCIAL', category: 'Carimbos', tags: ['carimbo'], width: 446, height: 88 },
  { id: 'casa-prendedor-clipe-prata-1', kind: 'element', name: 'Clipe prata', category: 'Prendedores', tags: ['clipe'], width: 60, height: 180 },
  { id: 'casa-moldura-polaroide', kind: 'element', name: 'Moldura polaroide', category: 'Molduras', tags: ['polaroide'], width: 500, height: 600 },
  { id: 'casa-foto-retrato-x', kind: 'element', name: 'Retrato', category: 'Fotografias', tags: ['foto'], width: 700, height: 900 },
  { id: 'ac-el-fita-1', kind: 'element', name: 'Fita velha', category: 'Extras', tags: ['fita'], width: 300, height: 100, source: 'arquivos-confidenciais' },
];

function modeloDeCarta() {
  let h = createHandout({ name: 'Carta envelhecida', preset: 'note' });
  const dest = textLayer({ name: 'Destinatário', text: { content: 'Caro senhor' } });
  const corpo = textLayer({ name: 'Corpo', text: { content: 'Texto original' } });
  h = addLayer(addLayer(h, dest), corpo);
  h = setField(setField(h, dest.id, 'Destinatário'), corpo.id, 'Corpo');
  return h;
}

/** Contexto de teste: um "armazenamento" de documentos e uma aba aberta. */
function criarContexto({ campanha = true, existentes = [], pistaRemovida = null } = {}) {
  const docs = new Map(existentes.map(d => [d.id, d]));
  const memoria = new Map();
  const log = { pistas: [], pistasRemovidas: [], removidos: [], arquivados: 0, imagens: [], instanciar: [], assados: [] };
  let aberto = null;
  const ctx = {
    modelos: async () => MODELOS,
    novoDocumento: async h => { aberto = structuredClone(h); return h; },
    instanciar: async (_id, opcoes) => { log.instanciar.push(opcoes); const h = { ...modeloDeCarta(), id: `00000000-0000-4000-8000-${String(docs.size + 1).padStart(12, '0')}`, revision: 0 }; aberto = h; return h; },
    abrir: async id => { aberto = structuredClone(docs.get(id)); },
    documentoAberto: () => aberto,
    aplicar: h => { aberto = h; },
    arquivar: async () => { log.arquivados++; docs.set(aberto.id, { ...structuredClone(aberto), revision: (docs.get(aberto.id)?.revision ?? 0) + 1 }); },
    removerDocumento: async id => { log.removidos.push(id); docs.delete(id); if (aberto?.id === id) aberto = null; },
    listarDocumentos: async () => [...docs.values()].map(d => ({ id: d.id, name: d.name, category: d.category, tags: d.tags, revision: d.revision, hasUv: d.layers.some(l => l.light === 'uv') })),
    lerDocumento: async id => docs.get(id) ?? null,
    guardarImagem: async (bytes, tipo) => { log.imagens.push({ bytes, tipo }); return { id: `up-${log.imagens.length}` }; },
    rasterizarSvg: async (svg, dims) => { log.svgs = [...(log.svgs ?? []), { svg, dims }]; return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 1, 0, 0, 0, 1, 0]); },
    registrarPista: async h => { log.pistas.push(h.id); return campanha ? { registrada: true } : { registrada: false, motivo: 'sem campanha ativa na Mesa' }; },
    removerPista: async id => { log.pistasRemovidas.push(id); return pistaRemovida ?? (campanha ? { removida: true, entidadeId: `ent-${id}` } : { removida: false, motivo: 'sem campanha ativa na Mesa' }); },
    refDoDocumento: id => `mesa:atelie/documento/${id}`,
    catalogo: async () => CATALOGO,
    assar: async (h, op) => { log.assados.push({ id: h.id, ...op }); return 'data:image/webp;base64,UklGRg=='; },
    criados: criarRegistroDeCriados({ getItem: k => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v) }),
  };
  const ferramentas = Object.fromEntries(ferramentasDoAtelie(ctx).map(f => [f.nome, f]));
  const chamar = async (nome, args = {}) => JSON.parse((await ferramentas[nome].executar(args))[0].texto);
  return { ctx, ferramentas, chamar, docs, log };
}

test('expõe as dezenove ferramentas, com prefixo atelie_, e anotações de leitura/destrutivas corretas', () => {
  const { ferramentas } = criarContexto();
  assert.deepEqual(Object.keys(ferramentas).sort(), [
    'atelie_camadas_acrescentar',
    'atelie_camadas_editar',
    'atelie_camadas_listar',
    'atelie_camadas_remover',
    'atelie_desenho_acrescentar',
    'atelie_documento_acabar',
    'atelie_documento_compor',
    'atelie_documento_criar',
    'atelie_documento_editar',
    'atelie_documento_ler',
    'atelie_documento_remover',
    'atelie_documento_ver',
    'atelie_documento_verso',
    'atelie_documentos_listar',
    'atelie_elementos_listar',
    'atelie_imagem_receber',
    'atelie_modelos_listar',
    'atelie_tela_criar',
    'atelie_texto_marcar',
  ]);
  for (const leitura of ['atelie_modelos_listar', 'atelie_elementos_listar', 'atelie_documentos_listar', 'atelie_documento_ver', 'atelie_documento_ler', 'atelie_camadas_listar']) {
    assert.deepEqual(ferramentas[leitura].anotacoes, { leitura: true }, `${leitura} deve declarar leitura: true`);
  }
  assert.deepEqual(ferramentas.atelie_documento_remover.anotacoes, { destrutiva: true, idempotente: false });
  assert.deepEqual(ferramentas.atelie_documento_verso.anotacoes, { destrutiva: false });
  assert.deepEqual(ferramentas.atelie_desenho_acrescentar.anotacoes, { destrutiva: false });
  assert.deepEqual(ferramentas.atelie_camadas_editar.anotacoes, { destrutiva: true });
  assert.deepEqual(ferramentas.atelie_camadas_remover.anotacoes, { destrutiva: true });
});

test('modelos_listar: filtra por categoria, era (id ou rótulo) e tom, e devolve os campos', async () => {
  const { chamar } = criarContexto();
  const todos = await chamar('atelie_modelos_listar');
  assert.equal(todos.total, 2);
  const cartas = await chamar('atelie_modelos_listar', { categoria: 'cartas e bilhetes' });
  assert.equal(cartas.total, 1);
  assert.deepEqual(cartas.modelos[0].campos, ['Destinatário', 'Corpo']);
  assert.equal((await chamar('atelie_modelos_listar', { era: 'Anos 1920' })).modelos[0].id, 'tpl-jornal');
  assert.equal((await chamar('atelie_modelos_listar', { tom: 'investigacao' })).total, 1);
  assert.equal((await chamar('atelie_modelos_listar', { busca: 'destinatario' })).modelos[0].id, 'tpl-carta');
});

test('modelos_listar: no máximo 40 por resposta, com o total', async () => {
  const { ctx, ferramentas } = criarContexto();
  ctx.modelos = async () => Array.from({ length: 55 }, (_, i) => ({ id: `m${i}`, name: `Modelo ${i}`, fields: [] }));
  const r = JSON.parse((await ferramentas.atelie_modelos_listar.executar({}))[0].texto);
  assert.equal(r.total, 55);
  assert.equal(r.modelos.length, 40);
});

test('modelos_listar: fields numérico sai com campos null e camposAoCriar; pendente e origem aparecem', async () => {
  const { ctx, chamar } = criarContexto();
  ctx.modelos = async () => [
    { id: 'ac-tpl-1', name: 'Bilhete', source: 'arquivos-confidenciais', fields: 2, description: 'Bilhete em papel de caderno' },
    { id: 'ac-jit-1', name: 'Pendente', source: 'arquivos-confidenciais', status: 'pending', fields: [] },
    { id: 'casa-1', name: 'Casa', source: 'casa', fields: ['A'], backTemplate: 'x' },
  ];
  const r = await chamar('atelie_modelos_listar');
  const por = Object.fromEntries(r.modelos.map(m => [m.id, m]));
  assert.equal(por['ac-tpl-1'].campos, null);
  assert.equal(por['ac-tpl-1'].camposAoCriar, true);
  assert.equal(por['ac-tpl-1'].origem, 'arquivos-confidenciais');
  assert.equal(por['ac-tpl-1'].descricao, 'Bilhete em papel de caderno');
  assert.equal(por['ac-jit-1'].pendente, true);
  assert.equal(por['casa-1'].origem, 'casa');
  assert.equal(por['casa-1'].frenteVerso, true);
  assert.deepEqual(r.porOrigem, { 'arquivos-confidenciais': 2, casa: 1 });
  assert.equal((await chamar('atelie_modelos_listar', { semPendentes: true })).total, 2);
  assert.equal((await chamar('atelie_modelos_listar', { busca: 'caderno' })).total, 1);
});

test('modelos_listar: era e tom ausentes não excluem, vêm depois e marcados', async () => {
  const { ctx, chamar } = criarContexto();
  ctx.modelos = async () => [
    { id: 'sem', name: 'Sem era', source: 'x', fields: 1 },
    { id: 'bate', name: 'Bate', era: '1920', fields: [] },
    { id: 'outra', name: 'Outra', era: '1950', fields: [] },
  ];
  const r = await chamar('atelie_modelos_listar', { era: '1920' });
  assert.deepEqual(r.modelos.map(m => m.id), ['bate', 'sem']);
  assert.equal(r.modelos[0].eraDesconhecida, undefined);
  assert.equal(r.modelos[1].eraDesconhecida, true);
});

test('modelos_listar: intercala casa e expansão; origem filtra; paginação', async () => {
  const { ctx, chamar } = criarContexto();
  ctx.modelos = async () => [
    ...Array.from({ length: 50 }, (_, i) => ({ id: `c${i}`, name: `Carta ${i}`, source: 'casa', fields: [] })),
    ...Array.from({ length: 30 }, (_, i) => ({ id: `e${i}`, name: `Carta exp ${i}`, source: 'arquivos-confidenciais', fields: 1 })),
  ];
  const r = await chamar('atelie_modelos_listar', { busca: 'carta' });
  assert.deepEqual(r.modelos.slice(0, 4).map(m => m.id), ['c0', 'e0', 'c1', 'e1']);
  assert.equal(r.modelos.filter(m => m.origem !== 'casa').length, 20);
  assert.equal(r.paginas, 2);
  const p2 = await chamar('atelie_modelos_listar', { pagina: 2 });
  assert.equal(p2.pagina, 2);
  assert.equal(p2.modelos.length, 40);
  assert.equal(p2.modelos.slice(20).every(m => m.origem === 'casa'), true);
  assert.equal((await chamar('atelie_modelos_listar', { origem: 'casa' })).total, 50);
  assert.equal((await chamar('atelie_modelos_listar', { origem: 'expansao' })).total, 30);
  assert.equal((await chamar('atelie_modelos_listar', { origem: 'arquivos-confidenciais' })).total, 30);
});

test('criar: preenche os campos, acrescenta a camada UV, arquiva e registra a pista', async () => {
  const { chamar, docs, log, ctx } = criarContexto();
  const r = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta do informante', campos: { Corpo: 'Sei onde está a sua família.' }, textoUV: 'Rua das Acácias, 12' });
  const salvo = docs.get(r.id);
  assert.equal(salvo.name, 'Carta do informante');
  assert.equal(salvo.revision, 1);
  assert.equal(salvo.layers.find(l => l.name === 'Corpo').text.content, 'Sei onde está a sua família.');
  const uv = salvo.layers.find(l => l.light === 'uv');
  assert.equal(uv.name, NOME_DA_CAMADA_UV);
  assert.equal(uv.text.content, 'Rua das Acácias, 12');
  assert.equal(uv.text.font.family, salvo.layers.find(l => l.name === 'Corpo').text.font.family);
  assert.equal(r.ref, `mesa:atelie/documento/${r.id}`);
  assert.equal(log.arquivados, 1);
  assert.deepEqual(log.pistas, [r.id]);
  assert.equal(ctx.criados.tem(r.id), true);
});

test('criar: campo desconhecido volta em ignorados; modelo desconhecido é erro com a dica', async () => {
  const { chamar } = criarContexto();
  const r = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'X', campos: { Corpo: 'ok', Inexistente: 'nada' } });
  assert.deepEqual(r.ignorados, ['Inexistente']);
  await assert.rejects(chamar('atelie_documento_criar', { modelo: 'nao-existe', nome: 'X' }), /atelie_modelos_listar/);
});

test('criar: sem campanha ativa a resposta diz isso', async () => {
  const { chamar } = criarContexto({ campanha: false });
  const r = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'X' });
  assert.match(r.pista, /sem campanha ativa na Mesa/);
});

test('editar: documento criado pelo assistente é alterado e segue como pista', async () => {
  const { chamar, log, docs } = criarContexto();
  const c = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'A' });
  const r = await chamar('atelie_documento_editar', { id: c.id, nome: 'B', textoUV: 'segredo' });
  assert.equal(r.revisao, 2);
  assert.equal(docs.get(c.id).name, 'B');
  assert.equal(docs.get(c.id).layers.filter(l => l.light === 'uv').length, 1);
});

test('editar: documento alheio é alterado direto e não vira pista', async () => {
  const alheio = { ...modeloDeCarta(), id: '11111111-1111-4111-8111-111111111111', revision: 3 };
  const { chamar, log, docs } = criarContexto({ existentes: [alheio] });
  const r = await chamar('atelie_documento_editar', { id: alheio.id, campos: { Corpo: 'novo' } });
  assert.equal(r.revisao, 4);
  assert.equal(docs.get(alheio.id).layers.find(l => l.name === 'Corpo').text.content, 'novo');
  assert.deepEqual(log.pistas, []);
});

test('editar: sem nada a mudar é erro; textoUV vazio remove a camada UV', async () => {
  const { chamar, docs } = criarContexto();
  const c = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'A', textoUV: 'x' });
  await assert.rejects(chamar('atelie_documento_editar', { id: c.id }), /Nada a alterar/);
  await chamar('atelie_documento_editar', { id: c.id, textoUV: '' });
  assert.equal(docs.get(c.id).layers.some(l => l.light === 'uv'), false);
});

test('listar e ler: campos com o texto atual, UV, revisão e se foi criado pelo assistente', async () => {
  const { chamar } = criarContexto();
  const c = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta', campos: { Corpo: 'oi' }, textoUV: 'oculto' });
  const lista = await chamar('atelie_documentos_listar', { busca: 'carta' });
  assert.equal(lista.total, 1);
  assert.equal(lista.documentos[0].temUV, true);
  assert.equal(lista.documentos[0].criadoPeloAssistente, true);
  const lido = await chamar('atelie_documento_ler', { id: c.id });
  assert.deepEqual(lido.campos.find(x => x.rotulo === 'Corpo'), { rotulo: 'Corpo', texto: 'oi' });
  assert.equal(lido.textoUV, 'oculto');
  assert.equal(lido.revisao, 1);
  await assert.rejects(chamar('atelie_documento_ler', { id: 'nada' }), /atelie_documentos_listar/);
});

test('aplicarPedido não muda o original', () => {
  const original = modeloDeCarta();
  const { handout } = aplicarPedido(original, { campos: { corpo: 'x' }, textoUV: 'y' });
  assert.equal(original.layers.some(l => l.light === 'uv'), false);
  assert.equal(handout.layers.find(l => l.name === 'Corpo').text.content, 'x');
});

test('registro de criados: sobrevive a armazenamento que falha', () => {
  const quebrado = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  const r = criarRegistroDeCriados(quebrado);
  assert.doesNotThrow(() => r.marcar('a'));
  assert.equal(r.tem('a'), false);
});

test('registrarPista: cria a pista com a ref do documento, sem duplicar', async () => {
  const entidades = [];
  const repo = {
    entidadeDaRef: async (_c, ref) => entidades.find(e => e.refs.some(r => r.id === ref.id)),
    criarEntidade: async d => { const e = { id: `e${entidades.length}`, criadaPor: 'atelie', ...d }; entidades.push(e); return e; },
    salvarEntidade: async e => { entidades[entidades.findIndex(x => x.id === e.id)] = e; },
    fechar() {},
  };
  const amb = { campanhaId: 'c1', abrir: async () => repo };
  const h = { id: 'doc1', name: 'Carta' };
  assert.equal((await registrarPista(h, amb)).registrada, true);
  assert.deepEqual(entidades[0].refs, [refDoDocumento('doc1')]);
  assert.equal(entidades[0].tipo, 'pista');
  await registrarPista({ ...h, name: 'Carta 2' }, amb);
  assert.equal(entidades.length, 1);
  assert.equal(entidades[0].nome, 'Carta 2');
});

test('registrarPista: sem campanha ativa não abre nada', async () => {
  let abriu = false;
  const r = await registrarPista({ id: 'd', name: 'x' }, { campanhaId: null, abrir: async () => { abriu = true; } });
  assert.equal(r.registrada, false);
  assert.match(r.motivo, /sem campanha ativa na Mesa/);
  assert.equal(abriu, false);
});

test('orçamento: descrições até 400 caracteres e campos até 80', () => {
  const nada = new Proxy(function () {}, { get: () => nada, apply: () => nada });
  const varrer = o => !o || typeof o !== 'object' ? [] : [...(typeof o.description === 'string' && o.description.length > 80 ? [o.description] : []), ...Object.values(o).flatMap(varrer)];
  for (const t of ferramentasDoAtelie(nada)) { assert.ok(t.descricao.length <= 400, t.nome); assert.deepEqual(varrer(t.esquema), [], t.nome); }
});

function documentoComImagem(id = '22222222-2222-4222-8222-222222222222') {
  let h = modeloDeCarta();
  const ilustracao = imageLayer({ name: 'Ilustração' });
  const mapa = imageLayer({ name: 'Mapa', image: { src: { upload: 'up-antigo' } } });
  const solta = imageLayer({ name: 'Moldura' });
  h = addLayer(addLayer(addLayer(h, ilustracao), mapa), solta);
  h = setField(setField(h, ilustracao.id, 'Ilustração'), mapa.id, 'Mapa');
  return { ...h, id, revision: 2, _ilu: ilustracao.id, _mapa: mapa.id };
}
const PNG_B64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');

test('ler: lista os campos de imagem com layerId e se já têm imagem', async () => {
  const doc = documentoComImagem();
  const { chamar } = criarContexto({ existentes: [doc] });
  const r = await chamar('atelie_documento_ler', { id: doc.id });
  assert.deepEqual(r.camposDeImagem, [
    { rotulo: 'Ilustração', layerId: doc._ilu, temImagem: false },
    { rotulo: 'Mapa', layerId: doc._mapa, temImagem: true },
  ]);
  assert.deepEqual(r.campos.map(c => c.rotulo), ['Destinatário', 'Corpo']);
});

test('imagem_receber: guarda o arquivo, aponta a camada para o upload e arquiva (campo por rótulo sem acento)', async () => {
  const doc = documentoComImagem();
  const { chamar, docs, log } = criarContexto({ existentes: [doc] });
  const r = await chamar('atelie_imagem_receber', { id: doc.id, campo: 'ilustracao', imagem: PNG_B64, tipo: 'image/png' });
  assert.equal(r.definido, true);
  assert.equal(r.campo, 'Ilustração');
  assert.equal(log.imagens.length, 1);
  assert.equal(log.imagens[0].tipo, 'image/png');
  assert.deepEqual([...log.imagens[0].bytes.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  const salvo = docs.get(doc.id);
  assert.deepEqual(salvo.layers.find(l => l.id === doc._ilu).image.src, { upload: 'up-1' });
  assert.equal(salvo.revision, 3);
  assert.equal(log.arquivados, 1);
});

test('imagem_receber: campo por layerId; campo desconhecido lista os campos de imagem', async () => {
  const doc = documentoComImagem();
  const { chamar, docs, log } = criarContexto({ existentes: [doc] });
  await chamar('atelie_imagem_receber', { id: doc.id, campo: doc._mapa, imagem: PNG_B64, tipo: 'image/png' });
  assert.deepEqual(docs.get(doc.id).layers.find(l => l.id === doc._mapa).image.src, { upload: 'up-1' });
  await assert.rejects(chamar('atelie_imagem_receber', { id: doc.id, campo: 'Corpo', imagem: PNG_B64, tipo: 'image/png' }), /Campos de imagem: "Ilustração", "Mapa"/);
  assert.equal(log.imagens.length, 1);
});

test('imagem_receber: recusa tipo inválido, base64 inválido e documento sem campos de imagem', async () => {
  const doc = documentoComImagem();
  const { chamar, log } = criarContexto({ existentes: [doc, { ...modeloDeCarta(), id: '33333333-3333-4333-8333-333333333333', revision: 1 }] });
  await assert.rejects(chamar('atelie_imagem_receber', { id: doc.id, campo: 'Mapa', imagem: PNG_B64, tipo: 'image/gif' }), /não aceito/);
  await assert.rejects(chamar('atelie_imagem_receber', { id: doc.id, campo: 'Mapa', imagem: '***', tipo: 'image/png' }), /base64/);
  await assert.rejects(chamar('atelie_imagem_receber', { id: '33333333-3333-4333-8333-333333333333', campo: 'Mapa', imagem: PNG_B64, tipo: 'image/png' }), /não tem campos de imagem/);
  assert.equal(log.imagens.length, 0);
  assert.equal(log.arquivados, 0);
});

test('imagem_receber: documento alheio é alterado direto, sem confirmação', async () => {
  const doc = documentoComImagem();
  const { chamar, log } = criarContexto({ existentes: [doc] });
  const r = await chamar('atelie_imagem_receber', { id: doc.id, campo: 'Mapa', imagem: PNG_B64, tipo: 'image/png' });
  assert.equal(r.definido, true);
  assert.equal(log.imagens.length, 1);
});

test('documento_criar pede variação por padrão; variar: false desliga', async () => {
  const { chamar, log } = criarContexto();
  await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta A' });
  await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta B', variar: false });
  assert.deepEqual(log.instanciar, [{ variar: true }, { variar: false }]);
});

test('atelie_documento_acabar aplica receita e silhueta, arquiva e não duplica ao repetir', async () => {
  const { chamar, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta', campos: { Corpo: 'x' } });
  const r1 = await chamar('atelie_documento_acabar', { id: criado.id, envelhecimento: 'queimado', intensidade: 1.2 });
  assert.ok(r1.mudancas.some(m => m.startsWith('envelhecimento: queimado')));
  const n1 = docs.get(criado.id).layers.length;
  await chamar('atelie_documento_acabar', { id: criado.id, envelhecimento: 'queimado' });
  assert.equal(docs.get(criado.id).layers.length, n1);
  assert.equal(docs.get(criado.id).layers.filter(l => l.meta?.acabamento).length > 0, true);
});

test('atelie_documento_acabar rejeita pedido vazio e opção desconhecida com a lista', async () => {
  const { chamar } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta' });
  await assert.rejects(chamar('atelie_documento_acabar', { id: criado.id }), /ao menos um/);
  await assert.rejects(chamar('atelie_documento_acabar', { id: criado.id, envelhecimento: 'fogo' }), /queimado/);
});

test('atelie_documento_criar aceita acabamento', async () => {
  const { chamar, docs } = criarContexto();
  const r = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta', acabamento: { envelhecimento: 'molhado', silhueta: 'deckle' } });
  assert.equal(r.acabamento.mudancas.length >= 2, true);
  const ls = docs.get(r.id).layers;
  assert.equal(ls[ls.length - 1].effect.type, 'cut');
});

test('atelie_elementos_listar filtra por busca e origem e diz as categorias', async () => {
  const { chamar } = criarContexto();
  const todos = await chamar('atelie_elementos_listar');
  assert.equal(todos.total, 5);
  assert.equal(todos.elementos.some(e => e.id === 'tpl-carta'), false);
  assert.equal((await chamar('atelie_elementos_listar', { busca: 'fita' })).elementos[0].origem, 'arquivos-confidenciais');
  assert.equal((await chamar('atelie_elementos_listar', { origem: 'casa' })).total, 4);
  assert.equal(todos.categorias.Carimbos, 1);
});

test('atelie_camadas_acrescentar: polaroide com clipe e carimbo de texto torto, arquivados acima do texto', async () => {
  const { chamar, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Ficha' });
  const r = await chamar('atelie_camadas_acrescentar', { id: criado.id, semente: 5, camadas: [
    { tipo: 'foto', imagem: 'casa-foto-retrato-x', moldura: 'polaroide', presa: 'clipe', onde: 'canto-sup-dir' },
    { tipo: 'carimbo', texto: 'CONFIDENCIAL', onde: 'rodape' },
  ] });
  assert.equal(r.acrescentadas.length, 2);
  const h = docs.get(criado.id);
  const nomes = h.layers.map(l => l.name);
  const ultimoTexto = Math.max(...h.layers.map((l, i) => (l.kind === 'text' && !l.name.startsWith('Carimbo') ? i : -1)));
  assert.ok(nomes.indexOf('Moldura (polaroide)') > ultimoTexto);
  const carimbo = h.layers.find(l => l.name === 'Carimbo: CONFIDENCIAL');
  assert.equal(carimbo.text.ink.style, 'stamp');
  assert.equal(carimbo.text.color, '#a3202a');
  assert.ok(carimbo.rotation !== 0);
});

test('atelie_camadas_acrescentar: elemento inexistente sugere parecidos e nada muda', async () => {
  const { chamar, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Ficha' });
  const antes = docs.get(criado.id).revision;
  await assert.rejects(chamar('atelie_camadas_acrescentar', { id: criado.id, camadas: [{ tipo: 'elemento', elemento: 'carimbo-confidencia' }] }), /casa-carimbo-confidencial/);
  assert.equal(docs.get(criado.id).revision, antes);
});

test('atelie_texto_marcar marca por trecho, lista no ler e erra com o trecho que falta', async () => {
  const { chamar, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta', campos: { Corpo: 'Encontre-me na Rua Hanover, 12. Não conte a Hanover.' } });
  const r = await chamar('atelie_texto_marcar', { id: criado.id, marcas: [
    { trecho: 'rua hanover', tipo: 'marca-texto', cor: 'verde' },
    { trecho: 'Hanover', ocorrencia: 2, tipo: 'tarja', uvRevela: true },
  ] });
  assert.equal(r.marcadas.length, 2);
  const corpo = docs.get(criado.id).layers.find(l => l.name === 'Corpo');
  assert.deepEqual(corpo.text.marks.map(m => [m.kind, corpo.text.content.slice(m.start, m.end)]), [['highlight', 'Rua Hanover'], ['redact', 'Hanover']]);
  assert.equal(corpo.text.marks[1].uvReveals, true);
  const lido = await chamar('atelie_documento_ler', { id: criado.id });
  assert.deepEqual(lido.marcas.map(m => m.tipo), ['marca-texto', 'tarja']);
  await assert.rejects(chamar('atelie_texto_marcar', { id: criado.id, marcas: [{ trecho: 'Baker Street' }] }), /Baker Street/);
  // Editar o campo pela ponte mantém a marca no lugar.
  await chamar('atelie_documento_editar', { id: criado.id, campos: { Corpo: 'URGENTE. Encontre-me na Rua Hanover, 12. Não conte a Hanover.' } });
  const depois = docs.get(criado.id).layers.find(l => l.name === 'Corpo');
  assert.equal(depois.text.content.slice(depois.text.marks[0].start, depois.text.marks[0].end), 'Rua Hanover');
});

test('anotacoes: criar, acabar e editar põem a segunda mão; ler lista; limparAnotacoes tira', async () => {
  const { chamar, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', {
    modelo: 'tpl-carta', nome: 'Carta do vigia', campos: { Corpo: 'Vi o homem às 23h40 perto do cais.' },
    anotacoes: [{ texto: 'não bate com o depoimento!', mao: 'caneta-vermelha', seta: '23h40' }],
  });
  assert.equal(criado.anotadas.length, 1);
  assert.match(criado.anotadas[0], /seta até "23h40"/);
  const salvo = docs.get(criado.id);
  assert.equal(salvo.layers.filter(l => l.meta?.anotacao).length, 2);

  const acabado = await chamar('atelie_documento_acabar', { id: criado.id, anotacoes: [{ texto: '?!', onde: 'topo', mao: 'lapis', pessoa: 'Inspetor' }] });
  assert.ok(acabado.mudancas.some(m => /anotação "\?!"/.test(m)));
  const lido = await chamar('atelie_documento_ler', { id: criado.id });
  assert.deepEqual(lido.anotacoes.map(a => a.texto.replace(/\n/g, ' ')), ['não bate com o depoimento!', '?!']);
  assert.equal(lido.anotacoes[1].pessoa, 'Inspetor');

  const editado = await chamar('atelie_documento_editar', { id: criado.id, limparAnotacoes: true, anotacoes: [{ texto: 'ELE MENTE', mao: 'sangue' }] });
  assert.equal(editado.anotadas.length, 1);
  assert.deepEqual((await chamar('atelie_documento_ler', { id: criado.id })).anotacoes.map(a => a.texto), ['ELE MENTE']);
  await assert.rejects(chamar('atelie_documento_editar', { id: criado.id, anotacoes: [{ texto: 'x', seta: 'inexistente' }] }), /inexistente/);
});

test('documento_ver: devolve a imagem com o MIME certo e limita o tamanho', async () => {
  const { ferramentas, chamar, log } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta para ver' });
  const r = await ferramentas.atelie_documento_ver.executar({ id: criado.id });
  assert.deepEqual(r, [{ tipo: 'imagem', dados: 'UklGRg==', mime: 'image/webp' }]);
  assert.deepEqual(log.assados.at(-1), { id: criado.id, luz: 'normal', tamanho: 1024 });
  await ferramentas.atelie_documento_ver.executar({ id: criado.id, tamanho: 5000 });
  assert.equal(log.assados.at(-1).tamanho, 1024);
  await ferramentas.atelie_documento_ver.executar({ id: criado.id, tamanho: 10 });
  assert.equal(log.assados.at(-1).tamanho, 128);
  await assert.rejects(ferramentas.atelie_documento_ver.executar({ id: criado.id, luz: 'sol' }), /luz/);
});

test('documento_ver: UV e verso exigem que existam, com erro legível', async () => {
  const { ferramentas, chamar, docs, log } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Sem UV', textoUV: undefined });
  await assert.rejects(ferramentas.atelie_documento_ver.executar({ id: criado.id, luz: 'uv' }), /UV/);
  await assert.rejects(ferramentas.atelie_documento_ver.executar({ id: criado.id, lado: 'verso' }), /não tem verso/);
  const comUV = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Com UV', textoUV: 'Segredo' });
  await ferramentas.atelie_documento_ver.executar({ id: comUV.id, luz: 'uv' });
  assert.equal(log.assados.at(-1).luz, 'uv');
  // Verso: lê o documento apontado por `back`.
  const verso = { ...structuredClone(docs.get(criado.id)), id: '00000000-0000-4000-8000-0000000000aa', name: 'Verso' };
  docs.set(verso.id, verso);
  docs.set(criado.id, { ...docs.get(criado.id), back: { handoutId: verso.id } });
  await ferramentas.atelie_documento_ver.executar({ id: criado.id, lado: 'verso' });
  assert.equal(log.assados.at(-1).id, verso.id);
});

test('ver: true em criar e acabar devolve o resultado e a imagem; sem ver, só o resultado', async () => {
  const { ferramentas } = criarContexto();
  const sem = await ferramentas.atelie_documento_criar.executar({ modelo: 'tpl-carta', nome: 'A' });
  assert.equal(sem.length, 1);
  const com = await ferramentas.atelie_documento_criar.executar({ modelo: 'tpl-carta', nome: 'B', ver: true });
  assert.deepEqual(com.map(c => c.tipo), ['texto', 'imagem']);
  const id = JSON.parse(com[0].texto).id;
  const acabado = await ferramentas.atelie_documento_acabar.executar({ id, anotacoes: [{ texto: 'hum' }], ver: true });
  assert.deepEqual(acabado.map(c => c.tipo), ['texto', 'imagem']);
});

const comPapel = c => { c.ctx.catalogo = async () => [...CATALOGO, { id: 'casa-papel-oficio-creme-usado', kind: 'element', name: 'Papel ofício creme', category: 'Papéis' }]; return c; };

test('documento_compor: monta sem modelo, aplica acabamento, anotações e UV, arquiva e registra a pista', async () => {
  const { chamar, docs, log } = comPapel(criarContexto());
  const r = await chamar('atelie_documento_compor', {
    nome: 'Carta do banco', formato: 'A4',
    blocos: [{ tipo: 'titulo', texto: 'Aviso' }, { tipo: 'paragrafos', texto: 'Prezado sr. X, o saldo está vencido.' }, { tipo: 'assinatura', nome: 'J. Mendes' }],
    acabamento: { envelhecimento: 'usado' }, anotacoes: [{ texto: 'cobrar!', onde: 'margem-dir' }], textoUV: 'cofre 12-4',
  });
  assert.equal(r.revisao, 1);
  assert.ok(r.campos.includes('Texto'));
  assert.equal(r.pista, 'registrada como pista na campanha ativa');
  assert.ok(r.acabamento.mudancas.length);
  assert.equal(r.anotadas.length, 1);
  const salvo = docs.get(r.id);
  assert.ok(salvo.layers.some(l => l.light === 'uv' && l.text.content === 'cofre 12-4'));
  assert.equal(log.arquivados, 1);
});

test('documento_compor: bloco inválido dá erro legível e não arquiva nada', async () => {
  const { ferramentas, log } = comPapel(criarContexto());
  await assert.rejects(() => ferramentas.atelie_documento_compor.executar({ nome: 'X', blocos: [{ tipo: 'poema' }] }), /Tipo de bloco/);
  assert.equal(log.arquivados, 0);
});

test('documento_compor: ver devolve a imagem junto', async () => {
  const { ferramentas } = comPapel(criarContexto());
  const r = await ferramentas.atelie_documento_compor.executar({ nome: 'X', blocos: [{ tipo: 'titulo', texto: 'Oi' }], ver: true });
  assert.equal(r.length, 2);
});

// ── T9: telas ────────────────────────────────────────────────────────────────

const APARELHOS = [
  { id: 'casa-aparelho-celular-grafite', kind: 'element', name: 'Aparelho · celular moderno grafite', category: 'Aparelhos', tags: ['celular'], width: 600, height: 1220, meta: { tela: { x: 44, y: 46, w: 512, h: 1128, raio: 70 } } },
  { id: 'casa-superficie-wood026', kind: 'element', name: 'Madeira', category: 'Superfícies', tags: [], width: 2048, height: 2048 },
];

const CONVERSA_DA_FAMILIA = {
  contato: { nome: 'Família' },
  grupo: { nome: 'Família', membros: [{ nome: 'Mãe' }, { nome: 'Pai' }, { nome: 'Lia' }] },
  mensagens: [
    { de: 'Pai', texto: 'Boa noite, gente', hora: '22:10', data: 'Ontem' },
    { de: 'Mãe', texto: 'Alguém acordado?', hora: '02:01', data: 'Hoje' },
    { de: 'Mãe', tipo: 'audio', duracao: '0:47', hora: '02:03' },
    { de: 'Mãe', tipo: 'apagada', hora: '02:05' },
    { de: 'eu', texto: 'Mãe?', hora: '02:31', estado: 'enviada' },
  ],
};

test('tela_criar: conversa de grupo no celular rachado sai numa chamada, arquivada e registrada', async () => {
  const { ctx, chamar, docs, log } = criarContexto();
  ctx.catalogo = async () => [...CATALOGO, ...APARELHOS];
  const r = await chamar('atelie_tela_criar', { nome: 'Grupo da família, 2h', tipo: 'conversa', pele: 'tucano', tema: 'escuro', dados: CONVERSA_DA_FAMILIA, aparelho: 'celular-preto', efeitos: ['tela-rachada'] });
  assert.equal(r.aparelho, 'casa-aparelho-celular-grafite');
  assert.deepEqual(r.tela, { rotulo: 'Tela', tipo: 'conversa', pele: 'tucano', tema: 'escuro' });
  assert.equal(log.pistas.length, 1);
  const salvo = docs.get(r.id);
  const kinds = salvo.layers.map(l => l.name);
  assert.deepEqual(kinds, ['Mesa', 'Tela', 'Aparelho', 'Tela rachada']);
  const tela = salvo.layers.find(l => l.kind === 'tela');
  assert.equal(tela.width, 512);
  assert.equal(tela.height, 1128);
  assert.equal(tela.tela.dados.mensagens[2].duracao, '0:47');
  assert.deepEqual(salvo.fields, [{ layerId: tela.id, label: 'Tela' }]);
  assert.equal(salvo.layers.find(l => l.kind === 'effect').effect.params.raio, 70);
});

test('tela_criar: sem aparelho, a página é a tela; foto-de-tela cobre a página', async () => {
  const { chamar, docs } = criarContexto();
  const r = await chamar('atelie_tela_criar', { nome: 'Print', tipo: 'terminal', dados: { linhas: ['C:\\> dir'] }, efeitos: ['foto-de-tela'] });
  const salvo = docs.get(r.id);
  assert.deepEqual([salvo.page.width, salvo.page.height], [1400, 1040]);
  assert.equal(salvo.layers.at(-1).effect.type, 'foto-de-tela');
  assert.equal(salvo.layers.at(-1).width, 1400);
});

test('tela_criar: dados inválidos dão erro legível com a mensagem e o campo, sem arquivar', async () => {
  const { ferramentas, log } = criarContexto();
  const dados = { contato: { nome: 'Rita' }, mensagens: [{ de: 'Rita', texto: 'oi', hora: '10:00' }, { de: 'eu', texto: 'oi', hora: '10:01' }, { de: 'eu', texto: 'e aí', hora: '10:02', estado: 'visto' }] };
  await assert.rejects(() => ferramentas.atelie_tela_criar.executar({ nome: 'X', tipo: 'conversa', dados }), /Mensagem 3, campo estado: Valor inválido.*Campos de conversa:/);
  await assert.rejects(() => ferramentas.atelie_tela_criar.executar({ nome: 'X', tipo: 'conversa', dados: { mensagens: [{ de: 'a', texto: 'x', hora: '25:00' }] } }), /Mensagem 1, campo hora/);
  await assert.rejects(() => ferramentas.atelie_tela_criar.executar({ nome: 'X', tipo: 'conversa', dados: {}, aparelho: 'torradeira' }), /Não há o aparelho "torradeira"/);
  await assert.rejects(() => ferramentas.atelie_tela_criar.executar({ nome: 'X', tipo: 'conversa', dados: {}, efeitos: ['fumaça'] }), /Efeito "fumaça"/);
  assert.equal(log.arquivados, 0);
});

test('documento_ler devolve as telas; documento_editar troca os dados por rótulo, com validação', async () => {
  const { chamar, ferramentas } = criarContexto();
  const { id } = await chamar('atelie_tela_criar', { nome: 'Chat', tipo: 'conversa', dados: CONVERSA_DA_FAMILIA });
  const lido = await chamar('atelie_documento_ler', { id });
  assert.equal(lido.telas.length, 1);
  assert.equal(lido.telas[0].rotulo, 'Tela');
  assert.equal(lido.telas[0].dados.mensagens.length, 5);
  const novos = { ...CONVERSA_DA_FAMILIA, mensagens: [...CONVERSA_DA_FAMILIA.mensagens, { de: 'Lia', texto: 'quem apagou?', hora: '02:40' }] };
  const r = await chamar('atelie_documento_editar', { id, telas: { tela: novos } });
  assert.equal(r.revisao, 2);
  assert.equal((await chamar('atelie_documento_ler', { id })).telas[0].dados.mensagens.length, 6);
  await assert.rejects(() => ferramentas.atelie_documento_editar.executar({ id, telas: { Tela: { mensagens: [{ de: 'eu', hora: '10:00', tipo: 'audio' }] } } }), /Tela "Tela": Mensagem 1, campo duracao/);
  const ignorado = await ferramentas.atelie_documento_editar.executar({ id, telas: { Outra: {} } }).catch(e => e);
  assert.match(ignorado.message, /Nenhum campo bateu: Outra/);
});

test('campos de trecho de tela (T10): listados como texto, preenchidos pela ponte, erro legível', async () => {
  const { telaLayer } = await import('../src/domain/handouts.js');
  const { camposDoDocumento } = await import('../src/ponte.js');
  let h = createHandout({ name: 'Conversa' });
  const t = telaLayer({ tela: { tipo: 'conversa', dados: { contato: { nome: 'Duda' }, mensagens: [{ de: 'Duda', texto: 'oi', hora: '23:41' }] } } });
  h.layers.push(t);
  h.fields = [{ layerId: t.id, label: 'Contato', caminho: 'contato.nome' }, { layerId: t.id, label: 'Mensagens', caminho: 'mensagens' }];
  assert.deepEqual(camposDoDocumento(h).map(c => [c.rotulo, c.texto]), [['Contato', 'Duda'], ['Mensagens', '23:41 Duda: oi']]);
  const { handout, ignorados } = aplicarPedido(h, { campos: { contato: 'Rita', Mensagens: '03:12 Rita: olha pela janela\n03:13 eu: ???' } });
  assert.deepEqual(ignorados, []);
  const dados = handout.layers.at(-1).tela.dados;
  assert.equal(dados.contato.nome, 'Rita');
  assert.deepEqual(dados.mensagens.map(m => [m.de, m.texto]), [['Rita', 'olha pela janela'], ['eu', '???']]);
  assert.throws(() => aplicarPedido(h, { campos: { Mensagens: '25:00 Rita: oi' } }), /Campo "Mensagens": Mensagem 1, campo hora/);
});

// ── Fase 1: documento_remover e controle granular de camadas ─────────────────

test('documento_remover: apaga o documento, limpa registro de criados e sincroniza pista na Mesa', async () => {
  const { chamar, docs, log, ctx } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Rascunho Falho' });
  assert.equal(ctx.criados.tem(criado.id), true);

  const r = await chamar('atelie_documento_remover', { id: criado.id });
  assert.deepEqual(r, { removido: true, id: criado.id, nome: 'Rascunho Falho', pista: 'removida da campanha ativa' });
  assert.equal(docs.has(criado.id), false);
  assert.deepEqual(log.removidos, [criado.id]);
  assert.deepEqual(log.pistasRemovidas, [criado.id]);
  assert.equal(ctx.criados.tem(criado.id), false);

  await assert.rejects(chamar('atelie_documento_remover', { id: criado.id }), /atelie_documentos_listar/);
});

test('documento_remover: repetir com o documento na lixeira não é erro; as outras ferramentas dizem que está na lixeira', async () => {
  const { chamar, ctx, log } = criarContexto();
  const lixeira = new Map();
  ctx.naLixeira = async id => lixeira.get(id) ?? null;
  const removerAntes = ctx.removerDocumento;
  ctx.removerDocumento = async id => { lixeira.set(id, { id, name: 'Rascunho', deletedAt: '2026-12-02T00:00:00Z' }); await removerAntes(id); };
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Rascunho' });
  await chamar('atelie_documento_remover', { id: criado.id });
  assert.deepEqual(await chamar('atelie_documento_remover', { id: criado.id }), { removido: true, id: criado.id, nome: 'Rascunho', jaEstavaNaLixeira: true });
  assert.deepEqual(log.removidos, [criado.id]);
  await assert.rejects(chamar('atelie_documento_ler', { id: criado.id }), /"Rascunho".*está na lixeira/);
  await assert.rejects(chamar('atelie_documento_remover', { id: 'nunca-existiu' }), /Não há documento com id "nunca-existiu"/);
});

test('documento_remover: informa quando a pista pertence a outro app (ref desvinculada)', async () => {
  const { chamar } = criarContexto({ pistaRemovida: { removida: false, refDesvinculada: true, entidadeId: 'e-mesa', motivo: 'entidade criada por mesa' } });
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Anexo' });
  const r = await chamar('atelie_documento_remover', { id: criado.id });
  assert.equal(r.removido, true);
  assert.match(r.pista, /ref desvinculada.*entidade criada por mesa/);
});

test('camadas_listar: devolve pagina, total e todas as camadas com origem classificada', async () => {
  const { chamar } = criarContexto();
  const criado = await chamar('atelie_documento_criar', {
    modelo: 'tpl-carta',
    nome: 'Carta completa',
    campos: { Corpo: 'Encontre às 22h.' },
    acabamento: { envelhecimento: 'usado' },
    anotacoes: [{ texto: 'mentira!', onde: 'margem-dir' }],
  });
  await chamar('atelie_camadas_acrescentar', { id: criado.id, camadas: [{ tipo: 'carimbo', texto: 'ARQUIVO', onde: 'rodape' }] });

  const r = await chamar('atelie_camadas_listar', { id: criado.id });
  assert.equal(r.id, criado.id);
  assert.equal(r.nome, 'Carta completa');
  assert.deepEqual(r.pagina, { largura: 900, altura: 700 });
  assert.equal(r.total, r.camadas.length);
  assert.equal(r.camadas[0].indice, 0);
  assert.equal(r.camadas[0].origem, 'papel');
  assert.ok(r.camadas.some(c => c.nome === 'Corpo' && c.origem === 'campo'));
  assert.ok(r.camadas.some(c => c.origem === 'acabamento'));
  assert.ok(r.camadas.some(c => c.origem === 'anotacao'));
  assert.ok(r.camadas.some(c => c.nome === 'Carimbo: ARQUIVO' && c.origem === 'camada'));
  for (const c of r.camadas) {
    assert.equal(typeof c.layerId, 'string');
    assert.equal(typeof c.x, 'number');
    assert.equal(typeof c.y, 'number');
    assert.equal(typeof c.largura, 'number');
    assert.equal(typeof c.altura, 'number');
    assert.equal(typeof c.rotacao, 'number');
    assert.equal(typeof c.opacidade, 'number');
    assert.equal(typeof c.blend, 'string');
    assert.equal(typeof c.visivel, 'boolean');
    assert.equal(typeof c.luz, 'string');
  }
});

test('camadas_editar: ajusta px, *Rel, rotação, opacidade, blend, visibilidade, nome, ordem e suporta ver: true', async () => {
  const { chamar, ferramentas, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Ajustável' });
  const lista = await chamar('atelie_camadas_listar', { id: criado.id });
  const dest = lista.camadas.find(c => c.nome === 'Destinatário');
  const corpo = lista.camadas.find(c => c.nome === 'Corpo');

  const res = await ferramentas.atelie_camadas_editar.executar({
    id: criado.id,
    alteracoes: [
      { layerId: dest.layerId, nome: 'Cabeçalho', xRel: 0.1, yRel: 0.2, larguraRel: 0.5, alturaRel: 0.1, rotacao: -6, opacidade: 0.85, blend: 'multiply', visivel: false },
      { layerId: corpo.layerId, x: 40, y: 120, largura: 500, altura: 250, indice: 1 },
    ],
    ver: true,
  });
  assert.deepEqual(res.map(c => c.tipo), ['texto', 'imagem']);
  const dados = JSON.parse(res[0].texto);
  assert.equal(dados.revisao, 2);
  assert.equal(dados.alteradas.length, 2);

  const salvo = docs.get(criado.id);
  const destSalvo = salvo.layers.find(l => l.id === dest.layerId);
  assert.equal(destSalvo.name, 'Cabeçalho');
  assert.equal(destSalvo.x, 90);
  assert.equal(destSalvo.y, 140);
  assert.equal(destSalvo.width, 450);
  assert.equal(destSalvo.height, 70);
  assert.equal(destSalvo.rotation, -6);
  assert.equal(destSalvo.opacity, 0.85);
  assert.equal(destSalvo.blend, 'multiply');
  assert.equal(destSalvo.visible, false);

  const corpoIdx = salvo.layers.findIndex(l => l.id === corpo.layerId);
  assert.equal(corpoIdx, 1);
  assert.equal(salvo.layers[corpoIdx].x, 40);
  assert.equal(salvo.layers[corpoIdx].width, 500);

  // Erros legíveis sem alterar revisão
  await assert.rejects(chamar('atelie_camadas_editar', { id: criado.id, alteracoes: [{ layerId: 'inexistente', x: 10 }] }), /atelie_camadas_listar/);
  await assert.rejects(chamar('atelie_camadas_editar', { id: criado.id, alteracoes: [{ layerId: dest.layerId, x: 10, xRel: 0.1 }] }), /não ambos/);
  await assert.rejects(chamar('atelie_camadas_editar', { id: criado.id, alteracoes: [{ layerId: dest.layerId, blend: 'invalido' }] }), /blend/);
  await assert.rejects(chamar('atelie_camadas_editar', { id: criado.id, alteracoes: [{ layerId: dest.layerId }] }), /ao menos uma propriedade/);
  assert.equal(docs.get(criado.id).revision, 2);
});

test('camadas_remover: remove camadas, limpa doc.fields, suporta ver: true e rejeita layerId ausente', async () => {
  const { chamar, ferramentas, docs } = criarContexto();
  const criado = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Limpeza' });
  const antes = await chamar('atelie_camadas_listar', { id: criado.id });
  const dest = antes.camadas.find(c => c.nome === 'Destinatário');

  await assert.rejects(chamar('atelie_camadas_remover', { id: criado.id, layerIds: ['l-nao-existe'] }), /atelie_camadas_listar/);
  assert.equal(docs.get(criado.id).revision, 1);

  const res = await ferramentas.atelie_camadas_remover.executar({ id: criado.id, layerIds: [dest.layerId], ver: true });
  assert.deepEqual(res.map(c => c.tipo), ['texto', 'imagem']);
  const dados = JSON.parse(res[0].texto);
  assert.equal(dados.revisao, 2);
  assert.deepEqual(dados.removidas, [{ layerId: dest.layerId, nome: 'Destinatário' }]);
  assert.equal(dados.totalCamadas, antes.total - 1);

  const salvo = docs.get(criado.id);
  assert.equal(salvo.layers.some(l => l.id === dest.layerId), false);
  assert.equal(salvo.fields.some(f => f.layerId === dest.layerId), false);
});

// ── Fase 3: compor editorial rico e atelie_documento_verso ───────────────────

test('documento_compor: pagina-dupla e modo livre (itens + setas) com moldura e marcaDagua pela ponte', async () => {
  const base = criarContexto();
  base.ctx.catalogo = async () => [
    ...CATALOGO,
    { id: 'casa-papel-caderno-usado', kind: 'element', name: 'Caderno' },
    { id: 'casa-papel-oficio-creme-usado', kind: 'element', name: 'Papel' },
    { id: 'casa-moldura-vitoriana-1', kind: 'element', name: 'Moldura vitoriana', category: 'Molduras', width: 800, height: 600 },
    { id: 'casa-fita-crepe-curta', kind: 'element', name: 'Fita', category: 'Fitas', width: 240, height: 70 },
  ];

  const dupla = await base.chamar('atelie_documento_compor', {
    nome: 'Diário de Expedição',
    formato: 'pagina-dupla',
    capa: true,
    marcaDagua: 'ARQUIVO',
    esquerda: [{ tipo: 'titulo-circulado', texto: 'Dia 1' }, { tipo: 'paragrafos', texto: 'Anotação ==crítica==.' }],
    direita: [{ tipo: 'paragrafos', texto: 'Croqui e observações da sala.' }],
  });
  assert.equal(dupla.formato, 'pagina-dupla');
  assert.deepEqual(dupla.pagina, { largura: 2200, altura: 1560 });
  const docDupla = base.docs.get(dupla.id);
  assert.ok(docDupla.layers.some(l => l.name === 'Lombada (vinco)'));
  assert.ok(docDupla.layers.some(l => l.name === "Marca-d'água"));

  const livre = await base.chamar('atelie_documento_compor', {
    nome: 'Colagem da Mesa',
    moldura: 'vitoriana',
    itens: [
      { id: 'a', tipo: 'foto', imagem: 'casa-foto-retrato-x', x: 0.1, y: 0.12, largura: 0.3, moldura: 'polaroide', presa: 'fita' },
      { id: 'b', tipo: 'nota', texto: 'Quem é ((esse))?', x: 0.55, y: 0.2, largura: 0.32, fundo: '#f4e8b8' },
    ],
    setas: [{ de: 'b', para: 'a', cor: 'vermelho' }],
  });
  const docLivre = base.docs.get(livre.id);
  assert.ok(docLivre.layers.some(l => l.name === 'Moldura' && l.image.src.library === 'casa-moldura-vitoriana-1'));
  assert.ok(docLivre.layers.some(l => l.name === 'Seta 1'));
});

test('documento_verso: cria verso via blocos, via modelo e no papel da frente, substitui verso e permite ver lado verso', async () => {
  const base = criarContexto();
  base.ctx.catalogo = async () => [
    ...CATALOGO,
    { id: 'casa-papel-oficio-creme-usado', kind: 'element', name: 'Papel' },
  ];

  // 1) Cria a frente
  const frente = await base.chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Carta da Estrada' });

  // 2) Verso composto via blocos + textoUV + ver: true (usando fallback sem definirVerso)
  const res1 = await base.ferramentas.atelie_documento_verso.executar({
    id: frente.id,
    blocos: [{ tipo: 'paragrafos', texto: 'Nota secreta no verso com ==pista==.' }],
    textoUV: 'Coordenadas 23S 46W',
    anotacoes: [{ texto: 'não mostrar!', onde: 'margem-dir' }],
    ver: true,
  });
  assert.deepEqual(res1.map(c => c.tipo), ['texto', 'imagem']);
  const v1 = JSON.parse(res1[0].texto);
  assert.equal(v1.id, frente.id);
  assert.equal(v1.substituido, false);
  assert.equal(v1.nome, 'Carta da Estrada (verso)');

  const frenteDoc1 = base.docs.get(frente.id);
  const versoDoc1 = base.docs.get(v1.versoId);
  assert.deepEqual(frenteDoc1.back, { handoutId: v1.versoId });
  assert.deepEqual(versoDoc1.back, { handoutId: frente.id });
  assert.ok(versoDoc1.layers.some(l => l.light === 'uv' && l.text.content === 'Coordenadas 23S 46W'));

  // atelie_documento_ver { lado: 'verso' } funciona com o vínculo criado
  const vistaVerso = await base.ferramentas.atelie_documento_ver.executar({ id: frente.id, lado: 'verso' });
  assert.equal(vistaVerso[0].tipo, 'imagem');
  assert.equal(base.log.assados.at(-1).id, v1.versoId);

  // 3) Substitui o verso usando modelo + campos (desvincula o verso antigo)
  const v2 = await base.chamar('atelie_documento_verso', {
    id: frente.id,
    modelo: 'tpl-carta',
    campos: { Corpo: 'Verso substituído via modelo' },
    acabamento: { envelhecimento: 'usado' },
  });
  assert.equal(v2.substituido, true);
  assert.notEqual(v2.versoId, v1.versoId);
  assert.deepEqual(base.docs.get(frente.id).back, { handoutId: v2.versoId });
  assert.deepEqual(base.docs.get(v2.versoId).back, { handoutId: frente.id });
  assert.equal(base.docs.get(v1.versoId).back, null, 'verso anterior foi desvinculado');
  assert.equal(base.docs.get(v2.versoId).layers.find(l => l.name === 'Corpo').text.content, 'Verso substituído via modelo');

  // 4) Verso usando ctx.definirVerso no papel da frente (sem modelo nem blocos, só textoUV)
  let chamouDefinirVerso = false;
  base.ctx.definirVerso = async (fId, backDoc) => {
    chamouDefinirVerso = true;
    const savedBack = { ...structuredClone(backDoc), revision: 1 };
    base.docs.set(savedBack.id, savedBack);
    const f = { ...structuredClone(base.docs.get(fId)), back: { handoutId: savedBack.id }, revision: base.docs.get(fId).revision + 1 };
    base.docs.set(fId, f);
    return { frente: f, verso: savedBack };
  };
  const v3 = await base.chamar('atelie_documento_verso', { id: frente.id, textoUV: 'Só luz negra' });
  assert.equal(chamouDefinirVerso, true);
  assert.equal(v3.substituido, true);
  assert.deepEqual(base.docs.get(frente.id).back, { handoutId: v3.versoId });
  assert.ok(base.docs.get(v3.versoId).layers.some(l => l.light === 'uv' && l.text.content === 'Só luz negra'));

  // 5) Erro legível ao misturar modelo e blocos
  await assert.rejects(
    base.chamar('atelie_documento_verso', { id: frente.id, modelo: 'tpl-carta', blocos: [{ tipo: 'titulo', texto: 'X' }] }),
    /não ambos/,
  );
});

test('desenho_acrescentar: desenha SVG sanitizado como tinta, traços de pincel e bloqueia XSS', async () => {
  const { chamar, ferramentas, docs, log } = criarContexto();
  const c = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Tábua do Eclipse' });

  // 1) SVG sanitizado com estilo sepia + tremor + ver: true
  const resSvg = await ferramentas.atelie_desenho_acrescentar.executar({
    id: c.id,
    tipo: 'svg',
    svg: '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="70" fill="none" stroke="#000" stroke-width="4"/></svg>',
    estilo: 'sepia',
    tremor: true,
    onde: 'centro',
    tamanho: 'medio',
    nome: 'Diagrama do eclipse',
    ver: true,
  });
  assert.deepEqual(resSvg.map(x => x.tipo), ['texto', 'imagem']);
  const rSvg = JSON.parse(resSvg[0].texto);
  assert.equal(rSvg.tipo, 'svg');
  assert.equal(rSvg.estilo, 'sepia');
  assert.ok(rSvg.layerId);
  assert.equal(log.svgs.length, 1);
  assert.match(log.svgs[0].svg, /hand-ink/);
  const camadaSvg = docs.get(c.id).layers.find(l => l.id === rSvg.layerId);
  assert.equal(camadaSvg.blend, 'multiply');
  assert.equal(camadaSvg.image.filter.removeLightBg, true);

  // 2) SVG malicioso é rejeitado
  await assert.rejects(
    chamar('atelie_desenho_acrescentar', {
      id: c.id,
      tipo: 'svg',
      svg: '<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>',
    }),
    /proibida|script/i,
  );

  // 3) Traços de pincel (círculo + contagem + seta em UV)
  const rTracos = await chamar('atelie_desenho_acrescentar', {
    id: c.id,
    tipo: 'tracos',
    tracos: [
      { tipo: 'circulo', centro: [0.5, 0.5], raioX: 0.12, ponta: 'pencil', cor: 'vermelho' },
      { tipo: 'contagem', x: 0.2, y: 0.7, quantidade: 7, ponta: 'chalk', cor: 'carvao' },
      { tipo: 'seta', de: [0.2, 0.2], para: [0.5, 0.5], luz: 'uv' },
    ],
    semente: 7,
  });
  assert.equal(rTracos.tipo, 'tracos');
  assert.equal(rTracos.ids.length, 3);
  const doc = docs.get(c.id);
  assert.ok(doc.layers.some(l => l.id === rTracos.ids[2] && l.light === 'uv'));
});

test('imagem_receber evoluído: aceita novaCamada com tintaNoPapel e substituição por layerId', async () => {
  const { chamar, docs } = criarContexto();
  const c = await chamar('atelie_documento_criar', { modelo: 'tpl-carta', nome: 'Mapa de Yusuf' });
  const pngBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 2, 0, 0, 0, 1, 0]).toString('base64');

  const r1 = await chamar('atelie_imagem_receber', {
    id: c.id,
    novaCamada: true,
    imagem: pngBase64,
    tipo: 'image/png',
    tintaNoPapel: true,
    onde: 'centro',
    tamanho: 'grande',
    nome: 'Mapa do cânion',
  });
  assert.equal(r1.definido, true);
  assert.ok(r1.layerId);
  const camada1 = docs.get(c.id).layers.find(l => l.id === r1.layerId);
  assert.equal(camada1.blend, 'multiply');
  assert.equal(camada1.image.filter.removeLightBg, true);
  const upload1 = camada1.image.src.upload;

  // Recriação/substituição da mesma camada via layerId
  const r2 = await chamar('atelie_imagem_receber', {
    id: c.id,
    layerId: r1.layerId,
    imagem: pngBase64,
    tipo: 'image/png',
    tintaNoPapel: false,
  });
  assert.equal(r2.definido, true);
  assert.equal(r2.layerId, r1.layerId);
  const camada2 = docs.get(c.id).layers.find(l => l.id === r1.layerId);
  assert.notEqual(camada2.image.src.upload, upload1);
  assert.equal(camada2.blend, 'normal');
  assert.equal(camada2.image.filter.removeLightBg, false);
});
