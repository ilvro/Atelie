import test from 'node:test';
import assert from 'node:assert/strict';
import { diagramarTela, TIPOS_DIAGRAMADOS, TELA_TIPOS } from '../src/domain/telas/index.js';
import { abreviaNumero } from '../src/domain/telas/base.js';
import { partesDaUrl, trechosDoPost, clarear } from '../src/domain/telas/web.js';
import { tipoDoArquivo, pontos } from '../src/domain/telas/retro.js';

const medir = (s, px) => String(s).length * px * 0.5;
const CAIXA = { x: 0, y: 0, w: 720, h: 1440 };
const DESKTOP = { x: 0, y: 0, w: 1600, h: 1000 };
const tela = (t, caixa = CAIXA) => diagramarTela(t, caixa, medir);
const textos = r => r.primitivas.filter(p => p.tipo === 'texto').flatMap(p => p.linhas.map(l => l.texto)).join('\n');

function dentro(r, caixa = CAIXA) {
  for (const p of r.primitivas) {
    const ok = p.x >= caixa.x - 1e-6 && p.y >= caixa.y - 1e-6 && p.x + p.w <= caixa.x + caixa.w + 1e-6 && p.y + p.h <= caixa.y + caixa.h + 1e-6;
    assert.ok(ok, `primitiva fora da caixa: ${p.tipo} ${JSON.stringify({ x: p.x, y: p.y, w: p.w, h: p.h })}`);
  }
}

const T8 = ['noticia-web', 'perfil', 'comentarios', 'forum', 'busca', 'historico', 'sms-retro', 'pager', 'irc', 'terminal', 'janela-retro', 'cctv'];

test('T8: os doze tipos são diagramados, vazios, nos dois temas, no celular e no desktop', () => {
  for (const tipo of T8) {
    assert.ok(TIPOS_DIAGRAMADOS.includes(tipo), tipo);
    for (const tema of ['claro', 'escuro']) {
      for (const caixa of [CAIXA, DESKTOP]) {
        const r = tela({ tipo, tema }, caixa);
        assert.equal(r.suportado, true, tipo);
        dentro(r, caixa);
      }
    }
  }
  assert.deepEqual(TELA_TIPOS.filter(t => !TIPOS_DIAGRAMADOS.includes(t)), ['lista-conversas']);
});

const NOTICIA = {
  tipo: 'noticia-web',
  dados: {
    veiculo: 'Folha da Vila', url: 'https://www.folhadavila.com.br/cidade/estudante-some', secao: 'Cidade', manchete: 'Estudante some a caminho de casa',
    linhaFina: 'A bicicleta foi encontrada perto da linha do trem', autor: 'Marina Teles', data: '13 mar. 2026', imagem: { library: 'casa-foto-x' }, legenda: 'A estação.',
    corpo: 'Primeiro parágrafo.\n\nSegundo parágrafo.', leiaTambem: ['Outra notícia'], comentarios: [{ autor: 'Carlos', texto: 'Comentário' }], anuncio: true, cookies: true,
  },
};

test('notícia: manchete, linha fina, foto, anúncio, comentários e cookies; desktop com lateral', () => {
  const ALTA = { x: 0, y: 0, w: 720, h: 3200 };
  const r = tela(NOTICIA, ALTA);
  dentro(r, ALTA);
  const txt = textos(r).replace(/\n/g, ' ');
  for (const s of ['Folha da Vila', 'Estudante some a caminho de casa', 'Por Marina Teles', 'PUBLICIDADE', 'Leia também', 'Comentários (1)', 'Aceitar', 'folhadavila.com.br']) assert.ok(txt.includes(s), s);
  assert.ok(r.primitivas.some(p => p.tipo === 'imagem' && p.rotulo === 'foto'));
  assert.ok(r.primitivas.some(p => p.tipo === 'texto' && p.fonte === 'tela-titulo'), 'manchete em serifa de título');
  const d = tela(NOTICIA, DESKTOP);
  dentro(d, DESKTOP);
  assert.ok(textos(d).includes('Mais lidas'), 'no desktop, a lateral');
  assert.ok(textos(d).includes('Nova guia'), 'moldura de desktop');
  const longo = tela({ ...NOTICIA, dados: { ...NOTICIA.dados, corpo: 'texto longo '.repeat(400) } });
  assert.ok(longo.cortadas > 0);
});

test('busca: termo na caixa, resultados com domínio e o termo em negrito no trecho', () => {
  const r = tela({ tipo: 'busca', dados: { termo: 'sótão escondido', resultados: [{ titulo: 'Título', url: 'https://casa.com.br/a/b', trecho: 'alguém no sotao à noite' }], sugestoes: ['passos'] } });
  dentro(r);
  const txt = textos(r);
  for (const s of ['sótão escondido', 'Título', 'https://casa.com.br › a › b', 'Pesquisas relacionadas', 'passos']) assert.ok(txt.includes(s), s);
  assert.ok(r.primitivas.some(p => p.tipo === 'texto' && p.peso === 700 && p.linhas[0].texto === 'sotao'), 'termo destacado sem acento');
});

test('histórico: seções por data (que valem para as seguintes) e a hora de cada entrada', () => {
  const dados = { data: 'Hoje', entradas: [{ hora: '03:41', titulo: 'A' }, { hora: '23:10', titulo: 'B', data: 'Ontem' }, { hora: '22:00', titulo: 'C' }] };
  for (const caixa of [CAIXA, DESKTOP]) {
    const txt = textos(tela({ tipo: 'historico', dados }, caixa));
    assert.equal(txt.split('\n').filter(l => l === 'Hoje').length, 1, 'a entrada sem data fica em Ontem');
    for (const s of ['Ontem', '03:41', '22:00']) assert.ok(txt.includes(s), s);
  }
});

test('fórum: citação, assinatura e "editado pela última vez"; nos dois formatos', () => {
  assert.deepEqual(trechosDoPost('> Ana escreveu:\n> oi\nresposta'), [{ tipo: 'citacao', texto: 'Ana escreveu:\noi' }, { tipo: 'texto', texto: 'resposta' }]);
  const dados = { forum: 'Fórum Aurora', topico: 'Tópico', posts: [{ autor: 'Ana', texto: '> Bia escreveu:\n> oi\nresposta', assinatura: 'assinatura', editado: 'por Ana em 2007' }] };
  for (const caixa of [CAIXA, DESKTOP]) {
    const r = tela({ tipo: 'forum', dados }, caixa);
    dentro(r, caixa);
    const txt = textos(r);
    for (const s of ['Bia escreveu:', 'resposta', 'assinatura', 'Editado pela última vez por Ana em 2007', 'Responder']) assert.ok(txt.includes(s), s);
  }
});

test('perfil e comentários: números abreviados, grade cortada e respostas recuadas', () => {
  assert.equal(abreviaNumero(980), '980');
  assert.equal(abreviaNumero(12400), '12,4 mil');
  assert.equal(abreviaNumero(1250000), '1,2 mi');
  const fotos = Array.from({ length: 30 }, (_, i) => ({ library: `f${i}` }));
  for (const pele of ['retrato', 'mural']) {
    const r = tela({ tipo: 'perfil', pele, dados: { nome: 'Júlia', usuario: 'ju', seguidores: 12400, fotos } });
    dentro(r);
    assert.ok(textos(r).includes('12,4 mil'), pele);
    assert.ok(r.cortadas > 0, 'as fotos que não cabem são contadas');
  }
  const c = tela({ tipo: 'comentarios', dados: { post: { autor: 'Júlia', texto: 'oi' }, comentarios: [{ autor: 'Bia', texto: 'a' }, { autor: 'Léo', texto: 'b', resposta: true }] } });
  dentro(c);
  const nomes = c.primitivas.filter(p => p.tipo === 'texto' && ['Bia', 'Léo'].includes(p.linhas[0].texto));
  assert.ok(nomes[1].x > nomes[0].x, 'a resposta vem recuada');
});

test('SMS retrô e pager: visor de pontos, as últimas mensagens e o contador', () => {
  assert.equal(pontos(['##.#'], 0, 0, 2, '#000').length, 2, 'pontos vizinhos viram um retângulo');
  const msgs = Array.from({ length: 12 }, (_, i) => ({ de: i % 2 ? 'eu' : 'Rita', texto: `mensagem ${i}`, hora: `02:${String(i).padStart(2, '0')}` }));
  const r = tela({ tipo: 'sms-retro', dados: { contato: 'Rita', mensagens: msgs } }, { x: 0, y: 0, w: 576, h: 480 });
  const txt = textos(r);
  assert.ok(txt.includes('mensagem 11') && !txt.includes('mensagem 0\n'), 'mostra o fim');
  assert.ok(r.cortadas > 0);
  assert.ok(r.primitivas.some(p => p.padrao === 'lcd'));
  assert.ok(r.primitivas.every(p => p.tipo !== 'texto' || p.fonte === 'tela-pixel'));
  const pg = tela({ tipo: 'pager', dados: { mensagens: [{ texto: 'um' }, { texto: 'ligue já', de: '555', hora: '02:14' }] } }, { x: 0, y: 0, w: 720, h: 272 });
  const tp = textos(pg);
  assert.ok(tp.includes('DE: 555') && tp.includes('LIGUE JÁ') && tp.includes('2/2'));
  assert.equal(pg.cortadas, 1, 'a mensagem anterior fica fora do visor');
});

test('IRC: nick, ação, entrada e saída; mostra o fim; lista de nicks só na janela larga', () => {
  const linhas = [
    ...Array.from({ length: 60 }, (_, i) => ({ hora: '01:00', nick: 'bia', texto: `linha ${i}` })),
    { nick: 'caio', tipo: 'acao', texto: 'olha pela janela' },
    { nick: 'ghost', tipo: 'entrada', texto: 'entrou' },
    { tipo: 'sistema', texto: 'modo +m' },
  ];
  const r = tela({ tipo: 'irc', dados: { canal: '#vila', nicks: ['@prates', 'bia'], linhas } });
  dentro(r);
  const txt = textos(r);
  for (const s of ['* caio', 'olha pela janela', '--> ghost', '-!-', 'modo +m', '#vila']) assert.ok(txt.includes(s), s);
  assert.ok(r.cortadas > 0 && !txt.includes('linha 0\n'));
  assert.ok(!txt.includes('2 usuários'), 'sem lista no celular');
  assert.ok(textos(tela({ tipo: 'irc', dados: { canal: '#vila', nicks: ['@prates', 'bia'], linhas } }, DESKTOP)).includes('2 usuários'));
});

test('terminal: quebra na coluna guardando os espaços, brilho na cor do fósforo e cursor', () => {
  const r = tela({ tipo: 'terminal', dados: { titulo: 'SISTEMA', linhas: ['MORAES   TXT     4.112', 'x'.repeat(200)], fosforo: 'ambar', prompt: 'C:\\>' } }, DESKTOP);
  dentro(r, DESKTOP);
  const txt = textos(r);
  assert.ok(txt.includes('MORAES   TXT     4.112'), 'espaços preservados');
  assert.ok(txt.includes('C:\\>') && txt.includes('SISTEMA'));
  assert.ok(r.primitivas.some(p => p.tipo === 'texto' && p.sombra?.includes('255, 181, 58')), 'brilho âmbar');
  assert.ok(r.primitivas.some(p => p.padrao === 'linhas'), 'linhas de varredura');
  const muitas = tela({ tipo: 'terminal', dados: { linhas: Array.from({ length: 100 }, (_, i) => `l${i}`) } });
  assert.ok(muitas.cortadas > 0 && textos(muitas).includes('l99'), 'mostra o fim');
});

test('janela retrô: diálogo com ícone e botões; explorador com o corrompido selecionado', () => {
  assert.equal(tipoDoArquivo({ nome: 'foto.jpg' }).tipo, 'Imagem');
  assert.equal(tipoDoArquivo({ nome: 'Fotos' }).desenho, 'pasta');
  assert.equal(tipoDoArquivo({ nome: 'x.jpg', corrompido: true }).desenho, 'corrompido');
  const e = tela({ tipo: 'janela-retro', dados: { titulo: 'Erro', mensagem: 'Falhou às 03:12.', botoes: ['OK', 'Cancelar'], sistema: 'Aurora 97' } }, DESKTOP);
  dentro(e, DESKTOP);
  for (const s of ['Erro', 'Falhou às 03:12.', 'OK', 'Cancelar', 'Aurora 97', '03:12']) assert.ok(textos(e).includes(s), s);
  const a = tela({ tipo: 'janela-retro', dados: { titulo: 'C:\\Fotos', tipo: 'arquivos', arquivos: [{ nome: 'a.jpg', tamanho: '1 KB' }, { nome: 'b.jpg', corrompido: true }] } }, DESKTOP);
  dentro(a, DESKTOP);
  const ta = textos(a);
  for (const s of ['Nome', 'Tamanho', 'Arquivo corrompido', '0 KB', '2 objetos', '1 arquivo não pôde ser lido']) assert.ok(ta.includes(s), s);
});

test('câmera: foto filtrada, texto com contorno, REC e data e hora', () => {
  const r = tela({ tipo: 'cctv', dados: { camera: 'CAM 03', data: '13-03-2026', hora: '02:05:17', imagem: { library: 'casa-foto-x' }, local: 'Estação' } }, DESKTOP);
  dentro(r, DESKTOP);
  const txt = textos(r);
  for (const s of ['CAM 03', 'REC', '13-03-2026 02:05:17', 'ESTAÇÃO']) assert.ok(txt.includes(s), s);
  const img = r.primitivas.find(p => p.tipo === 'imagem');
  assert.equal(img.filtro.cinza, 1);
  assert.ok(r.primitivas.filter(p => p.tipo === 'texto').every(p => p.contorno));
  const a = tela({ tipo: 'cctv', dados: { camera: 'CAM 03', data: 'x', hora: '02:05:17' } }, DESKTOP);
  const b = tela({ tipo: 'cctv', dados: { camera: 'CAM 03', data: 'x', hora: '02:05:17' } }, DESKTOP);
  assert.deepEqual(a, b, 'determinístico');
});

test('auxiliares da web: partes da URL e a marca clareada no escuro', () => {
  assert.deepEqual(partesDaUrl('https://www.folha.com.br/a/b?x=1'), { host: 'folha.com.br', caminho: ['a', 'b'] });
  assert.deepEqual(partesDaUrl(''), { host: '', caminho: [] });
  assert.equal(clarear('#000000', 0.5), '#808080');
});
