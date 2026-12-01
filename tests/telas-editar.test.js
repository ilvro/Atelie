import test from 'node:test';
import assert from 'node:assert/strict';
import {
  somarMinutos, remetentesDe, alternarRemetente, maisUmaMensagem, moverItem, trocarTipoDaMensagem,
  erroLegivel, validarTela, roteiroDaConversa, conversaDoRoteiro, telasDoDocumento, tamanhoDaTela,
  acharAparelho, montarDocumentoDeTela, resumoDoEsquema,
} from '../src/domain/telas/editar.js';
import { validateHandout } from '../src/domain/handouts.js';
import { TELA_LIMITES } from '../src/domain/telas/esquema.js';

const DOIS = { contato: { nome: 'Rita' }, mensagens: [{ de: 'Rita', texto: 'oi', hora: '23:59' }, { de: 'eu', texto: 'oi', hora: '23:59', estado: 'lida' }] };
const GRUPO = { contato: { nome: 'Família' }, grupo: { nome: 'Família', membros: [{ nome: 'Mãe' }, { nome: 'Pai' }] }, mensagens: [] };
const APARELHO = { id: 'casa-aparelho-celular-grafite', width: 600, height: 1220, meta: { tela: { x: 44, y: 46, w: 512, h: 1128, raio: 70 } } };
const NOTEBOOK = { id: 'casa-aparelho-notebook', width: 1400, height: 1000, meta: { tela: { x: 206, y: 58, w: 988, h: 592, raio: 4 } } };

test('somarMinutos dá a volta na meia-noite e aceita segundos', () => {
  assert.equal(somarMinutos('23:59', 2), '00:01');
  assert.equal(somarMinutos('02:03:10', 2), '02:05');
  assert.equal(somarMinutos('x', 2), '12:00');
});

test('remetentes: eu e o contato; no grupo, os membros', () => {
  assert.deepEqual(remetentesDe(DOIS), ['eu', 'Rita']);
  assert.deepEqual(remetentesDe(GRUPO), ['eu', 'Mãe', 'Pai']);
});

test('alternar remetente: eu ↔ contato, e o eu ganha estado', () => {
  const d = alternarRemetente(DOIS, 0);
  assert.equal(d.mensagens[0].de, 'eu');
  assert.equal(d.mensagens[0].estado, 'enviada');
  const volta = alternarRemetente(d, 0);
  assert.equal(volta.mensagens[0].de, 'Rita');
  assert.equal(volta.mensagens[0].estado, undefined);
});

test('mais uma mensagem: hora +2 min e o remetente alterna', () => {
  const d = maisUmaMensagem(DOIS);
  assert.deepEqual(d.mensagens.at(-1), { de: 'Rita', texto: 'Nova mensagem', hora: '00:01' });
  assert.equal(maisUmaMensagem({ contato: { nome: 'Rita' }, mensagens: [] }).mensagens[0].hora, '12:00');
  const cheia = { ...DOIS, mensagens: Array.from({ length: TELA_LIMITES.mensagens }, () => DOIS.mensagens[0]) };
  assert.throws(() => maisUmaMensagem(cheia), /máximo de 80/);
  validarTela({ tipo: 'conversa', dados: d });
});

test('mover e trocar o tipo completam o que falta', () => {
  assert.deepEqual(moverItem([1, 2, 3], 2, 0), [3, 1, 2]);
  const audio = trocarTipoDaMensagem(DOIS, 0, 'audio');
  assert.equal(audio.mensagens[0].duracao, '0:15');
  validarTela({ tipo: 'conversa', dados: audio });
  const texto = trocarTipoDaMensagem({ mensagens: [{ de: 'a', tipo: 'apagada', hora: '10:00' }] }, 0, 'texto');
  assert.equal(texto.mensagens[0].texto, 'Mensagem');
});

test('erro legível: qual mensagem e qual campo', () => {
  assert.equal(erroLegivel('dados.mensagens[3].estado', 'Valor inválido.'), 'Mensagem 4, campo estado: Valor inválido.');
  assert.equal(erroLegivel('dados.grupo.membros[0].cor', 'Cor inválida.'), 'Grupo, membro 1, campo cor: Cor inválida.');
  assert.equal(erroLegivel('pele', 'Pele inválida.'), 'Campo pele: Pele inválida.');
  assert.equal(erroLegivel('', 'A tela deve ser um objeto.'), 'A tela deve ser um objeto.');
  assert.throws(() => validarTela({ tipo: 'conversa', dados: { mensagens: [{ de: 'eu', hora: '9h' }] } }), /Mensagem 1, campo hora/);
});

test('roteiro: ida e volta preservando o que o roteiro não mostra', () => {
  const dados = {
    contato: { nome: 'Rita' },
    mensagens: [
      { de: 'Rita', texto: 'linha 1\nlinha 2', hora: '23:41', data: 'Ontem' },
      { de: 'eu', texto: 'ok', hora: '23:52', estado: 'entregue', data: 'Ontem' },
      { de: 'sistema', tipo: 'sistema', texto: 'Rita saiu', data: 'Hoje' },
      { de: 'Rita', tipo: 'audio', duracao: '0:47', hora: '02:04', data: 'Hoje' },
    ],
  };
  const texto = roteiroDaConversa(dados);
  assert.equal(texto, '== Ontem ==\n23:41 Rita: linha 1 ⏎ linha 2\n23:52 eu: ok\n== Hoje ==\n-- Rita saiu\n02:04 Rita: [áudio 0:47]');
  const { dados: volta, erros } = conversaDoRoteiro(texto, dados);
  assert.deepEqual(erros, []);
  assert.deepEqual(volta.mensagens, dados.mensagens);
  const novo = conversaDoRoteiro(`${texto}\n02:05 eu: [apagada]\nlixo sem dois pontos`, dados);
  assert.equal(novo.dados.mensagens.at(-1).tipo, 'apagada');
  assert.equal(novo.dados.mensagens.at(-1).estado, 'lida');
  assert.deepEqual(novo.erros.map(e => e.linha), [8]);
});

test('tamanho natural: celular, desktop pelo formato e tipos largos', () => {
  assert.deepEqual(tamanhoDaTela('conversa'), { width: 720, height: 1440 });
  assert.deepEqual(tamanhoDaTela('email-leitura', { formato: 'desktop' }), { width: 1600, height: 1000 });
  assert.deepEqual(tamanhoDaTela('terminal'), { width: 1400, height: 1040 });
  assert.deepEqual(tamanhoDaTela('pager'), { width: 720, height: 272 });
});

test('achar aparelho por id, nome curto ou apelido', () => {
  assert.equal(acharAparelho([APARELHO], 'celular-preto').id, APARELHO.id);
  assert.equal(acharAparelho([APARELHO], 'celular-grafite').id, APARELHO.id);
  assert.equal(acharAparelho([APARELHO], 'casa-aparelho-celular-grafite').id, APARELHO.id);
  assert.throws(() => acharAparelho([APARELHO], 'fax'), /Não há o aparelho "fax". Use celular-grafite/);
});

test('montar: no aparelho, a tela encaixa na janela e a escala acompanha; no notebook, a tela nasce larga', () => {
  const h = montarDocumentoDeTela({ nome: 'X', dados: DOIS, aparelho: APARELHO, efeitos: ['tela-rachada', 'foto-de-tela'], semente: 3 });
  validateHandout(h);
  const tela = h.layers.find(l => l.kind === 'tela');
  assert.equal(tela.tela.escala, 0.71);
  assert.equal(h.layers[0].name, 'Mesa');
  assert.deepEqual(h.layers.map(l => l.name).slice(-2), ['Tela rachada', 'Foto da tela']);
  assert.deepEqual(telasDoDocumento(h).map(t => t.rotulo), ['Tela']);
  const nb = montarDocumentoDeTela({ nome: 'Y', tipo: 'email-leitura', dados: {}, aparelho: NOTEBOOK, fundo: 'nenhum' });
  validateHandout(nb);
  assert.equal(nb.page.background, '#00000000');
  assert.equal(nb.layers.find(l => l.kind === 'tela').tela.escala, Math.round((988 / 1600) * 100) / 100);
  assert.equal(nb.layers.find(l => l.kind === 'image').rotation, 0);
});

test('montar: a mesma semente dá o mesmo documento (menos os ids)', () => {
  const sem = h => JSON.stringify(h.layers.map(({ id, ...l }) => l));
  const a = montarDocumentoDeTela({ nome: 'X', dados: DOIS, aparelho: APARELHO, efeitos: ['tela-rachada'], semente: 9 });
  const b = montarDocumentoDeTela({ nome: 'X', dados: DOIS, aparelho: APARELHO, efeitos: ['tela-rachada'], semente: 9 });
  assert.equal(sem(a), sem(b));
});

test('resumo do esquema marca obrigatórios e escolhas', () => {
  const r = resumoDoEsquema('conversa');
  assert.match(r, /mensagens\[\{de\*/);
  assert.match(r, /estado:enviando\|enviada\|entregue\|lida/);
  assert.equal(resumoDoEsquema('nada'), '');
});
