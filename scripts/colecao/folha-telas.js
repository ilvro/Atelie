/**
 * Folha de contato das telas (T3 a T7): cada pele × tema, com uma conversa de 15 mensagens que passa por todos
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

/** T7: as telas do próprio celular. */
const bloqueio = (tema, extra = {}) => ({
  tipo: 'bloqueio', pele: 'sistema', tema,
  dados: {
    hora: '03:12', data: 'sexta-feira, 13 de março', bateria: 3, operadora: 'VivaCel', chamadasPerdidas: 14,
    notificacoes: [
      { app: 'Tucano', titulo: 'Rita Moraes', texto: 'NÃO venha. Ele ainda está na rua, parado embaixo do poste.', hora: '02:16' },
      { app: 'Banco Aurora', titulo: 'Transferência recebida', texto: 'Você recebeu R$ 4.800,00 de CARLOS M. ME.', hora: '02:14' },
      { app: 'Calendário', titulo: 'Capela velha', texto: 'Hoje, 03:00 · não ir sozinha', hora: '02:00' },
      { app: 'Mensagens', titulo: '+55 21 9 8417-0013', texto: 'eu sei o que tem no porão', hora: '01:47' },
      { app: 'Vila Mail', titulo: 'Delegado Otávio Prates', texto: 'Re: Arquivo do caso Marques — NÃO encaminhar', hora: '01:12' },
    ],
    ...extra,
  },
});

const chamadas = tema => ({
  tipo: 'chamadas', pele: 'sistema', tema,
  dados: {
    chamadas: [
      { nome: 'Rita Moraes', numero: 'celular', hora: '02:41', data: 'Hoje', tipo: 'perdida', vezes: 14 },
      { numero: '+55 21 9 8417-0013', hora: '02:20', data: 'Hoje', tipo: 'recebida', duracao: '0:07' },
      { nome: 'Rita Moraes', numero: 'celular', hora: '02:11', data: 'Hoje', tipo: 'feita', duracao: '3:52' },
      { nome: 'Mãe', numero: 'casa', hora: '23:58', data: 'Ontem', tipo: 'perdida' },
      { nome: 'Delegado Prates', numero: 'trabalho', hora: '22:10', data: 'Ontem', tipo: 'recebida', duracao: '12:40' },
      { numero: 'Desconhecido', hora: '21:03', data: 'Ontem', tipo: 'perdida', vezes: 3 },
      { nome: 'Júlia Andrade', numero: 'celular', hora: '18:47', data: 'Ontem', tipo: 'feita', duracao: '0:31' },
      { nome: 'Clínica São Lázaro', hora: '10:15', data: 'Ontem', tipo: 'recebida', duracao: '2:05' },
      { nome: 'Júlia Andrade', numero: 'celular', hora: '19:02', data: 'quarta-feira', tipo: 'perdida', vezes: 2 },
    ],
  },
});

const localizacao = tema => ({
  tipo: 'localizacao', pele: 'sistema', tema,
  dados: {
    data: 'quinta-feira, 12 de março',
    lugares: [
      { nome: 'Casa', endereco: 'Rua das Palmeiras, 88', chegada: '00:00', saida: '07:42' },
      { nome: 'Escola Estadual Vila Aurora', endereco: 'Av. Central, 1200', chegada: '07:58', saida: '12:30', modo: 'onibus' },
      { nome: 'Biblioteca Municipal', endereco: 'Praça da Matriz, s/n', chegada: '12:41', saida: '18:04', modo: 'a-pe' },
      { nome: 'Linha do trem (km 14)', endereco: 'Sem endereço', chegada: '18:31', saida: '18:33', modo: 'bicicleta' },
      { nome: 'Capela Velha', endereco: 'Rua das Acácias, 214', chegada: '23:47', modo: 'carro' },
    ],
  },
});

const galeria = (tema, album = 'Recentes') => ({
  tipo: 'galeria', pele: 'sistema', tema,
  dados: {
    album,
    ...(album === 'Recentes' ? {} : { aviso: 'Os itens são apagados para sempre depois de 30 dias.' }),
    fotos: [
      { imagem: foto('lugar-estrada-arvores'), data: 'Ontem' },
      { imagem: foto('retrato-mulher-jovem-franja'), data: 'Ontem' },
      { imagem: foto('lugar-aldeia-igreja'), data: 'Ontem', video: '0:42' },
      { imagem: foto('lugar-casa-branca-inverno'), data: 'Ontem' },
      { imagem: foto('lugar-estacao-trilhos'), data: 'Hoje' },
      { imagem: foto('lugar-igreja-interior'), data: 'Hoje', apagada: true },
      { imagem: foto('lugar-rua-torre'), data: 'Hoje' },
      { imagem: foto('retrato-homem-chapeu-coco'), data: 'Hoje', video: '0:09' },
      { imagem: foto('lugar-casarao-1895'), data: 'Hoje' },
      { imagem: foto('lugar-matriz-coluna'), data: 'Hoje' },
      { imagem: foto('lugar-fabrica-tijolos'), data: 'Hoje' },
    ],
  },
});

const NOTAS = [
  { titulo: 'não esquecer', previa: 'a chave fica embaixo do vaso azul', data: '02:10' },
  { titulo: 'senhas', previa: 'banco: 0417 · e-mail: julia1987', data: 'Ontem' },
  { titulo: 'Capela velha — horários', previa: 'o sino tocou 03:00, 03:00, 03:12 (?)', data: 'quarta-feira' },
  { titulo: 'lista do mercado', previa: 'pão, leite, pilhas, vela, sal grosso', data: '10/03' },
  { titulo: 'trabalho de história', previa: 'livro de registros da paróquia — SUMIU', data: '06/03' },
];

const notas = (tema, aberta = false) => ({
  tipo: 'notas-app', pele: 'sistema', tema,
  dados: {
    notas: NOTAS,
    ...(aberta ? { aberta: { titulo: 'não esquecer', data: '13 de março de 2024 às 02:10', texto: 'a chave fica embaixo do vaso azul, não no tapete.\n\nse eu não voltar até as 4, liga pra Rita. NÃO liga pro delegado.\n\no homem do poste não tem rosto. eu olhei três vezes.' } } : {}),
  },
});

const comprovante = (tema, banco = 'Banco Aurora') => ({
  tipo: 'comprovante', pele: 'banco', tema,
  dados: {
    banco, tipo: 'Transferência instantânea enviada', valor: 'R$ 4.800,00', data: '13 mar. 2024', hora: '02:14',
    para: { nome: 'Carlos M. Marques ME', chave: '(21) 98417-0013', documento: '12.345.678/0001-99', instituicao: 'Cooperativa Vale do Rio' },
    de: { nome: 'Júlia Andrade', documento: '417.239.885-10' },
    descricao: 'último pagamento. depois disso, me deixa em paz',
  },
});

// ── T8: web, social e retrô ──────────────────────────────────────────────────

const noticia = (tema, extra = {}) => ({
  tipo: 'noticia-web', tema,
  dados: {
    veiculo: 'Folha da Vila', url: 'https://www.folhadavila.com.br/cidade/2026/03/estudante-some-a-caminho-de-casa', secao: 'Cidade',
    manchete: 'Estudante some a caminho de casa e polícia encontra bicicleta perto da linha do trem',
    linhaFina: 'Júlia Andrade, 17, saiu da biblioteca municipal às 18h de quinta-feira; família diz que ela nunca usava o atalho pelos trilhos',
    autor: 'Marina Teles', data: '13 mar. 2026, 07h42 · Atualizado há 2 horas',
    imagem: foto('lugar-estacao-trilhos'), legenda: 'A estação desativada de Vila Aurora, onde a bicicleta foi encontrada. Foto: Arquivo/Folha da Vila',
    corpo: 'A Polícia Civil de Vila Aurora investiga o desaparecimento de Júlia Andrade, de 17 anos, vista pela última vez na saída da biblioteca municipal, por volta das 18h de quinta-feira (12).\n\nSegundo colegas, a estudante disse que pegaria o atalho pela linha do trem. A bicicleta dela foi encontrada às 19h30, encostada no muro da estação desativada, com o farol ainda aceso.\n\n"Ela tinha medo daquele lugar. Nunca passava por lá depois que escurecia", disse a mãe, Rita Andrade, à reportagem.\n\nO delegado Otávio Prates afirmou que não descarta nenhuma hipótese. Quem tiver informações pode ligar para o Disque-Denúncia.',
    leiaTambem: ['Moradores relatam luzes na estação abandonada desde fevereiro', 'Prefeitura promete iluminar o atalho dos trilhos "até o fim do ano"', 'Há 30 anos, outro desaparecimento no mesmo trecho nunca foi resolvido'],
    comentarios: [
      { autor: 'Carlos M.', texto: 'Meu avô dizia que ninguém devia passar ali depois das seis. Agora entendo.', data: 'há 1 hora', curtidas: 214 },
      { autor: 'Folha da Vila', texto: 'Carlos, você pode nos contar mais? Escreva para redacao@folhadavila.com.br.', data: 'há 50 min', resposta: true },
      { autor: 'anônimo_77', texto: 'Ela não foi a primeira. Procurem o que aconteceu em 1996.', data: 'há 12 min', curtidas: 38 },
    ],
    anuncio: true, cookies: true, ...extra,
  },
});

const busca = (tema, extra = {}) => ({
  tipo: 'busca', tema,
  dados: {
    termo: 'como saber se alguém está morando no seu sótão',
    resultados: [
      { titulo: '7 sinais de que há alguém vivendo na sua casa sem você saber', url: 'https://www.casaesegura.com.br/dicas/sinais-intruso', trecho: 'Comida que some, portas que você deixou fechadas abertas e barulhos no sótão à noite: veja como saber se alguém está morando escondido no seu sótão.' },
      { titulo: 'Fórum Aurora — barulho no forro toda noite às 3h, alguém mais?', url: 'https://forumaurora.net/viewtopic.php?t=4417', trecho: 'Moro sozinha há dois anos e de uns meses pra cá ouço passos no sótão sempre às 3h. Já chamei dedetizador, disse que não é rato...' },
      { titulo: 'Homem vivia escondido no sótão de família por meses', url: 'https://folhadavila.com.br/policia/homem-sotao', trecho: 'A família só percebeu quando a câmera do bebê gravou um vulto descendo do alçapão durante a madrugada.' },
      { titulo: 'Como instalar uma câmera escondida no sótão', url: 'https://www.tecnovale.com/tutoriais/camera-sotao', trecho: 'Passo a passo para monitorar o sótão pelo celular, com detector de movimento e gravação noturna.' },
    ],
    sugestoes: ['passos no sótão à noite', 'alguém mexeu nas minhas coisas', 'como trocar a fechadura sozinho'],
    ...extra,
  },
});

const historico = (tema, extra = {}) => ({
  tipo: 'historico', tema,
  dados: {
    data: 'Hoje – sexta-feira, 13 de março de 2026',
    entradas: [
      { hora: '03:41', titulo: 'como apagar o histórico de outra pessoa', url: 'https://farol.com/busca?q=apagar+historico' },
      { hora: '03:38', titulo: 'Rita Andrade (@rita.andrade) • Retrato', url: 'https://retrato.app/rita.andrade' },
      { hora: '03:22', titulo: 'quanto tempo o corpo leva para - Farol', url: 'https://farol.com/busca?q=quanto+tempo+o+corpo' },
      { hora: '03:15', titulo: 'Mapa da linha férrea desativada de Vila Aurora', url: 'https://mapas.vila.gov.br/ferrovia' },
      { hora: '03:02', titulo: 'Estudante some a caminho de casa — Folha da Vila', url: 'https://folhadavila.com.br/cidade/estudante-some' },
      { hora: '02:58', titulo: 'cal virgem onde comprar 24 horas', url: 'https://farol.com/busca?q=cal+virgem' },
      { hora: '23:10', titulo: 'Vila Mail — Caixa de entrada (3)', url: 'https://vilamail.com/caixa', data: 'Ontem – quinta-feira, 12 de março de 2026' },
      { hora: '22:47', titulo: 'Horários do último trem — Linha Aurora', url: 'https://trens.vila.gov.br/horarios' },
    ],
    ...extra,
  },
});

const forum = (tema, extra = {}) => ({
  tipo: 'forum', tema,
  dados: {
    forum: 'Fórum Aurora', secao: 'Assuntos estranhos', topico: 'Barulho no forro toda noite às 3h, alguém mais?',
    posts: [
      { autor: 'lua_cheia82', cargo: 'Membro novo', data: 'Qua 14 Mar, 2007 03:12', texto: 'Moro sozinha há dois anos e de uns meses pra cá ouço passos no sótão sempre às 3h. Já chamei dedetizador, disse que não é rato. Hoje achei a escada do alçapão abaixada.\n\nAlguém mais da Vila Aurora passou por isso?', assinatura: '~ a lua sabe ~' },
      { autor: 'Velho_Prates', cargo: 'Moderador', data: 'Qua 14 Mar, 2007 09:40', texto: '> lua_cheia82 escreveu:\n> Hoje achei a escada do alçapão abaixada.\nNão suba lá sozinha. Chame alguém e, se puder, saia de casa hoje. Te mandei uma mensagem particular.', assinatura: 'As regras do fórum estão no tópico fixo. Leia antes de postar.', editado: 'por Velho_Prates em Qua 14 Mar, 2007 09:52, editado 2 vezes no total' },
      { autor: 'cético_de_plantão', data: 'Qua 14 Mar, 2007 11:03', texto: 'Casa velha estala com a mudança de temperatura. Aposto que é isso.' },
    ],
    ...extra,
  },
});

const perfil = (pele, tema) => ({
  tipo: 'perfil', pele, tema,
  dados: {
    nome: 'Júlia Andrade', usuario: 'ju.andrade', verificado: false, avatar: foto('retrato-mulher-jovem-franja'),
    bio: 'aurora • 17 • biblioteca > tudo\nnão me procurem depois das seis 🌙', link: 'linktr.ee/ju.andrade',
    publicacoes: 214, seguidores: 1284, seguindo: 391,
    fotos: ['lugar-estacao-trilhos', 'lugar-estrada-arvores', 'lugar-casa-branca-inverno', 'lugar-rua-torre', 'lugar-igreja-interior', 'lugar-aldeia-igreja', 'lugar-catedral-praca', 'lugar-rio-obra', 'lugar-mansao-colunas', 'lugar-casarao-1895', 'lugar-fabrica-tijolos', 'lugar-porto-industrial'].map(foto),
  },
});

const comentarios = (pele, tema) => ({
  tipo: 'comentarios', pele, tema,
  dados: {
    post: { autor: 'Júlia Andrade', texto: 'alguém sabe de quem é essa casa? a luz do sótão acende toda noite' },
    comentarios: [
      { autor: 'Bia Souza', texto: 'ju isso é a casa dos Moraes, tá vazia desde 96', data: '2 h', curtidas: 41 },
      { autor: 'Júlia Andrade', texto: 'mas eu vi alguém na janela ontem', data: '2 h', resposta: true, curtidas: 3 },
      { autor: 'Léo', texto: 'para de ir lá sozinha', data: '1 h', curtidas: 12 },
      { autor: 'usuario_4417', texto: 'Ela vai voltar. Ela sempre volta.', data: '3 min' },
      { autor: 'Caio R.', texto: 'quem é esse perfil?? ninguém segue ele', data: '1 min', resposta: true },
    ],
  },
});

const smsRetro = tema => ({
  tipo: 'sms-retro', tema,
  dados: {
    contato: 'Rita', operadora: 'Aurora Cel',
    mensagens: [
      { de: 'Rita', texto: 'vc ta acordado?', hora: '02:03' },
      { de: 'eu', texto: 'to. q foi', hora: '02:05' },
      { de: 'Rita', texto: 'tem alguem no quintal. nao liga a luz', hora: '02:06' },
      { de: 'Rita', texto: 'ele ta olhando pra janela do seu quarto', hora: '02:09' },
    ],
  },
});

const pager = tema => ({
  tipo: 'pager', tema,
  dados: { mensagens: [{ texto: 'LIGUE P/ CASA', hora: '23:50' }, { texto: '911 911 911', hora: '01:12' }, { texto: 'NAO VOLTE PELA ESTRADA VELHA. ELES SABEM DO CARRO', hora: '02:14', de: '555-0199' }] },
});

const irc = tema => ({
  tipo: 'irc', tema,
  dados: {
    servidor: 'irc.auroranet.org', canal: '#vila-aurora', topico: 'bem-vindos ao canal da vila | regras: sem flood | reunião sexta 22h',
    nicks: ['@Velho_Prates', '+lua_cheia', 'caio_r', 'bia', 'ghost_4417', 'Leo`', 'marina_t', 'zumbi99'],
    linhas: [
      { hora: '02:01', nick: 'lua_cheia', texto: 'alguém acordado?' },
      { hora: '02:02', nick: 'caio_r', texto: 'eu. não consigo dormir com esse barulho de trem' },
      { hora: '02:02', nick: 'lua_cheia', texto: 'caio... a linha tá desativada desde 98' },
      { hora: '02:03', nick: 'caio_r', tipo: 'acao', texto: 'olha pela janela' },
      { hora: '02:04', nick: 'ghost_4417', tipo: 'entrada', texto: '(~nobody@200.141.0.13) entrou em #vila-aurora' },
      { hora: '02:04', nick: 'ghost_4417', texto: 'o trem das 2h05 ainda passa. só pra quem precisa ir.' },
      { hora: '02:05', tipo: 'sistema', texto: 'Velho_Prates define o modo: +m' },
      { hora: '02:05', nick: 'caio_r', tipo: 'saida', texto: '(Conexão perdida)' },
    ],
  },
});

const terminal = (fosforo, tema = 'claro') => ({
  tipo: 'terminal', tema,
  dados: {
    titulo: 'SISTEMA DE ARQUIVOS DA DELEGACIA — VILA AURORA', prompt: 'C:\\CASOS>',
    linhas: ['C:\\CASOS> dir 1996', '', ' Volume na unidade C: ARQUIVO', ' Pasta de C:\\CASOS\\1996', '', 'MORAES   TXT     4.112  14/03/96  03:12', 'MORAES   JPG   182.551  14/03/96  03:15', 'TRILHOS  DOC    20.480  15/03/96  10:40', 'PRATES   ---         0  ??/??/??  ??:??', '        4 arquivo(s)    207.143 bytes', '', 'C:\\CASOS> type 1996\\PRATES', 'ERRO: acesso negado. Este registro foi lacrado por ordem judicial.'],
    cursor: true, fosforo,
  },
});

const janela = (tipo, tema = 'claro') => ({
  tipo: 'janela-retro', tema,
  dados: tipo === 'arquivos'
    ? {
      titulo: 'C:\\Meus documentos\\Fotos 1996', tipo: 'arquivos', sistema: 'Aurora 97',
      arquivos: [
        { nome: 'Aniversario', data: '02/03/96 18:22' },
        { nome: 'casa_moraes_01.jpg', tamanho: '182 KB', data: '13/03/96 22:41' },
        { nome: 'casa_moraes_02.jpg', tamanho: '176 KB', data: '13/03/96 22:43' },
        { nome: 'casa_moraes_03.jpg', data: '14/03/96 03:12', corrompido: true },
        { nome: 'leia-me.txt', tamanho: '1 KB', data: '14/03/96 03:20' },
        { nome: 'visualizador.exe', tamanho: '412 KB', data: '01/01/96 12:00' },
      ],
      mensagem: 'Não é possível abrir casa_moraes_03.jpg. O arquivo está danificado ou foi alterado depois de ser gravado.',
      botoes: ['OK'],
    }
    : { titulo: tipo === 'aviso' ? 'Aviso' : 'Erro fatal', tipo, sistema: 'Aurora 97', mensagem: tipo === 'aviso' ? 'Outra pessoa está usando este computador.\nDeseja desconectá-la e continuar?' : 'O programa DIARIO.EXE executou uma operação ilegal e será fechado.\n\nSe o problema persistir, não abra o arquivo 13-03.DOC.', botoes: tipo === 'aviso' ? ['Sim', 'Não'] : ['Fechar', 'Detalhes >>'] },
});

const cctv = (tema, img = 'lugar-rua-torre') => ({
  tipo: 'cctv', tema,
  dados: { camera: 'CAM 03', local: 'Estação Aurora · plataforma 2', data: '13-03-2026', hora: '02:05:17', imagem: img ? foto(img) : null, gravando: true },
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
  ['bloqueio · claro', bloqueio('claro')],
  ['bloqueio · foto', bloqueio('escuro', { papelDeParede: foto('lugar-estrada-arvores') })],
  ['chamadas · claro', chamadas('claro')],
  ['chamadas · escuro', chamadas('escuro')],
  ['localizacao · claro', localizacao('claro')],
  ['localizacao · escuro', localizacao('escuro')],
  ['galeria · claro', galeria('claro')],
  ['galeria · excluídos', galeria('escuro', 'Excluídos recentemente')],
  ['notas · lista', notas('claro')],
  ['notas · aberta', notas('escuro', true)],
  ['comprovante · claro', comprovante('claro')],
  ['comprovante · escuro', comprovante('escuro', 'Banco do Vale')],
  ['noticia · claro', noticia('claro')],
  ['noticia · escuro', noticia('escuro', { cookies: false })],
  ['busca · claro', busca('claro')],
  ['busca · escuro', busca('escuro')],
  ['historico · claro', historico('claro')],
  ['historico · escuro', historico('escuro')],
  ['forum · claro', forum('claro')],
  ['forum · escuro', forum('escuro')],
  ['perfil · retrato', perfil('retrato', 'claro')],
  ['perfil · mural', perfil('mural', 'escuro')],
  ['comentarios · mural', comentarios('mural', 'claro')],
  ['comentarios · retrato', comentarios('retrato', 'escuro')],
  ['sms-retro · claro', smsRetro('claro')],
  ['pager · escuro', pager('escuro')],
  ['irc · claro', irc('claro')],
  ['irc · escuro', irc('escuro')],
  ['terminal · verde', terminal('verde')],
  ['terminal · âmbar', terminal('ambar', 'escuro')],
  ['janela · erro', janela('erro')],
  ['janela · arquivos', janela('arquivos', 'escuro')],
  ['cctv', cctv('claro')],
  ['cctv · sem imagem', cctv('escuro', null)],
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

  // T7: o celular além do chat
  for (const [nome, tela, w, h] of [
    ['bloqueio', bloqueio('claro'), 720, 1440],
    ['bloqueio-foto', bloqueio('escuro', { papelDeParede: foto('lugar-estrada-arvores') }), 720, 1440],
    ['chamadas', chamadas('claro'), 720, 1440],
    ['localizacao', localizacao('claro'), 720, 1440],
    ['localizacao-escuro', localizacao('escuro'), 720, 1440],
    ['galeria', galeria('claro'), 720, 1440],
    ['galeria-excluidos', galeria('escuro', 'Excluídos recentemente'), 720, 1440],
    ['notas', notas('claro'), 720, 1440],
    ['notas-aberta', notas('claro', true), 720, 1440],
    ['notas-tablet', notas('escuro', true), 1600, 1100],
    ['comprovante', comprovante('claro'), 720, 1440],
  ]) {
    const { url } = await render(documento(nome, tela, h, w), 1);
    await fs.writeFile(path.join(refDir, `telas-detalhe-${nome}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }

  // T8: web, social e retrô
  for (const [nome, tela, w, h] of [
    ['noticia', noticia('claro'), 720, 2400],
    ['noticia-desktop', noticia('claro'), 1600, 1000],
    ['noticia-desktop-escuro', noticia('escuro', { cookies: false }), 1600, 1400],
    ['busca', busca('claro'), 720, 1440],
    ['busca-desktop', busca('claro'), 1600, 1000],
    ['historico', historico('claro'), 720, 1440],
    ['historico-desktop', historico('escuro'), 1600, 1000],
    ['forum', forum('claro'), 1600, 1300],
    ['forum-celular', forum('escuro'), 720, 1440],
    ['perfil-retrato', perfil('retrato', 'claro'), 720, 1440],
    ['perfil-mural', perfil('mural', 'escuro'), 720, 1440],
    ['comentarios', comentarios('mural', 'claro'), 720, 1440],
    ['comentarios-retrato', comentarios('retrato', 'escuro'), 720, 1440],
    ['sms-retro', smsRetro('claro'), 576, 480],
    ['pager', pager('claro'), 720, 272],
    ['irc', irc('claro'), 1400, 840],
    ['irc-escuro', irc('escuro'), 720, 1000],
    ['terminal', terminal('verde'), 1400, 1040],
    ['terminal-ambar', terminal('ambar'), 1400, 1040],
    ['janela-erro', janela('erro'), 1400, 1040],
    ['janela-aviso', janela('aviso', 'escuro'), 1400, 1040],
    ['janela-arquivos', janela('arquivos'), 1400, 1040],
    ['cctv', cctv('claro'), 1280, 960],
  ]) {
    const { url } = await render(documento(nome, tela, h, w), 1);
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
