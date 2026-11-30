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
  const r = tela({ tipo: 'terminal' });
  assert.equal(r.suportado, false);
  assert.equal(r.primitivas.length, 1);
  assert.ok(!TIPOS_DIAGRAMADOS.includes('terminal'));
});

test('dados inválidos dão erro com o caminho; caixa inválida também', () => {
  assert.throws(() => tela(conversa([{ de: 'x', texto: 'oi', hora: '25:00' }])), /mensagens\[0\]\.hora/);
  assert.throws(() => tela(conversa([]), { x: 0, y: 0, w: 0, h: 10 }), /caixa/);
  assert.ok(normalizarTela(conversa([])));
});
