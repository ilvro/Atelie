import test from 'node:test';
import assert from 'node:assert/strict';
import { diagramarTela, mascararChave, TIPOS_DIAGRAMADOS, peleDe } from '../src/domain/telas/index.js';

const medir = (s, px) => String(s).length * px * 0.5;
const CAIXA = { x: 0, y: 0, w: 720, h: 1440 };
const tela = (t, caixa = CAIXA) => diagramarTela(t, caixa, medir);
const textos = r => r.primitivas.filter(p => p.tipo === 'texto').flatMap(p => p.linhas.map(l => l.texto)).join('\n');

function dentro(r, caixa = CAIXA) {
  for (const p of r.primitivas) {
    const ok = p.x >= caixa.x - 1e-6 && p.y >= caixa.y - 1e-6 && p.x + p.w <= caixa.x + caixa.w + 1e-6 && p.y + p.h <= caixa.y + caixa.h + 1e-6;
    assert.ok(ok, `primitiva fora da caixa: ${p.tipo} ${JSON.stringify({ x: p.x, y: p.y, w: p.w, h: p.h })}`);
  }
}

const CELULAR = ['bloqueio', 'chamadas', 'localizacao', 'galeria', 'notas-app', 'comprovante'];

test('celular: os seis tipos são diagramados, vazios e nos dois temas', () => {
  for (const tipo of CELULAR) {
    assert.ok(TIPOS_DIAGRAMADOS.includes(tipo), tipo);
    for (const tema of ['claro', 'escuro']) {
      const r = tela({ tipo, tema });
      assert.equal(r.suportado, true, tipo);
      dentro(r);
    }
  }
  assert.equal(peleDe('sistema', 'escuro').familia, 'sistema');
  assert.equal(peleDe('banco', 'claro').familia, 'banco');
});

const BLOQUEIO = {
  tipo: 'bloqueio',
  dados: {
    hora: '03:12', data: 'sexta-feira, 13 de março', bateria: 3, chamadasPerdidas: 14,
    notificacoes: Array.from({ length: 8 }, (_, i) => ({ app: i ? `App ${i}` : 'Tucano', titulo: `Título ${i}`, texto: `aviso ${i} que não devia aparecer na tela`, hora: `02:1${i}` })),
  },
};

test('bloqueio: relógio, data, chamadas perdidas no alto, bateria baixa e a pilha cortada', () => {
  const r = tela(BLOQUEIO);
  dentro(r);
  const txt = textos(r);
  for (const s of ['03:12', 'sexta-feira, 13 de março', '14 chamadas perdidas', '3%', 'Tucano']) assert.ok(txt.includes(s), s);
  assert.ok(txt.indexOf('14 chamadas perdidas') < txt.indexOf('Título 0'), 'as chamadas vêm antes');
  assert.ok(r.cortadas > 0, 'o que não cabe na pilha é contado');
  assert.ok(r.primitivas.some(p => p.tipo === 'rect' && p.preenche === '#ff453a'), 'bateria vermelha');
  const relogio = r.primitivas.find(p => p.tipo === 'texto' && p.linhas.some(l => l.texto === '03:12'));
  assert.ok(relogio.tamanho > 150 && relogio.sombra, 'relógio grande e com sombra');
  const comFoto = tela({ ...BLOQUEIO, dados: { ...BLOQUEIO.dados, papelDeParede: { library: 'casa-foto-x' } } });
  assert.ok(comFoto.primitivas.some(p => p.tipo === 'imagem' && p.rotulo === 'papel'));
  assert.ok(r.primitivas.some(p => p.gradiente), 'sem foto, o papel é um degradê');
});

test('chamadas: perdida em vermelho com as vezes, seções por dia, duração e corte', () => {
  const chamadas = [
    { nome: 'Rita', hora: '02:41', data: 'Hoje', tipo: 'perdida', vezes: 14 },
    { numero: '+55 21 9 8417-0013', hora: '02:20', data: 'Hoje', tipo: 'recebida', duracao: '0:07' },
    { nome: 'Mãe', hora: '23:58', data: 'Ontem', tipo: 'feita', duracao: '3:52' },
    ...Array.from({ length: 20 }, (_, i) => ({ nome: `Contato ${i}`, hora: '10:00', data: 'Ontem' })),
  ];
  const r = tela({ tipo: 'chamadas', dados: { chamadas } });
  dentro(r);
  const txt = textos(r);
  for (const s of ['Recentes', 'Rita (14)', 'Hoje', 'Ontem', '+55 21 9 8417-0013', 'Recebida · 0:07', 'Feita · 3:52']) assert.ok(txt.includes(s), s);
  const rita = r.primitivas.find(p => p.tipo === 'texto' && p.linhas.some(l => l.texto === 'Rita (14)'));
  assert.equal(rita.cor, peleDe('sistema', 'claro').cores.perdida);
  assert.ok(r.primitivas.some(p => p.tipo === 'icone' && p.nome === 'chamada-perdida'));
  assert.ok(r.cortadas > 0 && r.cortadas < chamadas.length);
});

test('localização: mapa com trajeto pela semente, marcadores numerados, deslocamentos e permanência', () => {
  const t = {
    tipo: 'localizacao',
    dados: {
      data: '12 de março',
      lugares: [
        { nome: 'Casa', chegada: '00:00', saida: '07:42' },
        { nome: 'Escola', chegada: '07:58', saida: '12:30', modo: 'onibus' },
        { nome: 'Capela Velha', chegada: '23:47', modo: 'a-pe' },
      ],
    },
  };
  const a = tela(t);
  assert.deepEqual(a, tela(t), 'determinística');
  dentro(a);
  const txt = textos(a);
  for (const s of ['Linha do tempo', '12 de março', '3 lugares · 00:00 – 23:47', 'De ônibus · 16 min', 'A pé · 11 h 17 min', '7 h 42 min']) assert.ok(txt.includes(s), s);
  const mapa = a.primitivas.find(p => p.tipo === 'rect' && p.padrao === 'mapa');
  assert.ok(mapa && mapa.semente);
  const trajeto = a.primitivas.filter(p => p.tipo === 'caminho' && p.traco === peleDe('sistema', 'claro').cores.trajeto);
  assert.equal(trajeto.length, 2, 'uma perna por deslocamento');
  assert.ok(trajeto[1].tracejado, 'a pé é tracejado');
  const outro = tela({ ...t, dados: { ...t.dados, data: '13 de março' } });
  assert.notEqual(outro.primitivas.find(p => p.padrao === 'mapa').semente, mapa.semente, 'outro dia, outro mapa');
  const muitos = tela({ tipo: 'localizacao', dados: { lugares: Array.from({ length: 30 }, (_, i) => ({ nome: `Lugar ${i}`, chegada: '10:00' })) } });
  dentro(muitos);
  assert.ok(muitos.cortadas > 0);
});

test('galeria: grade por dia, vídeo com duração, apagada com os dias e corte', () => {
  const fotos = [
    { imagem: { library: 'a' }, data: 'Ontem' },
    { imagem: { library: 'b' }, data: 'Hoje', apagada: true },
    { imagem: { library: 'c' }, data: 'Hoje', video: '0:42' },
    ...Array.from({ length: 40 }, () => ({ data: 'Hoje' })),
  ];
  const r = tela({ tipo: 'galeria', dados: { fotos } });
  dentro(r);
  const txt = textos(r);
  for (const s of ['Recentes', 'Ontem', 'Hoje', '0:42', '29 dias', 'Selecionar']) assert.ok(txt.includes(s), s);
  assert.ok(r.primitivas.some(p => p.tipo === 'imagem' && p.opacidade !== undefined), 'a apagada fica esmaecida');
  assert.ok(r.cortadas > 0);
  const lixeira = tela({ tipo: 'galeria', dados: { album: 'Excluídos recentemente', fotos: [{}, {}, { data: '3 dias' }] } });
  const t2 = textos(lixeira);
  assert.ok(t2.includes('29 dias') && t2.includes('27 dias') && t2.includes('3 dias'), 'cada item com o seu prazo');
  assert.ok(t2.includes('apagados para sempre'), 'aviso da lixeira');
});

test('notas: lista, nota aberta, tablet com as duas e texto longo cortado', () => {
  const notas = [{ titulo: 'não esquecer', previa: 'a chave fica embaixo do vaso', data: '02:10' }, { titulo: 'senhas', data: 'Ontem' }];
  const lista = tela({ tipo: 'notas-app', dados: { notas } });
  dentro(lista);
  for (const s of ['Notas', 'não esquecer', 'a chave fica embaixo do vaso', '2 notas', 'Nenhum texto adicional']) assert.ok(textos(lista).includes(s), s);
  const aberta = { titulo: 'não esquecer', texto: 'linha da nota '.repeat(300), data: '13 de março às 02:10' };
  const r = tela({ tipo: 'notas-app', dados: { notas, aberta } });
  dentro(r);
  assert.ok(!textos(r).includes('2 notas'), 'no celular, só a nota aberta');
  assert.ok(r.cortadas > 0);
  const tablet = { x: 0, y: 0, w: 1600, h: 1100 };
  const t = tela({ tipo: 'notas-app', dados: { notas, aberta: { ...aberta, texto: 'curta' } } }, tablet);
  dentro(t, tablet);
  assert.ok(textos(t).includes('2 notas') && textos(t).includes('curta'), 'no tablet, as duas');
});

test('comprovante: banco, valor, chave mascarada, id estável e cor da marca pelo nome', () => {
  const t = {
    tipo: 'comprovante',
    dados: {
      banco: 'Banco Aurora', valor: 'R$ 4.800,00', data: '13/03/2024', hora: '02:14',
      para: { nome: 'Carlos M. ME', chave: '123.456.789-01' }, de: { nome: 'Júlia', documento: '41723988510' },
      descricao: 'último pagamento',
    },
  };
  const r = tela(t);
  dentro(r);
  const txt = textos(r);
  for (const s of ['Banco Aurora', 'R$ 4.800,00', '13/03/2024 às 02:14', '***.456.789-**', '***.239.885-**', 'último pagamento', 'Concluída']) assert.ok(txt.includes(s), s);
  const id = /E[0-9A-F]{31}/.exec(txt)?.[0];
  assert.ok(id, 'id da transação gerado');
  assert.ok(textos(tela(t)).includes(id), 'o mesmo id para os mesmos dados');
  const outro = tela({ ...t, dados: { ...t.dados, banco: 'Banco do Vale' } });
  const faixa = res => res.primitivas.find(p => p.tipo === 'rect' && p.w === 720 && p.y === 0 && p.h < 400).preenche;
  assert.notEqual(faixa(r), faixa(outro));
});

test('mascararChave: CPF, telefone, e-mail, CNPJ e o que já vem mascarado', () => {
  assert.equal(mascararChave('123.456.789-01'), '***.456.789-**');
  assert.equal(mascararChave('12345678901'), '***.456.789-**');
  assert.equal(mascararChave('(21) 98417-0013'), '(**) *****-0013');
  assert.equal(mascararChave('+55 21 98417-0013'), '(**) *****-0013');
  assert.equal(mascararChave('joana@mail.com'), 'j****@mail.com');
  assert.equal(mascararChave('12345678000199'), '12.345.678/0001-99');
  assert.equal(mascararChave('***.111.222-**'), '***.111.222-**');
  assert.equal(mascararChave(''), '');
});
