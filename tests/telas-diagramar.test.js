import test from 'node:test';
import assert from 'node:assert/strict';
import { diagramarTela, normalizarTela, peleDe, TELA_PELES, ICONES, ICONE_NOMES, TIPOS_DIAGRAMADOS } from '../src/domain/telas/index.js';

const medir = (s, px) => String(s).length * px * 0.5;
const CAIXA = { x: 0, y: 0, w: 720, h: 1440 };
const m = (de, texto, hora = '02:14', extra = {}) => ({ de, texto, hora, ...extra });
const conversa = (mensagens, extra = {}) => ({
  tipo: 'conversa',
  dados: { contato: { nome: 'Mãe', status: 'online' }, mensagens, ...extra },
});
const tela = (t, caixa = CAIXA) => diagramarTela(t, caixa, medir);
const baloes = r => r.primitivas.filter(p => p.tipo === 'rect' && p.raio > 0 && p.h > 40 && p.w > 60 && p.y > 112 && p.y < 1336 && p.h < 1100);
const textos = r => r.primitivas.filter(p => p.tipo === 'texto');
const todosOsTextos = r => textos(r).flatMap(p => p.linhas.map(l => l.texto)).join('\n');

function dentro(r, caixa = CAIXA) {
  for (const p of r.primitivas) {
    const ok = p.x >= caixa.x - 1e-6 && p.y >= caixa.y - 1e-6 && p.x + p.w <= caixa.x + caixa.w + 1e-6 && p.y + p.h <= caixa.y + caixa.h + 1e-6;
    assert.ok(ok, `primitiva fora da caixa: ${p.tipo} ${JSON.stringify({ x: p.x, y: p.y, w: p.w, h: p.h })}`);
  }
}

test('ícones: todos têm caminho e modo válidos', () => {
  assert.ok(ICONE_NOMES.length >= 20);
  for (const [nome, ic] of Object.entries(ICONES)) {
    assert.match(ic.d, /^M[\d\s.,MLCAZVH-]+$/i, nome);
    assert.ok(ic.modo === 'preenche' || (ic.modo === 'traco' && ic.largura > 0), nome);
  }
  for (const nome of ['visto', 'duplo-visto', 'microfone', 'camera', 'clipe', 'bateria', 'sinal', 'wifi', 'cadeado', 'lixeira', 'resposta', 'encaminhar', 'telefone']) {
    assert.ok(ICONES[nome], nome);
  }
});

test('peles: cada pele fictícia resolve nos dois temas', () => {
  for (const id of Object.keys(TELA_PELES)) {
    for (const tema of ['claro', 'escuro']) {
      const p = peleDe(id, tema);
      assert.equal(p.id, id);
      assert.ok(p.cores.fundo, `${id}/${tema}`);
    }
  }
  assert.notEqual(peleDe('tucano', 'claro').cores.fundo, peleDe('tucano', 'escuro').cores.fundo);
  assert.throws(() => peleDe('whatsapp'), /desconhecida/);
});

test('conversa: é determinística e tudo cabe na caixa', () => {
  const t = conversa([m('Mãe', 'oi filho, tudo bem?'), m('eu', 'tudo, e você?', '02:15', { estado: 'lida' })]);
  const a = tela(t);
  const b = tela(t);
  assert.deepEqual(a, b);
  assert.equal(a.suportado, true);
  assert.equal(a.cortadas, 0);
  dentro(a);
});

test('conversa: o balão cresce com o texto e respeita 75% da largura', () => {
  const curto = tela(conversa([m('Mãe', 'oi')]));
  const longo = tela(conversa([m('Mãe', 'palavra '.repeat(60))]));
  const [bc] = baloes(curto);
  const [bl] = baloes(longo);
  assert.ok(bl.h > bc.h * 3, 'o balão longo é bem mais alto');
  assert.ok(bl.w <= (720 - 36) * 0.75 + 1e-6, `largura ${bl.w}`);
  assert.ok(bl.w > bc.w);
});

test('conversa: eu à direita, ele à esquerda', () => {
  const r = tela(conversa([m('Mãe', 'um'), m('eu', 'dois')]));
  const [ele, eu] = baloes(r);
  assert.ok(ele.x < 360 && eu.x + eu.w > 360);
  assert.ok(Math.abs(eu.x + eu.w - (720 - 18)) < 1e-6);
});

test('conversa: mensagens seguidas do mesmo remetente agrupam e só a última tem rabinho', () => {
  const r = tela(conversa([m('Mãe', 'a'), m('Mãe', 'b'), m('Mãe', 'c'), m('eu', 'd')]));
  const rabinhos = r.primitivas.filter(p => p.tipo === 'caminho');
  assert.equal(rabinhos.length, 2, 'um por sequência');
  const bs = baloes(r);
  assert.equal(bs.length, 4);
  const gapGrupo = bs[1].y - (bs[0].y + bs[0].h);
  const gapTroca = bs[3].y - (bs[2].y + bs[2].h);
  assert.ok(gapGrupo < gapTroca, `${gapGrupo} < ${gapTroca}`);
});

test('conversa: separadores de data entram quando o dia muda', () => {
  const r = tela(conversa([m('Mãe', 'a', '23:50', { data: 'Ontem' }), m('Mãe', 'b', '23:55'), m('eu', 'c', '00:05', { data: 'Hoje' })]));
  const txt = todosOsTextos(r);
  assert.ok(txt.includes('Ontem') && txt.includes('Hoje'));
  assert.equal((txt.match(/Ontem/g) ?? []).length, 1, 'não repete no mesmo dia');
  const sem = tela(conversa([m('Mãe', 'a', '23:50', { data: 'Ontem' })], { separadores: 'nenhum' }));
  assert.ok(!todosOsTextos(sem).includes('Ontem'));
});

test('conversa: hora e visto no canto do balão; estado lida usa a cor de visto', () => {
  const r = tela(conversa([m('eu', 'oi', '02:14', { estado: 'lida' })]));
  assert.ok(todosOsTextos(r).includes('02:14'));
  const ic = r.primitivas.find(p => p.tipo === 'icone' && p.nome === 'duplo-visto');
  assert.ok(ic);
  assert.equal(ic.cor, peleDe('tucano', 'claro').cores.vistoLido);
  const [b] = baloes(r);
  assert.ok(ic.x + ic.w <= b.x + b.w + 1e-6 && ic.y + ic.h <= b.y + b.h + 1e-6, 'o visto fica dentro do balão');
});

test('conversa: grupo mostra o nome colorido do remetente uma vez por sequência', () => {
  const r = tela(conversa([m('Tio Beto', 'a'), m('Tio Beto', 'b'), m('Prima', 'c')], {
    grupo: { nome: 'Família', membros: [{ nome: 'Tio Beto', cor: '#c2410c' }, { nome: 'Prima' }] },
  }));
  const nomes = textos(r).filter(p => p.peso === 700 && ['Tio Beto', 'Prima'].includes(p.linhas[0].texto));
  assert.equal(nomes.length, 2);
  assert.equal(nomes[0].cor, '#c2410c');
});

test('conversa: overflow mostra o fim e devolve as cortadas', () => {
  const msgs = Array.from({ length: 40 }, (_, i) => m(i % 2 ? 'eu' : 'Mãe', `mensagem número ${i + 1} com algum texto`, '02:14'));
  const r = tela(conversa(msgs));
  assert.ok(r.cortadas > 0 && r.cortadas < 40);
  const txt = todosOsTextos(r);
  assert.ok(txt.includes('número 40'), 'a última aparece');
  assert.ok(!txt.includes('número 1 '), 'a primeira não');
  // a de cima pode aparecer pela metade, entrando por baixo do cabeçalho (barra de status + topo)
  const bs = baloes(r);
  const topoCorpo = 48 + 112 + 10; // status, topo e a folga do corpo
  const parciais = bs.filter(b => b.y < topoCorpo);
  assert.ok(parciais.length <= 1);
  assert.equal(bs.length - parciais.length, 40 - r.cortadas);
  dentro(r);
});

test('conversa: uma mensagem gigante é cortada em vez de sair da caixa', () => {
  const r = tela(conversa([m('Mãe', 'palavra comprida '.repeat(100))]));
  dentro(r);
  assert.ok(todosOsTextos(r).includes('…'));
});

test('conversa: todos os tipos de mensagem diagramam dentro da caixa', () => {
  const r = tela(conversa([
    m('Mãe', 'olha', '02:14', { tipo: 'foto', imagem: { library: 'casa-foto-x' } }),
    { de: 'Mãe', tipo: 'audio', duracao: '0:47', hora: '02:15' },
    { de: 'Mãe', tipo: 'apagada', hora: '02:16' },
    { de: 'sistema', tipo: 'sistema', texto: 'Marcos saiu' },
    { de: 'eu', tipo: 'chamada-perdida', hora: '02:17' },
    { de: 'Mãe', tipo: 'localizacao', texto: 'Rua das Flores, 12', hora: '02:18' },
    { de: 'eu', tipo: 'link', link: { url: 'https://exemplo.test', titulo: 'Notícia', dominio: 'exemplo.test' }, hora: '02:19' },
    { de: 'Mãe', tipo: 'figurinha', hora: '02:20' },
    m('eu', 'respondendo', '02:21', { resposta: { de: 'Mãe', texto: 'olha' }, encaminhada: 'frequente', editada: true }),
  ], { digitando: 'Mãe', naoLidas: 3 }), { x: 0, y: 0, w: 720, h: 2600 });
  dentro(r, { x: 0, y: 0, w: 720, h: 2600 });
  assert.equal(r.cortadas, 0);
  const txt = todosOsTextos(r);
  assert.ok(txt.includes('0:47') && txt.includes('Marcos saiu') && txt.includes('Encaminhada com frequência'));
  assert.ok(txt.includes('digitando…'));
});

// ── T5: cada tipo de mensagem ────────────────────────────────────────────────

const ALTA = { x: 0, y: 0, w: 720, h: 2600 };
const so = (msgs, extra) => tela(conversa(msgs, extra), ALTA);
const icones = (r, nome) => r.primitivas.filter(p => p.tipo === 'icone' && p.nome === nome);
const CORES_BALAO = [peleDe('tucano', 'claro').cores.balaoEu, peleDe('tucano', 'claro').cores.balaoEle];
const baloesT5 = r => r.primitivas.filter(p => p.tipo === 'rect' && CORES_BALAO.includes(p.preenche) && p.h > 40 && p.y + p.h < 2600 - 104); // fora o campo do rodapé
// a barra de status também mostra a hora: procura abaixo dela
const texto = (r, trecho) => textos(r).find(p => p.y > 40 && p.linhas.some(l => l.texto.includes(trecho)));

test('T5 áudio: forma de onda pela semente, avatar com microfone e duração', () => {
  const a = so([{ de: 'Mãe', tipo: 'audio', duracao: '0:12', hora: '02:15' }]);
  const barras = r => r.primitivas.filter(p => p.tipo === 'rect' && p.opacidade === 0.42);
  assert.ok(barras(a).length >= 30, `barras: ${barras(a).length}`);
  assert.deepEqual(barras(a), barras(so([{ de: 'Mãe', tipo: 'audio', duracao: '0:12', hora: '02:15' }])), 'determinística');
  const b = so([{ de: 'Mãe', tipo: 'audio', duracao: '0:12', hora: '02:16' }]);
  assert.notDeepEqual(barras(a).map(p => p.h), barras(b).map(p => p.h), 'outra mensagem, outra onda');
  const longo = so([{ de: 'Mãe', tipo: 'audio', duracao: '1:30', hora: '02:15' }]);
  assert.ok(baloesT5(longo)[0].w > baloesT5(a)[0].w, 'áudio longo é mais largo');
  assert.equal(icones(a, 'play').length, 1);
  assert.equal(icones(a, 'microfone').length, 2, 'selo no avatar + botão do rodapé');
  assert.ok(texto(a, '0:12') && texto(a, '02:15'));
  // a hora divide a linha com a duração
  assert.ok(Math.abs(texto(a, '0:12').y + texto(a, '0:12').h - (texto(a, '02:15').y + texto(a, '02:15').h)) < 6);
  dentro(a, ALTA);
});

test('T5 foto: encosta no balão; sem legenda a hora vai por cima, com legenda vai na linha', () => {
  const sem = so([{ de: 'Mãe', tipo: 'foto', imagem: { library: 'casa-foto-x' }, hora: '02:14' }]);
  const [b] = baloesT5(sem);
  const img = sem.primitivas.find(p => p.tipo === 'imagem' && p.rotulo === 'foto');
  assert.ok(Math.abs(img.x - b.x - 5) < 1e-6 && Math.abs(b.x + b.w - (img.x + img.w) - 5) < 1e-6, 'folga fina dos dois lados');
  const pilula = sem.primitivas.find(p => p.tipo === 'rect' && p.preenche === '#000000' && p.opacidade === 0.42);
  assert.ok(pilula && pilula.y + pilula.h <= img.y + img.h && pilula.x + pilula.w <= img.x + img.w, 'hora por cima da foto');
  assert.equal(texto(sem, '02:14').cor, '#ffffff');
  const com = so([{ de: 'Mãe', tipo: 'foto', imagem: { library: 'casa-foto-x' }, texto: 'achei', hora: '02:14' }]);
  assert.ok(!com.primitivas.some(p => p.tipo === 'rect' && p.preenche === '#000000'));
  const leg = texto(com, 'achei');
  const hr = texto(com, '02:14');
  assert.ok(Math.abs(leg.y + leg.h - (hr.y + hr.h)) < 2 && hr.x > leg.x + leg.w, 'hora na linha da legenda');
  dentro(com, ALTA);
});

test('T5 apagada: itálico com ícone; texto padrão de cada lado', () => {
  const r = so([{ de: 'Mãe', tipo: 'apagada', hora: '02:16' }, { de: 'eu', tipo: 'apagada', hora: '02:17' }]);
  assert.ok(texto(r, 'Esta mensagem foi apagada').italico);
  assert.ok(texto(r, 'Você apagou esta mensagem').italico);
  assert.equal(icones(r, 'bloqueado').length, 2);
});

test('T5 sistema: pílula centrada, com ícone pelo assunto', () => {
  const r = so([
    { de: 'x', tipo: 'sistema', texto: 'Marcos saiu' },
    { de: 'x', tipo: 'sistema', texto: 'Número alterado' },
    { de: 'x', tipo: 'sistema', texto: 'Mensagens temporárias ativadas' },
    { de: 'x', tipo: 'sistema', texto: 'As mensagens são protegidas com criptografia de ponta a ponta.' },
  ]);
  assert.equal(icones(r, 'relogio').length, 1);
  assert.equal(icones(r, 'cadeado').length, 1);
  const t = texto(r, 'Marcos saiu');
  assert.ok(Math.abs(t.x + t.w / 2 - 360) < 20, 'centrada');
});

test('T5 chamada perdida: ícone num círculo, título e "toque para retornar"; vídeo tem ícone próprio', () => {
  const r = so([{ de: 'Mãe', tipo: 'chamada-perdida', hora: '02:17' }, { de: 'eu', tipo: 'chamada-perdida', texto: 'Chamada de vídeo não atendida', hora: '02:18' }]);
  assert.equal(icones(r, 'telefone-perdido').length, 1);
  assert.equal(icones(r, 'video-perdido').length, 1);
  assert.ok(texto(r, 'Chamada de voz perdida').peso >= 600);
  assert.ok(texto(r, 'Toque para retornar') && texto(r, 'Toque para ligar de novo'));
});

test('T5 localização: mapa com semente e pino; lugar em negrito e endereço', () => {
  const r = so([
    { de: 'Mãe', tipo: 'localizacao', texto: 'Capela Velha\nRua das Acácias, 214', hora: '02:18' },
    { de: 'eu', tipo: 'localizacao', hora: '02:19' },
  ]);
  const mapas = r.primitivas.filter(p => p.tipo === 'rect' && p.padrao === 'mapa');
  assert.equal(mapas.length, 2);
  assert.notEqual(mapas[0].semente, mapas[1].semente, 'cada mapa é um pedaço de cidade');
  assert.equal(icones(r, 'pino').length, 2);
  assert.ok(texto(r, 'Capela Velha').peso >= 600);
  assert.ok(texto(r, 'Rua das Acácias').peso < 600);
  dentro(r, ALTA);
});

test('T5 link: cartão com imagem, título e domínio; a URL entra em cor de link', () => {
  const r = so([{ de: 'Mãe', tipo: 'link', texto: 'olha isso', link: { url: 'https://folha.test/caso', titulo: 'Estudante some', imagem: { library: 'casa-foto-x' } }, hora: '02:19' }]);
  assert.ok(r.primitivas.some(p => p.tipo === 'imagem' && p.rotulo === 'link'));
  assert.ok(texto(r, 'Estudante some').peso >= 700);
  assert.ok(texto(r, 'folha.test'), 'domínio tirado da URL');
  assert.equal(texto(r, 'https://folha.test/caso').cor, peleDe('tucano', 'claro').cores.link);
  const sem = so([{ de: 'Mãe', tipo: 'link', texto: 'veja https://folha.test/caso', link: { url: 'https://folha.test/caso' }, hora: '02:19' }]);
  assert.equal(textos(sem).filter(p => p.linhas.some(l => l.texto.includes('https://'))).length, 1, 'a URL não repete');
});

test('T5 resposta citada: barra e nome na cor de quem foi citado; "eu" vira "Você"', () => {
  const g = { grupo: { nome: 'Turma', membros: [{ nome: 'Bia', cor: '#aa2200' }] } };
  const r = so([m('eu', 'sim', '02:20', { resposta: { de: 'Bia', texto: 'vem?' } }), m('Bia', 'ok', '02:21', { resposta: { de: 'eu', texto: 'sim' } })], g);
  const barra = r.primitivas.find(p => p.tipo === 'rect' && p.preenche === '#aa2200' && p.w < 10);
  assert.ok(barra, 'barra colorida do membro');
  assert.ok(texto(r, 'Você'));
});

test('T5 encaminhada: uma seta ou setas duplas', () => {
  const r = so([m('Mãe', 'a', '02:20', { encaminhada: true }), m('eu', 'b', '02:21', { encaminhada: 'frequente' })]);
  assert.equal(icones(r, 'encaminhar').length, 1);
  assert.equal(icones(r, 'encaminhado').length, 1);
  assert.ok(texto(r, 'Encaminhada com frequência'));
});

test('T5 figurinha: sem balão, imagem inteira e a hora numa pílula', () => {
  const r = so([{ de: 'eu', tipo: 'figurinha', imagem: { library: 'casa-carimbo-urgente' }, hora: '02:22' }]);
  const f = r.primitivas.find(p => p.tipo === 'imagem' && p.rotulo === 'figurinha');
  assert.equal(f.ajuste, 'conter');
  assert.ok(Math.abs(f.x + f.w - (720 - 18)) < 1e-6, 'do lado de quem mandou');
  assert.equal(baloesT5(r).length, 0);
  assert.ok(texto(r, '02:22').y > f.y + f.h);
});

test('T5 digitando, não lidas e visto por último', () => {
  const r = so([m('Mãe', 'oi')], { digitando: 'Mãe', naoLidas: 128 });
  const pontos = r.primitivas.filter(p => p.tipo === 'rect' && p.w === 12 && p.h === 12);
  assert.deepEqual(pontos.map(p => p.opacidade), [0.95, 0.6, 0.35]);
  assert.ok(texto(r, '99+') && texto(r, 'digitando…'));
  const ct = nome => tela({ tipo: 'conversa', dados: { contato: { nome: 'Rita', ...nome }, mensagens: [] } });
  assert.ok(texto(ct({ visto: '03:12' }), 'visto por último às 03:12'));
  assert.ok(texto(ct({ visto: 'ontem às 22:10' }), 'visto por último ontem às 22:10'));
  assert.ok(texto(ct({ visto: '03:12', online: true }), 'online'));
  assert.ok(texto(ct({ status: 'no trabalho' }), 'no trabalho'));
});

test('conversa: escala e peles/temas mudam a medida sem sair da caixa', () => {
  for (const pele of ['tucano', 'correio-azul', 'bolha', 'sms']) {
    for (const tema of ['claro', 'escuro']) {
      const r = tela({ ...conversa([m('Mãe', 'oi'), m('eu', 'oi, tudo bem por aí?')]), pele, tema });
      dentro(r);
      assert.equal(r.primitivas[0].preenche, peleDe(pele, tema).cores.fundo);
    }
  }
  const pequena = tela({ ...conversa([m('Mãe', 'oi')]), escala: 0.5 }, { x: 0, y: 0, w: 360, h: 720 });
  dentro(pequena, { x: 0, y: 0, w: 360, h: 720 });
});

test('conversa: respeita o deslocamento da caixa', () => {
  const caixa = { x: 100, y: 50, w: 720, h: 1440 };
  const r = tela(conversa([m('Mãe', 'oi')]), caixa);
  dentro(r, caixa);
  assert.equal(r.primitivas[0].x, 100);
});

const EMAIL = {
  tipo: 'email-leitura',
  dados: {
    assunto: 'Re: Re: Sobre o depósito da rua do Cais',
    de: { nome: 'Marta Queiroz', endereco: 'marta@cais-seguros.test' },
    para: ['voce@exemplo.test'],
    cc: ['arquivo@cais-seguros.test'],
    data: '14 mar 1999, 02:14',
    corpo: 'Prezado,\n\nSegue o que combinamos.\n\n> Você disse que não havia ninguém.\n>> Eu disse que ninguém foi visto.\n\nAtenciosamente,\nMarta',
    anexos: [{ nome: 'inventario-final.pdf', tamanho: '2,3 MB' }],
    externo: true,
  },
};

test('e-mail: leitura diagrama assunto, remetente, citação em níveis e anexo', () => {
  const r = tela(EMAIL);
  assert.equal(r.suportado, true);
  assert.equal(r.cortadas, 0);
  dentro(r);
  const txt = todosOsTextos(r);
  for (const s of ['depósito', 'Marta Queiroz', 'para voce@exemplo.test', 'Você disse', 'inventario-final.pdf', 'externo']) {
    assert.ok(txt.includes(s), s);
  }
  const barras = r.primitivas.filter(p => p.tipo === 'rect' && p.w < 6 && p.h > 20);
  assert.equal(barras.length, 3, 'uma barra no nível 1 e duas no nível 2');
  assert.ok(r.alturaUsada < 1440);
});

test('e-mail: corpo longo é cortado no fim e conta as linhas cortadas', () => {
  const r = tela({ ...EMAIL, dados: { ...EMAIL.dados, corpo: Array.from({ length: 80 }, (_, i) => `Linha ${i + 1} do corpo da mensagem.`).join('\n') } });
  dentro(r);
  assert.ok(r.cortadas > 0);
  assert.ok(todosOsTextos(r).includes('Linha 1 '));
  assert.ok(!todosOsTextos(r).includes('Linha 80'));
});

test('e-mail: rótulo de phishing e tema escuro', () => {
  const r = tela({ ...EMAIL, tema: 'escuro', dados: { ...EMAIL.dados, rotulo: 'phishing' } });
  dentro(r);
  assert.ok(todosOsTextos(r).includes('phishing'));
  assert.equal(r.primitivas[0].preenche, peleDe('vila-mail', 'escuro').cores.fundo);
});

const CORRENTE = [
  { de: { nome: 'Inês', endereco: 'ines@arquivo.test' }, data: '13 mar 1999 23:47', corpo: 'Preciso das fotos originais.' },
  { de: { nome: 'Arquivo Central' }, data: '14 mar 1999 01:12', assunto: 'Fotografias do rolo 3', para: ['Otávio'], encaminhada: true, corpo: 'Seguem as 12 fotografias.' },
  { de: { nome: 'Otávio' }, data: '14 mar 1999 02:00', corpo: 'Recebi.' },
];

test('e-mail: a corrente cita a anterior por níveis e mostra o bloco da encaminhada', () => {
  const r = tela({ ...EMAIL, dados: { ...EMAIL.dados, corpo: 'Ok.', corrente: CORRENTE, anexos: [] } });
  dentro(r);
  assert.equal(r.cortadas, 0);
  const txt = todosOsTextos(r);
  for (const s of ['Em 14 mar 1999 02:00, Otávio', 'Mensagem encaminhada', 'De:', 'Assunto:', 'Fotografias do rolo 3', 'Em 13 mar 1999 23:47, Inês', 'Preciso das fotos']) {
    assert.ok(txt.includes(s), s);
  }
  // "Recebi." (nível 1), a encaminhada (nível 1) e a de Inês (nível 2)
  const corpoDe = trecho => textos(r).find(t => t.linhas.some(l => l.texto.includes(trecho)));
  assert.ok(corpoDe('Preciso').x > corpoDe('Recebi').x, 'a mais antiga tem mais recuo');
  assert.equal(corpoDe('Seguem').x, corpoDe('Recebi').x, 'a encaminhada não ganha recuo');
});

test('e-mail: anexo com imagem vira miniatura; sem imagem, selo da extensão', () => {
  const r = tela({ ...EMAIL, dados: { ...EMAIL.dados, anexos: [{ nome: 'foto.jpg', imagem: { library: 'casa-foto-x' } }, { nome: 'laudo.pdf' }] } });
  assert.equal(r.primitivas.filter(p => p.tipo === 'imagem' && p.rotulo === 'anexo').length, 1);
  assert.ok(todosOsTextos(r).includes('PDF'));
});

test('e-mail: formato automático vira desktop pela largura, com pastas na lateral', () => {
  const caixaLarga = { x: 0, y: 0, w: 1600, h: 1000 };
  const r = tela(EMAIL, caixaLarga);
  dentro(r, caixaLarga);
  const txt = todosOsTextos(r);
  for (const s of ['Vila Mail', 'Escrever', 'Caixa de entrada', 'Lixeira', 'Pesquisar e-mails']) assert.ok(txt.includes(s), s);
  const celular = tela({ ...EMAIL, dados: { ...EMAIL.dados, formato: 'celular' } }, caixaLarga);
  assert.ok(!todosOsTextos(celular).includes('Lixeira'));
  const desktopEstreito = tela({ ...EMAIL, dados: { ...EMAIL.dados, formato: 'desktop' } });
  assert.ok(todosOsTextos(desktopEstreito).includes('Escrever'));
  dentro(desktopEstreito);
});

test('e-mail impresso: cabeçalho e rodapé do navegador, fundo transparente, sem avisos', () => {
  const pagina = { x: 0, y: 0, w: 1240, h: 1754 };
  const r = tela({ ...EMAIL, pele: 'impresso', dados: { ...EMAIL.dados, impressao: { data: '15/03/1999 08:41' } } }, pagina);
  dentro(r, pagina);
  const txt = todosOsTextos(r);
  for (const s of ['15/03/1999 08:41', 'Vila Mail - Re: Re: Sobre', 'https://vilamail.com.br/mail/', '1/1', 'Para: voce@exemplo.test', '1 anexo']) assert.ok(txt.includes(s), s);
  assert.ok(!txt.includes('externo'), 'a impressão não tem o aviso da tela');
  assert.match(txt, /th=[0-9a-f]{16}/);
  assert.equal(r.primitivas[0].preenche, '#ffffff00');
  const longo = tela({ ...EMAIL, pele: 'impresso', dados: { ...EMAIL.dados, corpo: 'linha\n'.repeat(200) } }, pagina);
  assert.ok(longo.cortadas > 0);
  assert.ok(todosOsTextos(longo).includes('1/2'));
});

const CAIXA_ENTRADA = {
  tipo: 'email-caixa',
  dados: {
    conta: 'Inês',
    busca: 'capela',
    emails: [
      { de: 'Júlia', assunto: 'a Capela velha', previa: 'vi luz na capéla', data: '02:51', estrela: true, anexo: true },
      { de: 'Banco', assunto: 'Transferência', previa: 'R$ 4.800,00', data: '02:14', lido: true, rotulo: 'Finanças' },
      ...Array.from({ length: 20 }, (_, i) => ({ de: `Remetente ${i}`, assunto: `Assunto ${i}`, lido: true })),
    ],
  },
};

test('caixa de entrada: lido e não lido, estrela, anexo, rótulo, busca destacada e corte', () => {
  for (const caixa of [CAIXA, { x: 0, y: 0, w: 1600, h: 1000 }]) {
    const r = tela(CAIXA_ENTRADA, caixa);
    assert.equal(r.suportado, true);
    dentro(r, caixa);
    assert.ok(r.cortadas > 0 && r.cortadas < 22, 'o que não cabe é contado');
    const txt = todosOsTextos(r);
    for (const s of ['Júlia', 'Transferência', 'Finanças']) assert.ok(txt.includes(s), s);
    const peso = trecho => textos(r).find(t => t.linhas.some(l => l.texto.includes(trecho))).peso;
    assert.equal(peso('Júlia'), 700, 'não lido em negrito');
    assert.equal(peso('Banco'), 400);
    assert.ok(r.primitivas.some(p => p.tipo === 'icone' && p.nome === 'estrela-cheia'));
    assert.ok(r.primitivas.some(p => p.tipo === 'icone' && p.nome === 'clipe'));
    const cor = peleDe('vila-mail', 'claro').cores.destaqueBusca;
    assert.equal(r.primitivas.filter(p => p.tipo === 'rect' && p.preenche === cor).length, 2, 'Capela e capéla, sem caixa nem acento');
  }
});

test('caixa de entrada: vazia e no tema escuro não quebra', () => {
  const r = tela({ tipo: 'email-caixa', tema: 'escuro', dados: { formato: 'desktop' } });
  dentro(r);
  assert.ok(todosOsTextos(r).includes('Nenhuma conversa'));
});

const POST = {
  tipo: 'post',
  dados: {
    autor: { nome: 'Dona Lúcia', usuario: 'lucia.cais', verificado: true },
    texto: 'Alguém mais ouviu os sinos às três da manhã? Não existe igreja por aqui.',
    imagem: { library: 'casa-foto-x' },
    local: 'Porto Velho',
    data: '12 de março',
    curtidas: 1342,
    comentarios: 87,
    compartilhamentos: 12,
  },
};

test('post: autor, texto, imagem, ações e contadores formatados', () => {
  const r = tela(POST);
  assert.equal(r.suportado, true);
  assert.equal(r.cortadas, 0);
  dentro(r);
  const txt = todosOsTextos(r);
  for (const s of ['Dona Lúcia', '@lucia.cais', 'sinos', '1.342 curtidas', '87 comentários', '12 de março']) {
    assert.ok(txt.includes(s), s);
  }
  assert.equal(r.primitivas.filter(p => p.tipo === 'imagem' && p.rotulo === 'foto').length, 1);
  for (const nome of ['coracao', 'comentario', 'compartilhar', 'verificado']) {
    assert.ok(r.primitivas.some(p => p.tipo === 'icone' && p.nome === nome), nome);
  }
});

test('post: texto enorme é cortado e a imagem continua dentro da caixa', () => {
  const r = tela({ ...POST, dados: { ...POST.dados, texto: 'texto muito longo '.repeat(100) } });
  dentro(r);
  assert.ok(r.cortadas > 0);
});

test('tipos sem diagramação ainda devolvem só o fundo', () => {
  const r = tela({ tipo: 'lista-conversas' });
  assert.equal(r.suportado, false);
  assert.equal(r.primitivas.length, 1);
  assert.ok(!TIPOS_DIAGRAMADOS.includes('lista-conversas'));
});

test('dados inválidos dão erro com o caminho; caixa inválida também', () => {
  assert.throws(() => tela(conversa([{ de: 'x', texto: 'oi', hora: '25:00' }])), /mensagens\[0\]\.hora/);
  assert.throws(() => tela(conversa([]), { x: 0, y: 0, w: 0, h: 10 }), /caixa/);
  assert.ok(normalizarTela(conversa([])));
});
