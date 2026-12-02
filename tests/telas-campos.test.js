import test from 'node:test';
import assert from 'node:assert/strict';
import { textoDoCampo, telaComCampo, descritorDoCaminho, chaveDoCampo, campoDeImagem } from '../src/domain/telas/campos.js';
import { createHandout, telaLayer, fillFields, setField, validateHandout } from '../src/domain/handouts.js';
import { normalizarTela } from '../src/domain/telas/esquema.js';
import { diagramarTela } from '../src/domain/telas/diagramar.js';
import { areaDaTela, encaixarTela } from '../src/domain/telas/encaixar.js';

const conversa = normalizarTela({ tipo: 'conversa', dados: { contato: { nome: 'Rita' }, mensagens: [{ de: 'Rita', texto: 'oi', hora: '10:00' }] } });

test('descritor do caminho segue o esquema do tipo', () => {
  assert.equal(descritorDoCaminho('conversa', 'contato.nome').t, 'texto');
  assert.equal(descritorDoCaminho('email-leitura', 'anexos[0].nome').t, 'texto');
  assert.equal(descritorDoCaminho('conversa', 'contato.idade'), null);
  assert.equal(descritorDoCaminho('conversa', 'contato..nome'), null);
});

test('ler e escrever trechos: texto, lista por vírgula, linhas, roteiro, número e imagem', () => {
  assert.equal(textoDoCampo(conversa, 'contato.nome'), 'Rita');
  assert.equal(telaComCampo(conversa, 'contato.nome', 'Duda').dados.contato.nome, 'Duda');
  assert.equal(textoDoCampo(conversa, 'mensagens'), '10:00 Rita: oi');
  assert.equal(telaComCampo(conversa, 'mensagens', '10:00 Rita: oi\n10:02 eu: [áudio 0:47]').dados.mensagens[1].duracao, '0:47');
  const email = normalizarTela({ tipo: 'email-leitura', dados: {} });
  const e2 = telaComCampo(email, 'para', 'a@x.com, b@x.com');
  assert.deepEqual(e2.dados.para, ['a@x.com', 'b@x.com']);
  assert.equal(textoDoCampo(e2, 'para'), 'a@x.com, b@x.com');
  assert.equal(telaComCampo(email, 'anexos[0].nome', 'laudo.pdf').dados.anexos[0].nome, 'laudo.pdf');
  const term = telaComCampo(normalizarTela({ tipo: 'terminal', dados: {} }), 'linhas', 'a\n\nb');
  assert.deepEqual(term.dados.linhas, ['a', '', 'b']);
  const post = normalizarTela({ tipo: 'post', dados: {} });
  assert.equal(telaComCampo(post, 'curtidas', '1.284').dados.curtidas, 1284);
  assert.ok(campoDeImagem(post, 'imagem'));
  assert.deepEqual(telaComCampo(post, 'imagem', { library: 'casa-foto-x' }).dados.imagem, { library: 'casa-foto-x' });
  const sms = telaComCampo(normalizarTela({ tipo: 'sms-retro', dados: {} }), 'mensagens', '03:02 ODETE: NAO VOLTA\nSE OUVIR O SINO');
  assert.deepEqual(sms.dados.mensagens, [{ de: 'ODETE', texto: 'NAO VOLTA', hora: '03:02' }, { de: 'ODETE', texto: 'SE OUVIR O SINO', hora: '03:03' }]);
});

test('valor inválido lança com o caminho; roteiro com linha ruim também', () => {
  const bloqueio = normalizarTela({ tipo: 'bloqueio', dados: {} });
  assert.throws(() => telaComCampo(bloqueio, 'hora', '25:00'), e => e.caminho === 'dados.hora');
  assert.throws(() => telaComCampo(conversa, 'mensagens', 'sem dois pontos'), /Linha 1/);
  assert.throws(() => telaComCampo(conversa, 'nada', 'x'), /não tem o campo/);
});

test('campos com caminho no documento: validação, fillFields e setField', () => {
  let h = createHandout({ name: 'X' });
  const t = telaLayer({ tela: conversa });
  h.layers.push(t);
  h.fields = [{ layerId: t.id, label: 'Contato', caminho: 'contato.nome' }, { layerId: t.id, label: 'Mensagens', caminho: 'mensagens' }];
  validateHandout(h);
  assert.throws(() => validateHandout({ ...h, fields: [{ layerId: t.id, label: 'X', caminho: 'contato.idade' }] }), /caminho/);
  const f = chaveDoCampo(h.fields[0]);
  assert.equal(f, `${t.id}#contato.nome`);
  h = fillFields(h, { [f]: 'Duda', [chaveDoCampo(h.fields[1])]: '10:00 Duda: oi' });
  assert.equal(h.layers.at(-1).tela.dados.contato.nome, 'Duda');
  const mesmo = fillFields(h, { [`${t.id}#mensagens`]: 'linha ruim' });
  assert.deepEqual(mesmo.layers.at(-1).tela, h.layers.at(-1).tela, 'valor inválido não muda nada');
  const comCampoInteiro = setField(h, t.id, 'Tela');
  assert.equal(comCampoInteiro.fields.length, 3);
  assert.equal(setField(comCampoInteiro, t.id, null).fields.length, 2, 'tirar o campo inteiro mantém os trechos');
});

test('área segura: a barra de status cresce até abaixo da ilha e recua nos cantos', () => {
  const medir = (s, px) => String(s).length * px * 0.5;
  const sem = diagramarTela(conversa, { x: 0, y: 0, w: 720, h: 1440 }, medir);
  const com = diagramarTela({ ...conversa, seguro: { topo: 100, lados: 40 } }, { x: 0, y: 0, w: 720, h: 1440 }, medir);
  const fundoDaBarra = r => r.primitivas.find(p => p.tipo === 'rect' && p.y === 0 && p.w === 720 && p.h < 200);
  assert.equal(fundoDaBarra(sem).h, 48);
  assert.equal(fundoDaBarra(com).h, 100);
  assert.throws(() => normalizarTela({ ...conversa, seguro: { topo: -1 } }), /seguro.topo/);
  const item = { id: 'cel', width: 600, height: 1220, meta: { tela: { x: 44, y: 46, w: 512, h: 1128, raio: 70, seguro: { topo: 76, lados: 30 } } } };
  const aparelho = { id: 'l-ap', kind: 'image', x: 0, y: 0, width: 300, height: 610, rotation: 0, image: {} };
  assert.deepEqual(areaDaTela(aparelho, item).seguro, { topo: 38, lados: 15 });
  const doc = { layers: [{ ...telaLayer({ tela: conversa }), id: 'l-t' }, aparelho] };
  const t = encaixarTela(doc, 'l-ap', item).layers[0].tela;
  assert.equal(t.escala, 0.36);
  assert.deepEqual(t.seguro, { topo: 105.56, lados: 41.67 });
});
