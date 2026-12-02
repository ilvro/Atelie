import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { createApp } from '../../server/app.js';
import { projectDir } from '../../server/paths.js';
import { createHandout, telaLayer, setField } from '../../src/domain/handouts.js';

function documentoComConversa() {
  const doc = createHandout({ name: 'Grupo da família' });
  doc.page = { ...doc.page, width: 720, height: 1440, background: '#00000000' };
  const tela = telaLayer({
    id: 'l-tela', name: 'Tela', x: 0, y: 0,
    tela: {
      tipo: 'conversa', pele: 'tucano', tema: 'escuro',
      dados: {
        contato: { nome: 'Rita' },
        mensagens: [
          { de: 'Rita', texto: 'Você chegou bem?', hora: '23:41' },
          { de: 'eu', texto: 'Cheguei.', hora: '23:52', estado: 'lida' },
          { de: 'Rita', texto: 'NÃO venha.', hora: '02:16' },
        ],
      },
    },
  });
  doc.layers = [tela];
  return setField(doc, 'l-tela', 'Tela');
}

test('painel da tela: mensagens editadas, reordenadas e validadas; roteiro no Preencher', { timeout: 90_000 }, async (t) => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'atelie-tela-e2e-'));
  const app = await createApp({ dataDir, distDir: path.join(projectDir, 'dist') });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const browser = await chromium.launch({
    executablePath: process.env.TABLETOP_BROWSER_PATH || chromium.executablePath(),
    headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(async () => {
    await browser.close();
    await new Promise(r => server.close(r));
    await rm(dataDir, { recursive: true, force: true });
  });

  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?diagnostics`);
  await page.waitForFunction(() => !!window.__atelie?.editor?.state);
  await page.evaluate(doc => window.__atelie.editor.loadHandout(doc, { newTab: true }), documentoComConversa());
  await page.evaluate(() => window.__atelie.editor.state.select('l-tela'));
  await page.click('.inspector-tab[data-tab="properties"]');

  const mensagens = () => page.evaluate(() => window.__atelie.editor.state.handout.layers.find(l => l.id === 'l-tela').tela.dados.mensagens);
  await page.waitForSelector('.tela-msg');
  assert.equal(await page.locator('.tela-msg').count(), 3);

  // Mais uma mensagem: hora +2 min, remetente alterna.
  await page.click('[data-tela-acao="mais"]');
  let ms = await mensagens();
  assert.equal(ms.length, 4);
  assert.deepEqual([ms[3].de, ms[3].hora], ['eu', '02:18']);

  // Alternar remetente da primeira.
  await page.click('[data-tela-acao="alternar"][data-i="0"]');
  ms = await mensagens();
  assert.equal(ms[0].de, 'eu');
  assert.equal(ms[0].estado, 'enviada');

  // Tipo áudio completa a duração.
  await page.selectOption('select[data-field="tela:m.2.tipo"]', 'audio');
  ms = await mensagens();
  assert.equal(ms[2].tipo, 'audio');
  assert.equal(ms[2].duracao, '0:15');

  // Hora inválida não grava e mostra o erro; válida grava, sem perder o foco.
  const hora = page.locator('input[data-field="tela:m.1.hora"]');
  await hora.fill('25:00');
  await assert.doesNotReject(() => page.waitForSelector('.tela-erro:not([hidden])'));
  assert.match(await page.textContent('.tela-erro'), /Mensagem 2, campo hora/);
  assert.equal((await mensagens())[1].hora, '23:52');
  await hora.fill('23:55');
  assert.equal((await mensagens())[1].hora, '23:55');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.field), 'tela:m.1.hora');

  // Texto, com foco mantido durante a digitação.
  const texto = page.locator('textarea[data-field="tela:m.3.texto"]');
  await texto.fill('');
  await texto.type('Rita?');
  assert.equal((await mensagens())[3].texto, 'Rita?');

  // Excluir e subir.
  await page.click('[data-tela-acao="subir"][data-i="3"]');
  assert.equal((await mensagens())[2].texto, 'Rita?');
  await page.click('[data-tela-acao="excluir"][data-i="2"]');
  assert.equal((await mensagens()).length, 3);

  // Arrastar a última para o topo.
  const antes = (await mensagens()).map(m => m.hora);
  await page.locator('.tela-msg[data-tela-msg="2"] .tela-msg-alca').dragTo(page.locator('.tela-msg[data-tela-msg="0"]'), { targetPosition: { x: 20, y: 4 } });
  assert.deepEqual((await mensagens()).map(m => m.hora), [antes[2], antes[0], antes[1]]);

  // Grupo e pele.
  await page.check('input[data-field="tela:grupo"]');
  const membros = page.locator('input[data-field="tela:grupo.membros"]');
  await membros.fill('Mãe, Pai, Lia');
  await page.selectOption('select[data-field="tela:pele"]', 'bolha');
  const tela = await page.evaluate(() => window.__atelie.editor.state.handout.layers.find(l => l.id === 'l-tela').tela);
  assert.deepEqual(tela.dados.grupo.membros.map(m => m.nome), ['Mãe', 'Pai', 'Lia']);
  assert.equal(tela.pele, 'bolha');

  // Desfazer volta a pele.
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__atelie.editor.state.undo());
  assert.equal(await page.evaluate(() => window.__atelie.editor.state.handout.layers[0].tela.pele), 'tucano');

  // Preencher: o roteiro ganha uma linha e vira mensagem.
  await page.click('.inspector-tab[data-tab="fill"]');
  const roteiro = page.locator('textarea.fill-tela-input');
  const atual = await roteiro.inputValue();
  assert.match(atual, /\d\d:\d\d eu: /);
  await roteiro.fill(`${atual}\n02:31 Mãe: [áudio 0:47]`);
  ms = await mensagens();
  assert.equal(ms.at(-1).tipo, 'audio');
  assert.equal(ms.at(-1).duracao, '0:47');
  await roteiro.fill(`${atual}\nsem dois pontos`);
  await page.waitForSelector('.fill-tela-erro:not([hidden])');
  assert.match(await page.textContent('.fill-tela-erro'), /Linha \d+/);

  // Modelo da casa refeito com tela (T10): os rótulos antigos preenchem trechos dos dados.
  await page.evaluate(() => window.__atelie.editor.instantiateTemplate('casa-tpl-conversa-celular-claro', { newTab: true }));
  await page.click('.inspector-tab[data-tab="fill"]');
  const telaDoModelo = () => page.evaluate(() => window.__atelie.editor.state.handout.layers.find(l => l.kind === 'tela').tela.dados);
  const contato = page.locator('.fill-tela-campo').first();
  await contato.fill('Rita');
  assert.equal((await telaDoModelo()).contato.nome, 'Rita');
  const conversa = page.locator('textarea.fill-tela-campo');
  await conversa.fill('03:12 Rita: olha pela janela\n03:13 eu: ???');
  assert.deepEqual((await telaDoModelo()).mensagens.map(m => m.texto), ['olha pela janela', '???']);
  await conversa.fill('03:12 Rita: oi\n25:99 eu: x');
  await page.waitForSelector('.fill-tela-erro:not([hidden])');
  assert.equal((await telaDoModelo()).mensagens.length, 2, 'linha inválida não grava');

  assert.deepEqual(errors, []);
});
