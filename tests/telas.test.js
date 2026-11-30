import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHandout, validateHandout, telaLayer, setField, fillFields, libraryRefs, updateLayer,
} from '../src/domain/handouts.js';
import {
  TELA_TIPOS, TELA_ESQUEMAS, TELA_PELES, TELA_LIMITES, normalizarTela, erroTela, dadosPadrao,
} from '../src/domain/telas/index.js';
import { summaryOf } from '../src/editor/bake.js';
import { ValidationError } from '../src/domain/errors.js';

const comTela = tela => {
  const doc = createHandout({ name: 'Print' });
  const layer = telaLayer({ id: 'l-tela', tela });
  doc.layers.push(layer);
  return doc;
};

const msg = (over = {}) => ({ de: 'ele', texto: 'oi', hora: '02:14', ...over });

// Um exemplo válido e um inválido por tipo.
const EXEMPLOS = {
  conversa: [
    {
      contato: { nome: 'Mãe', status: 'visto por último às 03:12' },
      grupo: { nome: 'Família', membros: [{ nome: 'Mãe', cor: '#c2410c' }, { nome: 'Tio Beto' }] },
      mensagens: [
        msg({ de: 'Mãe', data: 'Ontem' }),
        msg({ de: 'eu', estado: 'lida', resposta: { de: 'Mãe', texto: 'oi' } }),
        { de: 'Tio Beto', tipo: 'audio', duracao: '0:47', hora: '02:15' },
        { de: 'Mãe', tipo: 'apagada', hora: '02:16' },
        { de: 'sistema', tipo: 'sistema', texto: 'Marcos saiu' },
        { de: 'ele', tipo: 'foto', imagem: { library: 'casa-foto-x' }, texto: 'olha isso', hora: '02:17' },
        { de: 'ele', tipo: 'link', link: { url: 'https://exemplo.test', titulo: 'Notícia' }, hora: '02:18' },
        { de: 'ele', tipo: 'chamada-perdida', hora: '02:19' },
        { de: 'ele', tipo: 'localizacao', texto: 'Rua das Flores, 12', hora: '02:20', encaminhada: 'frequente' },
        { de: 'ele', tipo: 'figurinha', hora: '02:21' },
      ],
      digitando: 'Mãe',
      naoLidas: 14,
    },
    { mensagens: [msg({ estado: 'visualizada' })] },
  ],
  'lista-conversas': [{ conversas: [{ nome: 'Ana', previa: 'cadê você?', hora: '03:10', naoLidas: 3, fixada: true }] }, { conversas: [{ previa: 'sem nome' }] }],
  'email-leitura': [
    { assunto: 'Re: o arquivo', de: { nome: 'R. Prado', endereco: 'rprado@exemplo.test' }, para: ['eu@exemplo.test'], corpo: '> citado\nresposta', anexos: [{ nome: 'ata.pdf', tamanho: '2 MB', imagem: { library: 'casa-foto-x' } }], externo: true, rotulo: 'phishing', estrela: true, formato: 'desktop', corrente: [{ de: { nome: 'Ana' }, data: 'ontem', corpo: 'oi', encaminhada: true }], impressao: { data: '15/03/1999', pagina: '1/3' } },
    { de: { nome: 'X' }, corrente: [{ corpo: 'sem remetente', de: null }], formato: 'tablet' },
  ],
  'email-caixa': [{ emails: [{ de: 'Banco', assunto: 'Aviso', lido: false, estrela: true }], pastas: [{ nome: 'Spam', contagem: 4 }], total: 2318, formato: 'celular' }, { emails: [{ de: 'Banco', assunto: 'x' }], formato: 'relogio' }],
  bloqueio: [{ hora: '03:12', bateria: 3, chamadasPerdidas: 14, notificacoes: [{ app: 'Tucano', texto: 'não conta pra ninguém' }] }, { bateria: 140 }],
  chamadas: [{ chamadas: [{ nome: 'Desconhecido', hora: '02:58', tipo: 'perdida', vezes: 6 }, { numero: '+55 11 9...', hora: '03:01', duracao: '1:12' }] }, { chamadas: [{ hora: '02:58' }] }],
  post: [{ autor: { nome: 'Lia', usuario: '@lia' }, texto: 'última foto', curtidas: 12 }, { autor: { nome: 'Lia' }, curtidas: -1 }],
  perfil: [{ nome: 'Lia', seguidores: 300, fotos: [{ library: 'casa-foto-a' }, null] }, { fotos: [{ url: 'http://x' }] }],
  comentarios: [{ comentarios: [{ autor: 'anon', texto: 'eu vi ele lá' }] }, { comentarios: [{ autor: 'anon' }] }],
  'noticia-web': [{ veiculo: 'Gazeta Online', manchete: 'Corpo achado no rio', leiaTambem: ['Outra'], cookies: true }, { manchete: 7 }],
  forum: [{ topico: 'Alguém mais ouve?', posts: [{ autor: 'n3crom', texto: 'eu ouço', editado: 'editado pela última vez em 2004' }] }, { posts: [{ texto: 'sem autor' }] }],
  busca: [{ termo: 'como apagar sangue de madeira', resultados: [{ titulo: 'Dicas', url: 'x.test' }] }, { termo: 'x', resultados: new Array(21).fill({ titulo: 't' }) }],
  historico: [{ entradas: [{ hora: '03:02', titulo: 'Mapa', url: 'mapa.test' }] }, { entradas: [{ titulo: 'sem hora' }] }],
  localizacao: [{ lugares: [{ nome: 'Casa', chegada: '22:00' }, { nome: 'Galpão', modo: 'carro' }] }, { lugares: [{ nome: 'X', modo: 'helicoptero' }] }],
  galeria: [{ aviso: 'Excluídos recentemente: 29 dias', fotos: [{ imagem: null, apagada: true }, { video: '0:12' }] }, { fotos: [{ video: '12 segundos' }] }],
  'notas-app': [{ notas: [{ titulo: 'Senhas' }], aberta: { titulo: 'Senhas', texto: '1234' } }, { notas: [{ previa: 'sem título' }] }],
  comprovante: [{ banco: 'Banco Pátria', valor: 'R$ 4.800,00', para: { nome: 'J. S.', chave: '***.123.456-**' }, codigo: 'E1234' }, { valor: 4800 }],
  'sms-retro': [{ contato: 'MARCOS', mensagens: [{ de: 'ele', texto: 'TO CHEGANDO' }] }, { mensagens: [{ de: 'ele' }] }],
  pager: [{ mensagens: [{ texto: '911 LIGUE JA', hora: '04:00' }] }, { mensagens: new Array(21).fill({ texto: 'x' }) }],
  irc: [{ canal: '#ocultismo', linhas: [{ nick: 'Vex', texto: 'ele voltou' }, { tipo: 'sistema', texto: 'Vex saiu' }] }, { linhas: [{ texto: 'sem nick' }] }],
  terminal: [{ linhas: ['$ ls', '', 'segredo.txt'], fosforo: 'ambar' }, { fosforo: 'azul' }],
  'janela-retro': [{ titulo: 'Erro', tipo: 'arquivos', arquivos: [{ nome: 'DIARIO.TXT', corrompido: true }], botoes: ['OK'] }, { botoes: ['a', 'b', 'c', 'd', 'e'] }],
  cctv: [{ camera: 'CAM 03', hora: '03:12:45', gravando: true }, { hora: '25:00' }],
};

test('every tipo has a schema, a known default pele, and an example in this test', () => {
  assert.equal(TELA_TIPOS.length, 23);
  for (const tipo of TELA_TIPOS) {
    assert.ok(Object.hasOwn(TELA_PELES, TELA_ESQUEMAS[tipo].pele), `${tipo}: pele padrão desconhecida`);
    assert.ok(EXEMPLOS[tipo], `${tipo}: falta exemplo no teste`);
  }
});

for (const tipo of Object.keys(EXEMPLOS)) {
  const [valido, invalido] = EXEMPLOS[tipo];
  test(`tela ${tipo}: valid data validates; invalid data names the field`, () => {
    assert.doesNotThrow(() => validateHandout(comTela({ tipo, dados: valido })));
    assert.equal(erroTela({ tipo, dados: {} }), null, 'dados vazios usam os padrões');
    const problema = erroTela({ tipo, dados: invalido });
    assert.ok(problema, `${tipo}: inválido deveria falhar`);
    assert.match(problema.caminho, /^dados\./);
    const doc = createHandout();
    doc.layers.push({ ...telaLayer({ id: 'l-tela', tela: { tipo } }), tela: { tipo, dados: invalido } });
    assert.throws(() => validateHandout(doc), err => err instanceof ValidationError && err.path.startsWith('layers[1].tela.dados.'));
  });
}

test('defaults: telaLayer fills pele, tema, escala and the data of the tipo', () => {
  const l = telaLayer();
  assert.equal(l.kind, 'tela');
  assert.deepEqual({ tipo: l.tela.tipo, pele: l.tela.pele, tema: l.tela.tema, escala: l.tela.escala }, { tipo: 'conversa', pele: 'tucano', tema: 'claro', escala: 1 });
  assert.deepEqual(l.tela.dados.mensagens, []);
  assert.equal(l.tela.dados.separadores, 'auto');
  assert.equal(l.tela.dados.contato.nome, 'Contato');
  assert.equal(telaLayer({ tela: { tipo: 'email-leitura' } }).tela.pele, 'vila-mail');
  const n = normalizarTela({ tipo: 'conversa', dados: { mensagens: [msg()] } });
  assert.equal(n.dados.mensagens[0].tipo, 'texto');
  assert.equal(n.dados.mensagens[0].encaminhada, false);
  assert.equal(n.dados.mensagens[0].imagem, null);
  assert.deepEqual(dadosPadrao('cctv').hora, '03:12:45');
});

test('message rules per tipo, with readable errors', () => {
  const erro = m => erroTela({ tipo: 'conversa', dados: { mensagens: [msg(), m] } });
  assert.deepEqual(erro({ de: 'ele', texto: 'oi' }), { caminho: 'dados.mensagens[1].hora', motivo: 'Hora obrigatória (HH:MM).' });
  assert.equal(erro({ de: 'ele', hora: '02:00' }).caminho, 'dados.mensagens[1].texto');
  assert.equal(erro({ de: 'ele', tipo: 'audio', hora: '02:00' }).caminho, 'dados.mensagens[1].duracao');
  assert.equal(erro({ de: 'ele', tipo: 'audio', hora: '02:00', duracao: '47s' }).caminho, 'dados.mensagens[1].duracao');
  assert.equal(erro({ de: 'ele', tipo: 'link', hora: '02:00' }).caminho, 'dados.mensagens[1].link');
  assert.equal(erro({ de: 'ele', texto: 'x', hora: '24:10' }).caminho, 'dados.mensagens[1].hora');
  assert.equal(erro({ de: '', texto: 'x', hora: '02:00' }).caminho, 'dados.mensagens[1].de');
  assert.match(erro({ de: 'ele', texto: 'x', hora: '02:00', remetente: 'a' }).motivo, /Campo desconhecido/);
  assert.equal(erro({ de: 'ele', texto: 'x', hora: '02:00', imagem: 'foto.png' }).caminho, 'dados.mensagens[1].imagem');
  assert.equal(erro({ de: 'ele', texto: 'x', hora: '02:00', estado: 'lida' }), null);
});

test('limits: at most 80 messages, text length, escala, pele, tema and tipo', () => {
  const muitas = Array.from({ length: TELA_LIMITES.mensagens }, () => msg());
  assert.equal(erroTela({ tipo: 'conversa', dados: { mensagens: muitas } }), null);
  assert.match(erroTela({ tipo: 'conversa', dados: { mensagens: [...muitas, msg()] } }).motivo, /No máximo 80 itens/);
  assert.equal(erroTela({ tipo: 'conversa', dados: { mensagens: [msg({ texto: 'a'.repeat(TELA_LIMITES.texto + 1) })] } }).caminho, 'dados.mensagens[0].texto');
  assert.equal(erroTela({ tipo: 'conversa', escala: 9 }).caminho, 'escala');
  assert.equal(erroTela({ tipo: 'conversa', pele: 'whatsapp' }).caminho, 'pele');
  assert.equal(erroTela({ tipo: 'conversa', tema: 'sepia' }).caminho, 'tema');
  assert.equal(erroTela({ tipo: 'twitter' }).caminho, 'tipo');
  assert.equal(erroTela({ tipo: 'conversa', extra: 1 }).caminho, 'extra');
  assert.equal(erroTela({ tipo: 'conversa', dados: [] }).caminho, 'dados');
  assert.throws(() => telaLayer({ tela: { tipo: 'conversa', dados: { mensagens: [{ de: 'ele' }] } } }), /dados\.mensagens\[0\]\.hora/);
});

test('a tela layer can be a field, filled with an object, and its images are library refs', () => {
  let doc = comTela({ tipo: 'conversa', dados: { contato: { nome: 'Ana', avatar: { library: 'casa-retrato-1' } } } });
  doc = setField(doc, 'l-tela', 'Conversa');
  assert.doesNotThrow(() => validateHandout(doc));
  assert.deepEqual(libraryRefs(doc), ['casa-retrato-1']);

  const filled = fillFields(doc, { 'l-tela': { contato: { nome: 'Bruno' }, mensagens: [msg()] } });
  assert.equal(filled.layers[1].tela.dados.contato.nome, 'Bruno');
  assert.equal(filled.layers[1].tela.tipo, 'conversa');
  assert.doesNotThrow(() => validateHandout(filled));
  assert.throws(() => validateHandout(fillFields(doc, { 'l-tela': { mensagens: [{ de: 'ele', texto: 'x' }] } })), /mensagens\[0\]\.hora/);
  assert.equal(fillFields(doc, { 'l-tela': 'texto solto' }).layers[1].tela.dados.contato.nome, 'Ana', 'só objeto preenche a tela');

  const updated = updateLayer(doc, 'l-tela', { tela: { tema: 'escuro' } });
  assert.equal(updated.layers[1].tela.tema, 'escuro');
  assert.equal(updated.layers[1].tela.dados.contato.nome, 'Ana');
});

test('a tela layer must not carry other kind blocks, and passes the contract summary', () => {
  const doc = comTela({ tipo: 'post', dados: { autor: { nome: 'Lia' } } });
  validateHandout(doc);
  const summary = summaryOf(doc, 'http://127.0.0.1:5180');
  assert.equal(summary.id, doc.id);
  assert.equal(summary.hasUv, false);
  doc.layers[1].text = {};
  assert.throws(() => validateHandout(doc), /não deve conter bloco text/);
});
