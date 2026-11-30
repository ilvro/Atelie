/**
 * Folha de contato das telas (T3): cada pele × tema, com uma conversa de 15 mensagens que passa por todos
 * os tipos de mensagem, um e-mail e um post. Serve para revisar as peles a olho.
 *
 *   npm run build && node scripts/colecao/folha-telas.js
 *
 * Saída: docs/referencias/telas-peles.png (a folha) e docs/referencias/telas-detalhe-*.png (uma tela de cada
 * família em tamanho real, para conferir nitidez e medidas).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createApp } from '../../server/app.js';
import { createHandout, telaLayer, validateHandout } from '../../src/domain/handouts.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const refDir = path.join(root, 'docs/referencias');
const foto = id => ({ library: `casa-foto-${id}` });

const MENSAGENS = [
  { de: 'Rita', texto: 'Você chegou bem?', hora: '23:41', data: 'Ontem' },
  { de: 'eu', texto: 'Cheguei. A estrada estava vazia, nenhum carro desde a ponte.', hora: '23:52', estado: 'lida' },
  { de: 'Rita', tipo: 'apagada', hora: '23:58' },
  { de: 'Rita', tipo: 'chamada-perdida', hora: '02:03', data: 'Hoje' },
  { de: 'Rita', tipo: 'audio', duracao: '0:47', hora: '02:04' },
  { de: 'eu', texto: 'Desculpa, estava dormindo. Que foi?', hora: '02:11', estado: 'lida', resposta: { de: 'Rita', texto: 'Mensagem de voz (0:47)' } },
  { de: 'Rita', tipo: 'foto', imagem: foto('lugar-casa-branca-inverno'), texto: 'Essa luz no sótão estava acesa quando você saiu?', hora: '02:12' },
  { de: 'eu', texto: 'Não. Ninguém sobe lá desde o inverno.', hora: '02:12', estado: 'lida' },
  { de: 'Rita', tipo: 'localizacao', texto: 'Rua das Acácias, 214', hora: '02:13' },
  { de: 'Rita', tipo: 'link', texto: 'olha isso', link: { url: 'https://folhadavila.com.br/desaparecimento', titulo: 'Estudante some a caminho de casa em Vila Aurora', dominio: 'folhadavila.com.br' }, hora: '02:14', encaminhada: true },
  { de: 'eu', tipo: 'sistema', texto: 'Rita mudou o tempo das mensagens temporárias para 24 horas.' },
  { de: 'eu', tipo: 'figurinha', imagem: foto('retrato-homem-chapeu-coco'), hora: '02:15', estado: 'entregue' },
  { de: 'eu', texto: 'Tô indo aí.', hora: '02:15', estado: 'entregue', editada: true },
  { de: 'Rita', texto: 'NÃO venha. Ele ainda está na rua, parado embaixo do poste.', hora: '02:16' },
  { de: 'eu', texto: 'Rita?', hora: '02:19', estado: 'enviada' },
];

const conversa = (pele, tema) => ({
  tipo: 'conversa', pele, tema,
  dados: {
    contato: { nome: 'Rita Moraes', status: 'visto por último hoje às 02:16', avatar: foto('retrato-mulher-jovem-franja') },
    mensagens: MENSAGENS,
    naoLidas: 3,
  },
});

const grupo = (pele, tema) => ({
  tipo: 'conversa', pele, tema,
  dados: {
    contato: { nome: 'Turma do 3º B' },
    grupo: { nome: 'Turma do 3º B', membros: [{ nome: 'Caio' }, { nome: 'Bia' }, { nome: 'Léo' }, { nome: 'eu' }] },
    mensagens: [
      { de: 'Caio', texto: 'alguém falou com a Júlia hoje?', hora: '19:02', data: 'Hoje' },
      { de: 'Bia', texto: 'ela saiu da biblioteca umas 6', hora: '19:04' },
      { de: 'Bia', texto: 'disse que ia pegar o atalho pela linha do trem', hora: '19:04' },
      { de: 'eu', texto: 'ela não chegou em casa. a mãe dela me ligou', hora: '19:10', estado: 'lida' },
      { de: 'Léo', tipo: 'foto', imagem: foto('lugar-estacao-trilhos'), texto: 'achei a bicicleta dela aqui', hora: '19:31' },
      { de: 'Caio', texto: 'liga pra polícia AGORA', hora: '19:32' },
    ],
    digitando: 'Bia',
  },
});

const email = (pele, tema) => ({
  tipo: 'email-leitura', pele, tema,
  dados: {
    pasta: 'Caixa de entrada',
    assunto: 'Re: Arquivo do caso Marques — NÃO encaminhar',
    de: { nome: 'Delegado Otávio Prates', endereco: 'o.prates@policiacivil.va.gov' },
    para: ['Inês Valadares'],
    cc: ['Arquivo Central'],
    data: '14 mar. 1999, 03:08',
    externo: true,
    corpo: 'Inês,\n\nAs fotografias que você pediu estão anexadas. Repare na terceira: a janela do porão está aberta, e o laudo diz que estava trancada por dentro.\n\nNão fale disso com a família ainda. Ninguém além de nós dois viu essas imagens.\n\n— O. P.\n\n> Otávio, preciso das fotos originais da cena.\n> A cópia do arquivo está ilegível.',
    anexos: [{ nome: 'cena_porão_03.jpg', tamanho: '2,4 MB' }, { nome: 'laudo_pericial.pdf', tamanho: '880 KB' }],
  },
});

const post = (pele, tema) => ({
  tipo: 'post', pele, tema,
  dados: {
    autor: { nome: 'Júlia Andrade', usuario: 'ju.andrade', avatar: foto('retrato-mulher-coque-trancado'), verificado: pele === 'mural' },
    texto: pele === 'mural'
      ? 'alguém mais ouviu o sino da capela velha tocar às 3 da manhã? ela está fechada desde 1987 #vilaaurora'
      : 'último pôr do sol antes das provas 🌅 alguém sabe quem mora na casa do fim da estrada?',
    imagem: foto(pele === 'mural' ? 'lugar-igreja-interior' : 'lugar-estrada-arvores'),
    local: 'Vila Aurora',
    data: '12 de março · 18:47',
    curtidas: 1284,
    comentarios: 96,
    compartilhamentos: 31,
  },
});

/** T6: a corrente de uma investigação (da mais antiga para a mais recente) e uma caixa de entrada com busca. */
const CORRENTE = [
  { de: { nome: 'Inês Valadares', endereco: 'ines.valadares@arquivo.va.gov' }, data: '13 de mar. de 1999 23:47', corpo: 'Otávio, preciso das fotos originais da cena.\nA cópia do arquivo está ilegível.' },
  { de: { nome: 'Arquivo Central', endereco: 'arquivo@policiacivil.va.gov' }, data: '14 de mar. de 1999 01:12', para: ['Delegado Otávio Prates'], assunto: 'Fotografias — caso Marques (processo 0417/99)', encaminhada: true, corpo: 'Seguem as 12 fotografias digitalizadas do rolo 3.\nO negativo da foto 7 não foi encontrado.' },
];

const emailCorrente = (pele, tema, formato = 'auto') => ({
  tipo: 'email-leitura', pele, tema,
  dados: {
    pasta: 'Caixa de entrada', formato, estrela: true,
    assunto: 'Re: Arquivo do caso Marques — NÃO encaminhar',
    de: { nome: 'Delegado Otávio Prates', endereco: 'o.prates@policiacivil.va.gov' },
    para: ['ines.valadares@arquivo.va.gov'],
    cc: ['Arquivo Central'],
    data: '14 de mar. de 1999 03:08',
    externo: pele !== 'impresso',
    corpo: 'Inês,\n\nAs fotografias que você pediu estão anexadas. Repare na terceira: a janela do porão está aberta, e o laudo diz que estava trancada por dentro.\n\nNão fale disso com a família ainda. Ninguém além de nós dois viu essas imagens.\n\n— O. P.',
    corrente: CORRENTE,
    anexos: [{ nome: 'cena_porao_03.jpg', tamanho: '2,4 MB', imagem: foto('lugar-casa-branca-inverno') }, { nome: 'laudo_pericial.pdf', tamanho: '880 KB' }, { nome: 'rolo3_negativos.zip', tamanho: '31 MB' }],
    impressao: { data: '15/03/1999 08:41' },
  },
});

const EMAILS = [
  { de: 'Delegado Otávio Prates', assunto: 'Re: Arquivo do caso Marques — NÃO encaminhar', previa: 'Inês, as fotografias que você pediu estão anexadas. Repare na terceira: a janela do porão', data: '03:08', estrela: true, anexo: true, importante: true },
  { de: 'Júlia Andrade', assunto: 'não conta pra ninguém', previa: 'eu vi de novo a luz na capela velha. dessa vez tinha alguém lá dentro, parado na janela', data: '02:51' },
  { de: 'Banco Aurora', assunto: 'Transferência recebida: R$ 4.800,00', previa: 'Você recebeu uma transferência de CARLOS M. ME — chave ***.417.***-** às 02:14', data: '02:14', lido: true, rotulo: 'Finanças' },
  { de: 'Arquivo Central', assunto: 'Fotografias — caso Marques (processo 0417/99)', previa: 'Seguem as 12 fotografias digitalizadas do rolo 3. O negativo da foto 7 não foi encontrado.', data: '01:12', lido: true, anexo: true },
  { de: 'Folha da Vila', assunto: 'Estudante some a caminho de casa em Vila Aurora', previa: 'A polícia pede informações sobre Júlia Andrade, 17, vista pela última vez na linha do trem', data: '13 mar', lido: true },
  { de: 'Paróquia de Vila Aurora', assunto: 'Sino da capela velha', previa: 'Prezados moradores, informamos que a capela velha está fechada desde 1987 e o sino foi', data: '12 mar', lido: true, estrela: true },
  { de: 'Clínica São Lázaro', assunto: 'Resultado de exame disponível', previa: 'O resultado do seu exame está disponível. Por segurança, ele só pode ser visto no portal', data: '11 mar', lido: true },
  { de: 'Marta Queiroz', assunto: 'o depósito da rua do Cais', previa: 'Você disse que não havia ninguém. Eu disse que ninguém foi visto. É diferente.', data: '9 mar', lido: true, anexo: true },
  { de: 'Correios', assunto: 'Seu objeto está aguardando retirada', previa: 'O objeto PX 0417 99 BR está aguardando retirada há 7 dias e será devolvido ao remetente', data: '8 mar', lido: true, rotulo: 'Pacotes' },
  { de: 'Júlia Andrade', assunto: 'trabalho de história', previa: 'oi! mandei a parte da capela, mas a bibliotecária disse que o livro de registros sumiu', data: '6 mar', lido: true },
];

const caixa = (pele, tema, extra = {}) => ({
  tipo: 'email-caixa', pele, tema,
  dados: { conta: 'Inês Valadares', pasta: 'Caixa de entrada', emails: EMAILS, total: 2318, ...extra },
});

/** T5: uma tela alta com cada tipo de mensagem, dos dois lados, para conferir o desenho de perto. */
const MENSAGENS_T5 = [
  { de: 'eu', tipo: 'sistema', texto: 'As mensagens e as ligações são protegidas com criptografia de ponta a ponta.' },
  { de: 'Rita', texto: 'Tá acordado?', hora: '01:58', data: 'Hoje' },
  { de: 'Rita', tipo: 'audio', duracao: '0:47', hora: '02:04' },
  { de: 'eu', tipo: 'audio', duracao: '1:52', hora: '02:05', estado: 'lida' },
  { de: 'Rita', tipo: 'foto', imagem: foto('lugar-casa-branca-inverno'), hora: '02:06' },
  { de: 'Rita', tipo: 'foto', imagem: foto('lugar-estacao-trilhos'), texto: 'a bicicleta continua lá', hora: '02:06' },
  { de: 'Rita', tipo: 'apagada', hora: '02:07' },
  { de: 'eu', tipo: 'apagada', hora: '02:07', estado: 'lida' },
  { de: 'Rita', tipo: 'chamada-perdida', hora: '02:08' },
  { de: 'eu', tipo: 'chamada-perdida', texto: 'Chamada de vídeo não atendida', hora: '02:09', estado: 'entregue' },
  { de: 'eu', tipo: 'sistema', texto: 'Rita ativou as mensagens temporárias.' },
  { de: 'Rita', tipo: 'localizacao', texto: 'Capela Velha\nRua das Acácias, 214 · Vila Aurora', hora: '02:10' },
  { de: 'eu', tipo: 'localizacao', hora: '02:10', estado: 'lida' },
  { de: 'Rita', tipo: 'link', link: { url: 'https://folhadavila.com.br/desaparecimento', titulo: 'Estudante some a caminho de casa em Vila Aurora', dominio: 'folhadavila.com.br', imagem: foto('lugar-estrada-arvores') }, hora: '02:11', encaminhada: 'frequente' },
  { de: 'eu', texto: 'quem mandou isso?', hora: '02:12', estado: 'lida', resposta: { de: 'Rita', texto: 'Estudante some a caminho de casa em Vila Aurora' } },
  { de: 'Rita', texto: 'eu mesma. você perguntou primeiro', hora: '02:12', resposta: { de: 'eu', texto: 'quem mandou isso?' }, encaminhada: true },
  { de: 'eu', tipo: 'figurinha', imagem: { library: 'casa-carimbo-urgente' }, hora: '02:13', estado: 'lida' },
];

const mensagensT5 = (pele, tema) => ({
  tipo: 'conversa', pele, tema,
  dados: { contato: { nome: 'Rita Moraes', visto: '03:12', avatar: foto('retrato-mulher-jovem-franja') }, mensagens: MENSAGENS_T5, digitando: 'Rita', naoLidas: 12 },
});

const celulas = [
  ...['tucano', 'correio-azul', 'bolha', 'sms'].flatMap(p => ['claro', 'escuro'].map(t => [`${p} · ${t}`, conversa(p, t)])),
  ['tucano · grupo', grupo('tucano', 'claro')],
  ['correio-azul · grupo', grupo('correio-azul', 'escuro')],
  ['bolha · grupo', grupo('bolha', 'claro')],
  ['sms · grupo', grupo('sms', 'escuro')],
  ...['vila-mail'].flatMap(p => ['claro', 'escuro'].map(t => [`${p} · ${t}`, email(p, t)])),
  ['impresso', email('impresso', 'claro')],
  ['vila-mail · corrente', emailCorrente('vila-mail', 'claro')],
  ['vila-mail · caixa', caixa('vila-mail', 'claro')],
  ['vila-mail · caixa escuro', caixa('vila-mail', 'escuro')],
  ['vila-mail · busca', caixa('vila-mail', 'claro', { busca: 'capela' })],
  ...['retrato', 'mural'].flatMap(p => ['claro', 'escuro'].map(t => [`${p} · ${t}`, post(p, t)])),
];

const documento = (nome, tela, altura = 1440, largura = 720, fundo = '#00000000') => {
  const doc = createHandout({ name: nome });
  doc.page = { ...doc.page, width: largura, height: altura, background: fundo };
  doc.layers = [{ ...telaLayer({ name: 'Tela', x: 0, y: 0, tela }), width: largura, height: altura }];
  validateHandout(doc);
  return doc;
};

const app = await createApp();
const server = app.listen(0);
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ executablePath: process.env.TABLETOP_BROWSER_PATH || chromium.executablePath(), headless: true, args: ['--no-sandbox'] });
try {
  const tab = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  tab.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[navegador]', m.text()); });
  await tab.goto(`http://127.0.0.1:${server.address().port}/?diagnostics`);
  await tab.waitForFunction(() => !!window.__atelie?.renderHandout);
  const render = (doc, scale) => tab.evaluate(async ({ d, s }) => {
    const r = await window.__atelie.renderHandout(d, { scale: s, light: 'normal' });
    return { url: r.canvas.toDataURL('image/png'), missing: r.missing };
  }, { d: doc, s: scale });

  await fs.mkdir(refDir, { recursive: true });
  const cells = [];
  for (const [rotulo, tela] of celulas) {
    const { url, missing } = await render(documento(rotulo, tela), 0.5);
    if (missing.length) console.log(`[folha-telas] ${rotulo}: faltou ${missing.length} imagem(ns)`);
    cells.push({ rotulo, png: Buffer.from(url.split(',')[1], 'base64') });
  }
  for (const [nome, tela] of [['conversa', conversa('tucano', 'claro')], ['bolha', conversa('bolha', 'escuro')], ['email', email('vila-mail', 'claro')], ['post', post('mural', 'claro')]]) {
    const { url } = await render(documento(nome, tela), 1);
    await fs.writeFile(path.join(refDir, `telas-detalhe-${nome}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
  for (const [nome, tela] of [['mensagens', mensagensT5('tucano', 'claro')], ['mensagens-escuro', mensagensT5('correio-azul', 'escuro')], ['mensagens-bolha', mensagensT5('bolha', 'claro')]]) {
    const { url } = await render(documento(nome, tela, 4096), 1);
    await fs.writeFile(path.join(refDir, `telas-detalhe-${nome}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }

  // T6: e-mail no celular, no desktop e impresso
  for (const [nome, tela, w, h, fundo] of [
    ['email-corrente', emailCorrente('vila-mail', 'claro'), 720, 2600],
    ['email-caixa', caixa('vila-mail', 'claro'), 720, 1440],
    ['email-busca', caixa('vila-mail', 'escuro', { busca: 'capela' }), 720, 1440],
    ['email-desktop', emailCorrente('vila-mail', 'claro'), 1600, 1000],
    ['email-desktop-escuro', emailCorrente('vila-mail', 'escuro'), 1600, 1000],
    ['email-caixa-desktop', caixa('vila-mail', 'claro', { pastas: [{ nome: 'Caixa de entrada', contagem: 2 }, { nome: 'Com estrela' }, { nome: 'Enviados' }, { nome: 'Rascunhos', contagem: 3 }, { nome: 'Spam', contagem: 41 }, { nome: 'Lixeira' }, { nome: 'Caso Marques' }] }), 1600, 1000],
    ['email-caixa-desktop-busca', caixa('vila-mail', 'escuro', { busca: 'júlia' }), 1600, 1000],
    ['email-impresso', emailCorrente('impresso', 'claro'), 1240, 1754, '#ffffff'],
  ]) {
    const { url } = await render(documento(nome, tela, h, w, fundo), 1);
    await fs.writeFile(path.join(refDir, `telas-detalhe-${nome}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }

  const W = 380, H = 770, cols = 8, rows = Math.ceil(cells.length / cols);
  const comps = [];
  for (const [i, c] of cells.entries()) {
    const left = (i % cols) * W + 10;
    const top = Math.floor(i / cols) * H + 10;
    comps.push({ input: c.png, left, top });
    comps.push({ input: Buffer.from(`<svg width="${W}" height="30"><text x="4" y="21" font-family="sans-serif" font-size="17" fill="#e8e8e8">${c.rotulo}</text></svg>`), left: left - 4, top: top + 722 });
  }
  const out = path.join(refDir, 'telas-peles.png');
  await sharp({ create: { width: cols * W + 10, height: rows * H + 10, channels: 3, background: '#2f2f33' } }).composite(comps).png().toFile(out);
  console.log(out);
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
}
