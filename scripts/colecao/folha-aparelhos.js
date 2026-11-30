/**
 * Folha das molduras de aparelho e dos efeitos de tela (T4): o mesmo chat como print limpo, num celular
 * com a tela rachada sobre a mesa e numa foto tirada da tela de um notebook.
 *
 *   npm run build && node scripts/colecao/folha-aparelhos.js
 *
 * Saída: docs/referencias/aparelhos-cenas.png (as três lado a lado) e aparelhos-cena-*.png (cada uma).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createApp } from '../../server/app.js';
import { createHandout, effectLayer, imageLayer, telaLayer, validateHandout } from '../../src/domain/handouts.js';
import { areaDaTela, encaixarTela } from '../../src/domain/telas/index.js';
import { items as aparelhos } from './vectors/aparelhos.js';

/** `createHandout` só aceita presets; a página das cenas é definida depois. */
const documento = (name, page) => { const d = createHandout({ name }); d.page = { ...d.page, ...page }; return d; };

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const refDir = path.join(root, 'docs/referencias');
const foto = id => ({ library: `casa-foto-${id}` });
const item = id => aparelhos().find(i => i.id === id);

const conversa = {
  tipo: 'conversa', pele: 'tucano', tema: 'escuro',
  dados: {
    contato: { nome: 'Rita Moraes', status: 'visto por último hoje às 02:16', avatar: foto('retrato-mulher-jovem-franja') },
    mensagens: [
      { de: 'Rita', texto: 'Você chegou bem?', hora: '23:41', data: 'Ontem' },
      { de: 'eu', texto: 'Cheguei. A estrada estava vazia, nenhum carro desde a ponte.', hora: '23:52', estado: 'lida' },
      { de: 'Rita', tipo: 'chamada-perdida', hora: '02:03', data: 'Hoje' },
      { de: 'Rita', tipo: 'audio', duracao: '0:47', hora: '02:04' },
      { de: 'eu', texto: 'Desculpa, estava dormindo. Que foi?', hora: '02:11', estado: 'lida' },
      { de: 'Rita', tipo: 'foto', imagem: foto('lugar-casa-branca-inverno'), texto: 'Essa luz no sótão estava acesa quando você saiu?', hora: '02:12' },
      { de: 'eu', texto: 'Não. Ninguém sobe lá desde o inverno.', hora: '02:12', estado: 'lida' },
      { de: 'Rita', texto: 'NÃO venha. Ele ainda está na rua, parado embaixo do poste.', hora: '02:16' },
      { de: 'eu', texto: 'Rita?', hora: '02:19', estado: 'enviada' },
    ],
  },
};

const mesa = (w, h) => imageLayer({ id: 'l-mesa', name: 'Mesa', x: 0, y: 0, width: w, height: h, image: { src: { library: 'casa-superficie-wood026' }, fit: 'cover' } });

function printLimpo() {
  const doc = documento('Print limpo', { width: 720, height: 1440, background: '#00000000' });
  doc.layers = [telaLayer({ name: 'Tela', tela: conversa })];
  return doc;
}

function celularRachado() {
  const it = item('casa-aparelho-celular-grafite-capinha');
  const doc = documento('Celular rachado na mesa', { width: 1240, height: 1754, background: '#3a2a1e' });
  const cel = imageLayer({ id: 'l-cel', name: 'Celular', x: 290, y: 200, width: it.width, height: it.height, rotation: -9, image: { src: { library: it.id } } });
  doc.layers = [mesa(1240, 1754), telaLayer({ id: 'l-tela', name: 'Tela', tela: conversa }), cel];
  const pronto = encaixarTela(doc, 'l-cel', it);
  const a = areaDaTela(cel, it);
  pronto.layers.push(effectLayer({ name: 'Tela rachada', x: a.x, y: a.y, width: a.width, height: a.height, rotation: a.rotation, effect: { type: 'tela-rachada', seed: 11, amount: 0.75, params: { x: 0.72, y: 0.22, raios: 15, raio: a.raio } } }));
  return pronto;
}

function fotoDoNotebook() {
  const it = item('casa-aparelho-notebook');
  const doc = documento('Foto da tela do notebook', { width: 1600, height: 1140, background: '#2a2018' });
  const nb = imageLayer({ id: 'l-nb', name: 'Notebook', x: 100, y: 70, width: it.width, height: it.height, image: { src: { library: it.id } } });
  doc.layers = [mesa(1600, 1140), telaLayer({ id: 'l-tela', name: 'Tela', tela: { ...conversa, pele: 'tucano', tema: 'claro' } }), nb];
  const pronto = encaixarTela(doc, 'l-nb', it, { escala: 0.9 });
  pronto.layers.push(effectLayer({ name: 'Foto da tela', x: 0, y: 0, width: 1600, height: 1140, effect: { type: 'foto-de-tela', seed: 5, amount: 0.8, params: { moire: 0.6, reflexo: 0.6, perspectiva: 0.6, desfoque: 0.5, dedo: true, fundo: '#141416' } } }));
  return pronto;
}

const cenas = [['print', printLimpo()], ['rachado', celularRachado()], ['notebook', fotoDoNotebook()]];
cenas.forEach(([, d]) => validateHandout(d));

const app = await createApp();
const server = app.listen(0);
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ executablePath: process.env.TABLETOP_BROWSER_PATH || chromium.executablePath(), headless: true, args: ['--no-sandbox'] });
try {
  const tab = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  tab.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[navegador]', m.text()); });
  await tab.goto(`http://127.0.0.1:${server.address().port}/?diagnostics`);
  await tab.waitForFunction(() => !!window.__atelie?.renderHandout);
  await fs.mkdir(refDir, { recursive: true });
  const pngs = [];
  for (const [nome, doc] of cenas) {
    const { url, missing } = await tab.evaluate(async d => {
      const r = await window.__atelie.renderHandout(d, { scale: 1, light: 'normal' });
      return { url: r.canvas.toDataURL('image/png'), missing: r.missing };
    }, doc);
    if (missing.length) console.log(`[folha-aparelhos] ${nome}: faltou ${JSON.stringify(missing)}`);
    const png = Buffer.from(url.split(',')[1], 'base64');
    await fs.writeFile(path.join(refDir, `aparelhos-cena-${nome}.png`), png);
    pngs.push(await sharp(png).resize({ height: 900 }).png().toBuffer());
  }
  const metas = await Promise.all(pngs.map(p => sharp(p).metadata()));
  let left = 20;
  const comps = pngs.map((p, i) => { const c = { input: p, left, top: 20 }; left += metas[i].width + 20; return c; });
  const out = path.join(refDir, 'aparelhos-cenas.png');
  await sharp({ create: { width: left, height: 940, channels: 3, background: '#2f2f33' } }).composite(comps).png().toFile(out);
  console.log(out);
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
}
