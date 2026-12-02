/**
 * Lote T · modelos feitos com a camada `tela` (Frente T do plano Ofício e Telas). Os dados da tela refluem
 * quando alguém edita o campo; o papel, o envelhecimento e a segunda mão ficam por cima e por baixo.
 *
 * T10: os modelos digitais antigos (balões desenhados à mão, camada por camada) foram refeitos aqui com `tela`,
 * mantendo o id e os rótulos dos campos. Um campo pode apontar para um trecho dos dados (`caminho`): "Contato"
 * é `contato.nome`, "Mensagens" é o roteiro da conversa, "Para" é a lista de destinatários separada por vírgula.
 */
import { A4, T, IMG, BOX, base, modelo } from './montagem.js';
import { items as aparelhosDaCasa } from '../vectors/aparelhos.js';
import { items as interfacesDaCasa } from '../vectors/interfaces.js';
import { areaDaTela, seguroEmPt } from '../../../src/domain/telas/encaixar.js';
import { tamanhoDaTela } from '../../../src/domain/telas/editar.js';

const ITENS = [...aparelhosDaCasa(), ...interfacesDaCasa()];
const item = id => {
  const it = ITENS.find(i => i.id === id);
  if (!it?.meta?.tela) throw new Error(`lote-t: ${id} não é um aparelho com meta.tela`);
  return it;
};
const foto = id => ({ library: `casa-foto-${id}` });
const campos = pares => Object.entries(pares).map(([label, caminho]) => ({ label, caminho }));

/** A camada `tela` (o `camadasDe` normaliza os dados pelo esquema do tipo). `o.campos`: `{ rótulo: caminho }`. */
const TELA = (name, tela, box, o = {}) => ({
  kind: 'tela', name, x: box.x, y: box.y, width: box.w, height: box.h, rotation: o.rot ?? 0,
  ...(o.blend ? { blend: o.blend } : {}), ...(o.field ? { _field: o.field } : {}), ...(o.campos ? { _fields: campos(o.campos) } : {}),
  tela,
});

/** Só o print: a página é a tela no tamanho natural do tipo. */
function print(tela, o = {}) {
  const tam = o.tam ?? tamanhoDaTela(tela.tipo, tela.dados);
  return { page: { width: tam.width, height: tam.height }, layers: [TELA('Tela', tela, { x: 0, y: 0, w: tam.width, h: tam.height }, o)] };
}

/**
 * A tela dentro de um aparelho da casa, sobre uma superfície (ou uma cor). A janela vem de `meta.tela`;
 * a escala da interface segue a largura da janela contra o tamanho natural do tipo.
 * `o`: `aparelho`, `page`, `x`, `y`, `w` (largura do aparelho), `rot`, `fundo` (id de superfície ou #cor), `rachada` ({ x, y, raios, seed }).
 */
function noAparelho(tela, o) {
  const it = item(o.aparelho);
  const w = o.w ?? it.width;
  const h = Math.round((it.height * w) / it.width);
  const aparelho = { x: o.x, y: o.y, width: w, height: h, rotation: o.rot ?? 0, image: {} };
  const area = areaDaTela(aparelho, it);
  const natural = o.natural ?? tamanhoDaTela(tela.tipo, tela.dados, { largo: area.width > area.height });
  const escala = Math.min(4, Math.max(0.25, Math.round((area.width / natural.width) * 100) / 100));
  const fundo = o.fundo ?? 'casa-superficie-wood026';
  const layers = [
    fundo.startsWith('#') ? BOX('Fundo', { x: 0, y: 0, w: o.page.width, h: o.page.height }, { fill: fundo }) : IMG('Mesa', fundo, { x: 0, y: 0, w: o.page.width, h: o.page.height }, { fit: 'cover' }),
    ...(o.antes ?? []),
  ];
  const { seguro } = seguroEmPt(area, escala);
  const camadaTela = TELA('Tela', { ...tela, escala, ...(seguro ? { seguro } : {}) }, { x: area.x, y: area.y, w: area.width, h: area.height }, { rot: area.rotation, campos: o.campos, field: o.field });
  const camadaAparelho = IMG('Aparelho', it.id, { x: o.x, y: o.y, w, h }, { rot: o.rot ?? 0 });
  // Os aparelhos (`casa-aparelho-*`) têm a janela vazada e vão por cima da tela; as molduras de interface antigas são opacas.
  layers.push(...(it.id.startsWith('casa-interface-') ? [camadaAparelho, camadaTela] : [camadaTela, camadaAparelho]));
  if (o.rachada) {
    layers.push({
      kind: 'effect', name: 'Tela rachada', x: area.x, y: area.y, width: area.width, height: area.height, rotation: area.rotation,
      effect: { type: 'tela-rachada', seed: o.rachada.seed ?? 7, amount: 0.75, params: { x: o.rachada.x ?? 0.7, y: o.rachada.y ?? 0.25, raios: o.rachada.raios ?? 14, raio: area.raio } },
    });
  }
  return { page: o.page, layers: [...layers, ...(o.depois ?? []), ...(fundo.startsWith('#') ? [] : [vinheta(o.vinheta ?? 1102)])] };
}

/** Luz de mesa: as bordas escurecem (como a sombra da mesa do monitor antigo). */
const vinheta = seed => ({ kind: 'effect', name: 'Luz da mesa', blend: 'multiply', opacity: 0.3, effect: { type: 'damp', seed, amount: 0.45, params: { color: '#1a0f06' } } });

/** Objetos soltos na mesa, para as cenas: post-it com nota, foto presa, café. */
const postit = (x, y, nota, o = {}) => [
  IMG('Post-it', `casa-investigacao-postit-${o.cor ?? 'amarelo'}`, { x, y, w: 220, h: 220 }, { rot: o.rot ?? 5 }),
  T('Nota do post-it', nota, { x: x + 26, y: y + 50, w: 170, h: 140 }, { family: 'Caveat', size: o.size ?? 32, color: '#1c2a5a', style: 'handwriting', wear: 0.2, rot: o.rot ?? 5, lh: 1.1 }),
];
const polaroide = (x, y, retrato, o = {}) => [
  IMG('Moldura polaroide', 'casa-moldura-polaroide', { x, y, w: 250, h: 300 }, { rot: o.rot ?? -7 }),
  IMG('Foto da polaroide', `casa-foto-${retrato}`, { x: x + 20, y: y + 20, w: 210, h: 210 }, { rot: o.rot ?? -7, fit: 'cover', filter: { saturation: -0.3 } }),
  IMG('Fita da polaroide', 'casa-fita-crepe-diagonal', { x: x + 60, y: y - 30, w: 130, h: 50 }, { rot: (o.rot ?? -7) + 8 }),
];
const cafe = (x, y) => [
  IMG('Marca de café', 'casa-manchas-cafe-2', { x: x - 10, y: y - 10, w: 140, h: 140 }, { blend: 'multiply', opacity: 0.7 }),
  BOX('Xícara', { x, y, w: 110, h: 110 }, { type: 'ellipse', fill: '#f4f1ea', stroke: '#9a958a', weight: 4 }),
  BOX('Café', { x: x + 15, y: y + 15, w: 80, h: 80 }, { type: 'ellipse', fill: '#4a2c14' }),
];

const M = (spec, cena) => modelo({ ...spec, page: cena.page, background: spec.background ?? '#00000000', layers: cena.layers });

// ── Conversas ───────────────────────────────────────────────────────────────────

const RITA = foto('retrato-mulher-jovem-franja');

export default [
  // T6: a corrente de e-mails como o navegador a imprime, sobre papel ofício que passou por algumas mãos
  modelo({
    slug: 'email-corrente-impressa',
    name: 'Corrente de e-mails impressa',
    category: 'Tecnologia',
    era: 'hoje',
    tom: 'investigação',
    tags: ['e-mail', 'impresso', 'corrente', 'encaminhado', 'tela'],
    background: '#ffffff',
    layers: [
      ...base({ paper: 'oficio-branco', age: 'novo', aging: 'usado', seed: 84, intensity: 0.8 }),
      IMG('Dobras em três', 'casa-dobras-2', { x: 0, y: 0, w: A4.width, h: A4.height }, { blend: 'multiply', opacity: 0.55 }),
      TELA('E-mail impresso', {
        tipo: 'email-leitura',
        pele: 'impresso',
        dados: {
          assunto: 'RES: ENC: Amostra B-12 — resultados da terceira rodada',
          de: { nome: 'Beatriz Lima', endereco: 'beatriz.lima@laboratorios-bio.com.br' },
          para: ['carlos.mendonca@nucleo-pesquisa.org'],
          cc: ['diretoria@laboratorios-bio.com.br'],
          data: '15 de out. de 2004 07:58',
          corpo: 'Carlos,\n\nNão encaminhe mais nada para a diretoria. O Dr. Avelar mandou recolher os HDs do laboratório 3 hoje às 6h, antes de qualquer um chegar.\n\nA amostra não está mais no freezer. O lacre está intacto.\n\nMe liga do orelhão da praça, não do ramal.\n\nBia',
          corrente: [
            {
              de: { nome: 'Carlos Mendonça', endereco: 'carlos.mendonca@nucleo-pesquisa.org' },
              data: '14 de out. de 2004 03:42',
              para: ['beatriz.lima@laboratorios-bio.com.br'],
              assunto: 'URGENTE: Anomalia nos testes de sequenciamento — Amostra B-12',
              encaminhada: true,
              corpo: 'Concluímos a terceira rodada de análise espectral na amostra recolhida no poço da fazenda Santa Rita.\n\nA cadeia de nucleotídeos se replica em temperatura ambiente, sem polimerase externa, e emite luz coerente em 520 nm.\n\nGuardei uma cópia dos arquivos FASTQ no meu diretório pessoal.',
            },
            {
              de: { nome: 'Diretoria', endereco: 'diretoria@laboratorios-bio.com.br' },
              data: '14 de out. de 2004 22:10',
              corpo: 'Todos os relatórios brutos da B-12 seguem para quarentena nível 4.\nNenhuma cópia fora do servidor.',
            },
          ],
          anexos: [{ nome: 'B12_espectro_rodada3.pdf', tamanho: '4,1 MB' }, { nome: 'B12_reads.fastq.gz', tamanho: '212 MB' }],
          impressao: { data: '15/10/2004 08:03' },
        },
      }, { x: 0, y: 0, w: A4.width, h: A4.height }, { blend: 'multiply', field: 'E-mail' }),
      IMG('Marca de café', 'casa-manchas-cafe-2', { x: 840, y: 1380, w: 300, h: 300 }, { blend: 'multiply', opacity: 0.45 }),
      IMG('Grampo', 'casa-prendedor-grampo', { x: 40, y: 30, w: 110, h: 70 }, { rot: 45, opacity: 0.85 }),
      T('Anotação na margem', 'quem mais leu isto?\nperguntar ao vigia da noite', { x: 720, y: 1260, w: 440, h: 100 }, { family: 'Nothing You Could Do', size: 30, color: '#1f3a8a', style: 'clean', wear: 0, rot: -4 }),
    ],
  }),

  // ── Refeitos (T10): mesmos ids e rótulos ────────────────────────────────────
  M({ slug: 'conversa-celular', name: 'Conversa de celular', category: 'Tecnologia', era: 'hoje', tom: 'cotidiano', tags: ['celular', 'mensagens', 'conversa', 'tela', 'modo escuro'] }, print({
    tipo: 'conversa', pele: 'correio-azul', tema: 'escuro',
    dados: {
      contato: { nome: 'Marcos Vasconcelos', online: true },
      mensagens: [
        { de: 'Marcos Vasconcelos', texto: 'Você conseguiu copiar os arquivos antes de desativarem o servidor?', hora: '22:47', data: 'Ontem' },
        { de: 'eu', texto: 'Fiz o dump completo da base num pendrive criptografado.', hora: '22:51', estado: 'lida', data: 'Ontem' },
        { de: 'eu', texto: 'Eles sabem que houve vazamento interno. Chamaram a auditoria.', hora: '22:51', estado: 'lida', data: 'Ontem' },
        { de: 'Marcos Vasconcelos', tipo: 'apagada', hora: '23:02', data: 'Ontem' },
        { de: 'Marcos Vasconcelos', texto: 'Não volte para o escritório. Saia da cidade agora mesmo.', hora: '06:14', data: 'Hoje' },
        { de: 'Marcos Vasconcelos', texto: 'Me liga no seguro.', hora: '06:14', data: 'Hoje' },
        { de: 'eu', texto: 'Que seguro?', hora: '06:31', estado: 'entregue', data: 'Hoje' },
      ],
    },
  }, { campos: { Contato: 'contato.nome', Mensagens: 'mensagens' } })),

  M({ slug: 'conversa-celular-claro', name: 'Conversa de celular · claro', category: 'Tecnologia', era: 'hoje', tom: 'cotidiano', tags: ['celular', 'mensagens', 'conversa', 'tela', 'mesa'] }, noAparelho({
    tipo: 'conversa', pele: 'tucano', tema: 'claro',
    dados: {
      contato: { nome: 'Duda', visto: '23:44', avatar: RITA },
      mensagens: [
        { de: 'Duda', texto: 'vc ta acordada??', hora: '23:41' },
        { de: 'eu', texto: 'to. o que foi?', hora: '23:41', estado: 'lida' },
        { de: 'Duda', texto: 'tem alguem no porao da casa velha. eu vi a luz de novo', hora: '23:43' },
        { de: 'Duda', tipo: 'foto', imagem: foto('lugar-casarao-1895'), hora: '23:43' },
        { de: 'eu', texto: 'duda, nao vai la sozinha', hora: '23:43', estado: 'lida' },
        { de: 'Duda', texto: 'ja to na porta', hora: '23:44' },
        { de: 'eu', texto: 'DUDA', hora: '23:52', estado: 'entregue' },
      ],
    },
  }, { aparelho: 'casa-aparelho-celular-prata-capinha', page: { width: 980, height: 1560 }, x: 150, y: 120, w: 680, rot: 4, campos: { Contato: 'contato.nome', Mensagens: 'mensagens' } })),

  M({ slug: 'conversa-celular-escuro', name: 'Conversa de celular · escuro', category: 'Tecnologia', era: 'hoje', tom: 'horror', tags: ['celular', 'mensagens', 'conversa', 'tela', 'modo escuro'] }, noAparelho({
    tipo: 'conversa', pele: 'bolha', tema: 'escuro',
    dados: {
      contato: { nome: 'Número desconhecido', status: '+55 11 9 0000-0000' },
      mensagens: [
        { de: 'Número desconhecido', texto: 'sei o que voce viu na casa', hora: '03:12', data: 'Hoje' },
        { de: 'eu', texto: 'quem e voce?', hora: '03:12', estado: 'lida' },
        { de: 'Número desconhecido', texto: 'olha pela janela', hora: '03:13' },
        { de: 'eu', texto: '???', hora: '03:13', estado: 'lida' },
        { de: 'Número desconhecido', texto: 'nao. a de tras.', hora: '03:14' },
      ],
      digitando: 'Número desconhecido',
    },
  }, { aparelho: 'casa-aparelho-celular-grafite', page: { width: 900, height: 1520 }, x: 150, y: 150, w: 600, fundo: '#16161a', campos: { Contato: 'contato.nome', Mensagens: 'mensagens' } })),

  M({ slug: 'email-celular', name: 'E-mail no celular', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['celular', 'e-mail', 'tela', 'formulário'] }, noAparelho({
    tipo: 'email-leitura', pele: 'vila-mail', tema: 'claro',
    dados: {
      assunto: 'Re: Subsolo — NÃO ENCAMINHAR',
      de: { nome: 'Dra. Ingrid Vasconcelos', endereco: 'ingrid.v@solar-pinhais.org' },
      para: ['mim'],
      data: '14 de março, 22:07',
      corpo: 'Oi,\n\nconfirmei os dados do sensor. A leitura de ontem não é erro de calibração: houve variação de 0,8 °C a cada três minutos, sempre às 3h. Não comente com a diretoria.\n\nVou ao Solar amanhã cedo. Leve a lanterna.\n\nIngrid',
      anexos: [{ nome: 'leituras_subsolo.pdf', tamanho: '212 KB' }],
      externo: true,
      formato: 'celular',
    },
  }, { aparelho: 'casa-aparelho-celular-coral', page: { width: 900, height: 1520 }, x: 150, y: 150, w: 600, rot: -3, fundo: 'casa-superficie-leather026', campos: { De: 'de.nome', Assunto: 'assunto', Corpo: 'corpo', Anexo: 'anexos[0].nome' } })),

  modelo({
    slug: 'email-impresso', name: 'E-mail impresso', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['e-mail', 'impresso', 'tela'], background: '#ffffff',
    layers: [
      ...base({ paper: 'oficio-branco', age: 'novo', aging: 'usado', seed: 82, intensity: 0.7 }),
      TELA('E-mail impresso', {
        tipo: 'email-leitura', pele: 'impresso',
        dados: {
          assunto: 'URGENTE: Anomalia nos testes de sequenciamento — Amostra B-12',
          de: { nome: 'Carlos Mendonça', endereco: 'carlos.mendonca@nucleo-pesquisa.org' },
          para: ['beatriz.lima@laboratorios-bio.com.br'],
          data: '14 de out. de 2004 03:42',
          corpo: 'Beatriz,\n\nConcluímos a terceira rodada de análise espectral na amostra recolhida no poço da fazenda.\n\nOs resultados são impossíveis sob o modelo biológico padrão. A cadeia de nucleotídeos se replica em temperatura ambiente, sem polimerase externa, e observamos luminescência coerente em 520 nm.\n\nO diretor pediu que todos os relatórios brutos fossem arquivados sob quarentena nível 4. Guardei uma cópia dos arquivos FASTQ no meu diretório pessoal.\n\nPrecisamos conversar pessoalmente amanhã, antes da reunião de diretoria.\n\nCarlos',
          impressao: { data: '14/10/2004 07:12' },
        },
      }, { x: 0, y: 0, w: A4.width, h: A4.height }, { blend: 'multiply', campos: { De: 'de.nome', Para: 'para', Assunto: 'assunto', Corpo: 'corpo' } }),
      IMG('Dobras em quatro', 'casa-dobras-2', { x: 0, y: 0, w: A4.width, h: A4.height }, { blend: 'multiply', opacity: 0.45 }),
      IMG('Clipe', 'casa-prendedor-clipe-prata-1', { x: 70, y: 8, w: 60, h: 180 }, { rot: -4 }),
      IMG('Marca de café', 'casa-manchas-cafe-2', { x: 60, y: 1420, w: 260, h: 260 }, { blend: 'multiply', opacity: 0.4 }),
      T('Sublinhado à mão', '520 nm?? — conferir com o laudo da Bia', { x: 700, y: 1500, w: 480, h: 70 }, { family: 'Nothing You Could Do', size: 28, color: '#8a1c1c', style: 'clean', wear: 0, rot: -3 }),
    ],
  }),

  M({ slug: 'postagem-rede-social', name: 'Postagem de rede social fictícia', category: 'Tecnologia', era: 'hoje', tom: 'cotidiano', tags: ['rede social', 'postagem', 'foto', 'celular', 'formulário', 'tela'] }, print({
    tipo: 'post', pele: 'retrato', tema: 'claro',
    dados: {
      autor: { nome: 'Duda Alencar', usuario: 'duda.alencar', avatar: RITA },
      imagem: foto('lugar-casarao-1895'),
      local: 'Vila Aurora',
      texto: 'a casa mais assustadora da cidade. alguém aí já entrou? juro que vi uma luz na janela do porão #solardospinhais #vilaaurora #urbex',
      data: 'há 2 horas',
      curtidas: 1284,
      comentarios: 87,
    },
  }, { campos: { Perfil: 'autor.avatar', Usuário: 'autor.usuario', Foto: 'imagem', Texto: 'texto' } })),

  M({ slug: 'tela-computador-anos-90', name: 'Tela de computador · anos 90', category: 'Tecnologia', era: '1990', tom: 'cotidiano', tags: ['computador', 'tela', 'retrô', 'anos 90', 'arquivo corrompido'] }, print({
    tipo: 'janela-retro', tema: 'claro',
    dados: {
      titulo: 'C:\\ARQUIVO\\PREFEITURA',
      tipo: 'arquivos',
      arquivos: [
        { nome: 'ATAS_1996', data: '02/01/97 09:10' },
        { nome: 'BACKUP07.ZIP', tamanho: '1.380 KB', data: '13/03/97 23:58' },
        { nome: 'CAMERA2.AVI', tamanho: '14.211 KB', data: '14/03/97 03:07' },
        { nome: 'PORAO.DAT', tamanho: '0 KB', data: '14/03/97 03:00', corrompido: true },
        { nome: 'PLANTA_SOLAR.BMP', tamanho: '2.048 KB', data: '22/11/96 16:40' },
        { nome: 'RELATORIO.TXT', tamanho: '3 KB', data: '14/03/97 03:07' },
      ],
      mensagem: 'Não é possível ler PORAO.DAT. O servidor travou às 03:00 e o arquivo foi gravado de novo às 03:07, por um usuário que não existe.',
      botoes: ['OK'],
    },
  }, { campos: { Título: 'titulo', Texto: 'mensagem' } })),

  M({ slug: 'tela-terminal', name: 'Tela de terminal', category: 'Tecnologia', era: '1980', tom: 'sci-fi', tags: ['terminal', 'tela', 'fósforo', 'retrô'] }, print({
    tipo: 'terminal', tema: 'escuro',
    dados: {
      titulo: 'ARQUIVO CENTRAL · TERMINAL 07 · SESSÃO 0412',
      prompt: '$',
      fosforo: 'verde',
      linhas: [
        'SYSTEM BOOT SEQUENCE — VAX/VMS V4.7 (NODE ABN-01)',
        '',
        '%SYS-I-LOAD, LOADING KERNEL MODULES... [OK]',
        '%NET-I-UP, DECNET INTERFACE ONLINE AT 10.14.88.2',
        '',
        'LOGIN: SEC_ADMIN',
        'PASSWORD: **********',
        'ACCESS GRANTED — CLEARANCE LEVEL: OMEGA',
        '',
        '$ QUERY PROJECT_CHRONOS WHERE STATUS="ACTIVE"',
        '---------------------------------------------------',
        'SUBJECT ID ....... CHR-8812',
        'STATUS ........... CONTAINMENT BREACH AT 02:41:09',
        'LAST LOCATION .... SECTOR 4-G (SUB-LEVEL 3)',
        'PROTOCOL 9 ....... ENGAGED. BLAST DOORS SEALED.',
        '---------------------------------------------------',
        'WARNING: UNAUTHORIZED TERMINAL ACCESS DETECTED.',
        'COMMENCING SYSTEM PURGE IN 60 SECONDS...',
      ],
    },
  }, { campos: { Texto: 'linhas' } })),

  M({ slug: 'log-servidor', name: 'Log de servidor', category: 'Tecnologia', era: 'hoje', tom: 'sci-fi', tags: ['servidor', 'log', 'terminal', 'erro', 'tela'] }, (() => {
    const cena = print({
      tipo: 'terminal', tema: 'escuro',
      dados: {
        titulo: 'root@vilaaurora-srv: ~ — tail -f /var/log/arquivo/porao.log',
        prompt: 'root@vilaaurora-srv:~#',
        fosforo: 'branco',
        cursor: true,
        linhas: [
          '[2023-03-14 02:58:11] INFO  sensor-b/temperatura  ok  18.2C',
          '[2023-03-14 02:59:40] INFO  sensor-b/umidade      ok  91%',
          '[2023-03-14 03:00:00] INFO  cron/backup          iniciado',
          '[2023-03-14 03:00:03] WARN  sensor-b/temperatura 18.2C -> 19.0C',
          '[2023-03-14 03:03:00] WARN  sensor-b/temperatura 19.0C -> 19.8C',
          '[2023-03-14 03:06:41] INFO  porta-b/trinco       fechado',
          '[2023-03-14 03:07:02] WARN  porta-b/trinco       ABERTO (sem comando)',
          '[2023-03-14 03:07:03] INFO  camera-2/movimento   detectado',
          '[2023-03-14 03:07:09] ERROR camera-2/stream      quadro 4471: 1 pessoa',
          '[2023-03-14 03:07:09] ERROR contador/ocupantes   esperado=0 lido=1',
          '[2023-03-14 03:07:15] INFO  porta-b/trinco       fechado',
          '[2023-03-14 03:07:20] WARN  sensor-b/temperatura 20.6C -> 18.2C',
          '[2023-03-14 03:09:00] INFO  cron/backup          concluído com 1 aviso',
        ],
      },
    }, { campos: { Linhas: 'linhas' } });
    const { width: W, height: H } = cena.page;
    cena.layers.push(
      BOX('Alerta · fundo', { x: W - 620, y: H - 250, w: 580, h: 200 }, { fill: '#2a0d0d', radius: 14, stroke: '#ff6b5e', weight: 3, opacity: 0.96 }),
      T('Alerta · título', 'MONITOR · ALERTA CRÍTICO', { x: W - 590, y: H - 228, w: 520, h: 36 }, { family: 'Share Tech Mono', size: 26, bold: true, color: '#ff8a7e', style: 'clean', wear: 0 }),
      T('Erro', 'camera-2: sala B registrou 1 ocupante entre 03:07:03 e 03:07:15.\nNinguém passou o crachá.', { x: W - 590, y: H - 182, w: 520, h: 110 }, { family: 'Share Tech Mono', size: 24, color: '#ffd9d4', style: 'clean', wear: 0, lh: 1.4, field: 'Erro' }),
    );
    return cena;
  })()),

  M({ slug: 'monitor-moderno-mesa', name: 'Monitor moderno', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['computador', 'monitor', 'mesa', 'navegador', 'composição', 'notícia'] }, noAparelho({
    tipo: 'noticia-web', pele: 'navegador', tema: 'claro',
    dados: {
      veiculo: 'Notícias de Vila Aurora',
      url: 'noticiasdevilaaurora.com.br/cidade/solar-dos-pinhais',
      secao: 'Cidade',
      manchete: 'Porão do Solar é reaberto após 90 anos',
      linhaFina: 'A prefeitura autorizou a vistoria técnica. Moradores dizem ter ouvido sons durante a madrugada; os engenheiros não quiseram dar entrevista.',
      autor: 'Redação',
      data: '14/03/2023 07h40',
      imagem: foto('lugar-casarao-1895'),
      legenda: 'O Solar dos Pinhais, fechado desde 1933',
      corpo: 'A área está isolada desde ontem à noite.',
      formato: 'desktop',
    },
  }, {
    aparelho: 'casa-interface-monitor-moderno', page: { width: 1500, height: 1100 }, x: 250, y: 120, w: 1000,
    campos: { Página: 'manchete', Texto: 'linhaFina' },
    depois: [
      ...cafe(1290, 770),
      ...postit(1080, 560, 'senha:\nPINHAIS83', { rot: 6 }),
      IMG('Clipe solto', 'casa-prendedor-clipe-prata-1', { x: 160, y: 900, w: 40, h: 120 }, { rot: 64 }),
    ],
  })),

  // ── Novos (T10) ─────────────────────────────────────────────────────────────
  M({ slug: 'grupo-familia', name: 'Grupo da família', category: 'Tecnologia', era: 'hoje', tom: 'horror', tags: ['celular', 'mensagens', 'grupo', 'família', 'madrugada', 'tela rachada'] }, noAparelho({
    tipo: 'conversa', pele: 'tucano', tema: 'escuro',
    dados: {
      contato: { nome: 'Família' },
      grupo: { nome: 'Família', membros: [{ nome: 'Mãe' }, { nome: 'Pai' }, { nome: 'Lia' }, { nome: 'Vó Cida' }] },
      mensagens: [
        { de: 'Pai', texto: 'Boa noite, gente. Amanhã cedo eu busco o carro na oficina.', hora: '22:10', data: 'Ontem' },
        { de: 'Vó Cida', texto: 'Deus abençoe a todos. Fechem as janelas que vai esfriar', hora: '22:12', data: 'Ontem' },
        { de: 'Lia', texto: 'boa noite pai', hora: '22:14', data: 'Ontem' },
        { de: 'Mãe', texto: 'Alguém acordado?', hora: '02:01', data: 'Hoje' },
        { de: 'Mãe', texto: 'Tem alguém no quintal', hora: '02:02', data: 'Hoje' },
        { de: 'Mãe', tipo: 'audio', duracao: '0:47', hora: '02:03', data: 'Hoje' },
        { de: 'Mãe', tipo: 'apagada', hora: '02:05', data: 'Hoje' },
        { de: 'Mãe', tipo: 'apagada', hora: '02:05', data: 'Hoje' },
        { de: 'eu', texto: 'Mãe? O que houve?', hora: '06:48', estado: 'entregue', data: 'Hoje' },
        { de: 'Pai', texto: 'Ela não está em casa.', hora: '06:52', data: 'Hoje' },
      ],
    },
  }, { aparelho: 'casa-aparelho-celular-coral-capinha', page: { width: 1000, height: 1580 }, x: 170, y: 140, w: 660, rot: -6, rachada: { x: 0.72, y: 0.2, raios: 15, seed: 31 }, campos: { Grupo: 'grupo.nome', Mensagens: 'mensagens' },
    depois: [...polaroide(690, 1170, 'retrato-senhora-capa', { rot: 9 }), ...postit(40, 1250, 'ela saiu\nàs 2h?\nsem o carro', { cor: 'rosa', rot: -8, size: 30 }), IMG('Marca de café', 'casa-manchas-cafe-2', { x: 40, y: 60, w: 200, h: 200 }, { blend: 'multiply', opacity: 0.5 })],
  })),

  M({ slug: 'conversa-apagada', name: 'Conversa apagada pela metade', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['celular', 'mensagens', 'apagada', 'conversa', 'tela'] }, print({
    tipo: 'conversa', pele: 'bolha', tema: 'claro',
    dados: {
      contato: { nome: 'Dr. Avelar', visto: 'ontem às 23:58' },
      mensagens: [
        { de: 'Dr. Avelar', texto: 'Você falou com alguém sobre a B-12?', hora: '21:30', data: 'Ontem' },
        { de: 'eu', texto: 'Não. Só com a Bia.', hora: '21:34', estado: 'lida', data: 'Ontem' },
        { de: 'Dr. Avelar', tipo: 'apagada', hora: '21:35', data: 'Ontem' },
        { de: 'Dr. Avelar', tipo: 'apagada', hora: '21:35', data: 'Ontem' },
        { de: 'eu', tipo: 'apagada', hora: '21:41', data: 'Ontem' },
        { de: 'Dr. Avelar', texto: 'Esqueça o que eu disse. Apague esta conversa.', hora: '21:42', editada: true, data: 'Ontem' },
        { de: 'Sistema', tipo: 'sistema', texto: 'Mensagens temporárias ativadas. As mensagens novas somem em 24 horas.', data: 'Ontem' },
        { de: 'eu', texto: 'O que tem no laboratório 3?', hora: '23:58', estado: 'entregue', data: 'Ontem' },
      ],
    },
  }, { campos: { Contato: 'contato.nome', Mensagens: 'mensagens' } })),

  M({ slug: 'tela-bloqueio', name: 'Tela de bloqueio', category: 'Tecnologia', era: 'hoje', tom: 'horror', tags: ['celular', 'bloqueio', 'notificações', 'bateria', 'tela'] }, noAparelho({
    tipo: 'bloqueio', tema: 'escuro',
    dados: {
      hora: '03:12',
      data: 'sábado, 14 de março',
      papelDeParede: foto('lugar-estrada-arvores'),
      bateria: 3,
      operadora: 'Aurora Tel',
      chamadasPerdidas: 14,
      notificacoes: [
        { app: 'Mensagens', titulo: 'Mãe', texto: 'Não abra a porta. Não sou eu que estou batendo.', hora: '03:11' },
        { app: 'Tucano', titulo: 'Lia', texto: 'cadê vc?? a mãe tá estranha', hora: '02:58' },
        { app: 'Calendário', titulo: 'Visita ao Solar', texto: 'Hoje, 09:00 · Rua dos Pinhais, 83', hora: '00:00' },
        { app: 'Vila Mail', titulo: 'Dra. Ingrid Vasconcelos', texto: 'Re: Subsolo — NÃO ENCAMINHAR', hora: 'ontem' },
      ],
    },
  }, { aparelho: 'casa-aparelho-celular-grafite-capinha', page: { width: 980, height: 1560 }, x: 160, y: 140, w: 660, rot: 3, fundo: 'casa-superficie-fabric034', campos: { Hora: 'hora', Data: 'data', Notificação: 'notificacoes[0].texto' } })),

  M({ slug: 'linha-tempo-localizacao', name: 'Linha do tempo de localização', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['celular', 'localização', 'mapa', 'trajeto', 'álibi', 'tela'] }, print({
    tipo: 'localizacao', tema: 'claro',
    dados: {
      data: 'Sexta-feira, 13 de março',
      lugares: [
        { nome: 'Casa', endereco: 'Rua das Acácias, 120', chegada: '00:00', saida: '21:40' },
        { nome: 'Bar do Tonho', endereco: 'Praça da Matriz, 4', chegada: '21:52', saida: '23:15', modo: 'carro' },
        { nome: 'Solar dos Pinhais', endereco: 'Rua dos Pinhais, 83', chegada: '23:31', saida: '02:47', modo: 'a-pe' },
        { nome: 'Local desconhecido', endereco: 'Estrada Velha, km 7', chegada: '03:10', saida: '05:02', modo: 'carro' },
        { nome: 'Casa', endereco: 'Rua das Acácias, 120', chegada: '05:26', modo: 'carro' },
      ],
    },
  }, { campos: { Data: 'data', 'Lugar suspeito': 'lugares[3].nome' } })),

  M({ slug: 'caixa-entrada-vazada', name: 'Caixa de entrada vazada', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['e-mail', 'caixa de entrada', 'vazamento', 'busca', 'tela', 'desktop'] }, print({
    tipo: 'email-caixa', tema: 'claro',
    dados: {
      conta: 'r.avelar@laboratorios-bio.com.br',
      pasta: 'Caixa de entrada',
      busca: 'B-12',
      pastas: [{ nome: 'Caixa de entrada', contagem: 3 }, { nome: 'Com estrela' }, { nome: 'Enviados' }, { nome: 'Rascunhos', contagem: 1 }, { nome: 'Quarentena', contagem: 12 }, { nome: 'Lixeira' }],
      emails: [
        { de: 'Beatriz Lima', assunto: 'RES: ENC: Amostra B-12 — resultados', previa: 'Não encaminhe mais nada para a diretoria. Os HDs…', data: '07:58', estrela: true, anexo: true },
        { de: 'Segurança Patrimonial', assunto: 'Ocorrência — laboratório 3, 03:07', previa: 'O sensor de presença registrou um ocupante na sala B-12 com a porta trancada…', data: '06:12', importante: true },
        { de: 'Carlos Mendonça', assunto: 'URGENTE: Anomalia — Amostra B-12', previa: 'Concluímos a terceira rodada de análise espectral…', data: 'ontem', lido: true, anexo: true },
        { de: 'Fazenda Santa Rita', assunto: 'Sobre o poço (B-12)', previa: 'Doutor, o poço voltou a brilhar. O senhor disse que avisasse…', data: '12 out', lido: true, rotulo: 'Pessoal' },
        { de: 'Diretoria', assunto: 'Quarentena nível 4 — B-12', previa: 'Nenhuma cópia fora do servidor. Recolham os HDs…', data: '11 out', lido: true },
      ],
      total: 5,
      formato: 'desktop',
    },
  }, { campos: { Conta: 'conta', Busca: 'busca' } })),

  M({ slug: 'corrente-emails-encaminhada', name: 'Corrente de e-mails encaminhada', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['e-mail', 'corrente', 'encaminhado', 'notebook', 'mesa', 'tela'] }, noAparelho({
    tipo: 'email-leitura', pele: 'vila-mail', tema: 'claro',
    dados: {
      assunto: 'ENC: ENC: ENC: o que a prefeitura não quer que você saiba',
      de: { nome: 'Tia Lurdes', endereco: 'lurdinha.aurora@vilamail.com' },
      para: ['familia-e-amigos'],
      data: 'ter., 14 de mar. 09:21',
      corpo: 'Gente olhem isso!!! Repassem pra todo mundo antes que tirem do ar.\n\nMas não vão perto do Solar de noite, por favor.',
      corrente: [
        {
          de: { nome: 'Odete Ramos', endereco: 'odete.ramos@vilamail.com' },
          data: 'seg., 13 de mar. 23:10',
          assunto: 'o que a prefeitura não quer que você saiba',
          encaminhada: true,
          corpo: 'Meu sobrinho trabalha na obra do Solar dos Pinhais. Disse que acharam uma escada que não está na planta, descendo do porão. Os engenheiros desceram às 15h e só voltaram às 3 da manhã. Disseram que ficaram lá dentro "dez minutos".',
        },
      ],
      externo: true,
      formato: 'desktop',
    },
  }, {
    aparelho: 'casa-aparelho-notebook', page: { width: 1600, height: 1160 }, x: 100, y: 60, w: 1400, campos: { Assunto: 'assunto', Corpo: 'corpo' },
    depois: [...cafe(1440, 960), ...postit(40, 860, 'tia Lurdes\nmandou p/\n40 pessoas', { rot: -6, size: 30 }), ...polaroide(1290, 620, 'lugar-casarao-1895', { rot: 8 }), IMG('Clipe solto', 'casa-prendedor-clipe-prata-1', { x: 560, y: 1050, w: 40, h: 120 }, { rot: 80 })],
  })),

  M({ slug: 'noticia-online', name: 'Notícia online', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['notícia', 'portal', 'web', 'celular', 'imprensa', 'tela'] }, print({
    tipo: 'noticia-web', tema: 'claro',
    dados: {
      veiculo: 'Gazeta do Vale',
      url: 'gazetadovale.com.br/policia/estudante-desaparecida',
      secao: 'Polícia',
      manchete: 'Estudante de 19 anos desaparece após visita ao Solar dos Pinhais',
      linhaFina: 'Amigos dizem que Duda Alencar entrou sozinha no casarão na noite de sexta; o celular dela ainda envia a localização.',
      autor: 'Por Marina Teles',
      data: '15/03/2023 · 08h12 · atualizado há 20 min',
      imagem: foto('lugar-casarao-1895'),
      legenda: 'O Solar dos Pinhais, isolado pela Defesa Civil desde a reabertura do porão',
      corpo: 'A Polícia Civil de Vila Aurora investiga o desaparecimento de Maria Eduarda Alencar, de 19 anos, vista pela última vez na madrugada de sábado. Segundo a família, a jovem publicou uma foto do casarão por volta das 21h e mandou a última mensagem às 23h44.\n\nO delegado Antônio Salgueiro disse que "nenhuma hipótese está descartada". A prefeitura não comentou a obra no porão.',
      leiaTambem: ['Porão do Solar é reaberto após 90 anos', 'Moradores relatam luzes na Rua dos Pinhais'],
      cookies: true,
      anuncio: true,
      formato: 'celular',
    },
  }, { tam: { width: 720, height: 2200 }, campos: { Manchete: 'manchete', 'Linha fina': 'linhaFina', Corpo: 'corpo', Foto: 'imagem' } })),

  M({ slug: 'topico-forum', name: 'Tópico de fórum', category: 'Tecnologia', era: '1990', tom: 'horror', tags: ['fórum', 'web', 'anos 2000', 'relato', 'tela'] }, print({
    tipo: 'forum', tema: 'claro',
    dados: {
      forum: 'Fórum Aurora',
      secao: 'Assombrações e lendas › Vila Aurora',
      topico: 'Alguém mais ouviu o sino do Solar? (tópico sério)',
      posts: [
        { autor: 'lanterna_83', cargo: 'Membro', data: '14/03/2006 03:22', texto: 'Moro a duas quadras do Solar dos Pinhais. Toda madrugada de sexta, às 3h em ponto, um sino toca três vezes. O casarão não tem sino.\n\nGravei ontem. O arquivo ficou com 0 KB.', assinatura: '"quem entrou, voltou. quem voltou, ficou."', editado: 'Editado pela última vez por lanterna_83 em 14/03/2006 03:40' },
        { autor: 'DonaOdete', cargo: 'Veterana', data: '14/03/2006 07:15', texto: '> Toda madrugada de sexta, às 3h em ponto\nMeu pai era vigia lá em 1954. Ele dizia a mesma coisa. Não grave mais nada, menino.' },
        { autor: 'moderador', cargo: 'Moderador', data: '14/03/2006 09:02', texto: 'Tópico trancado a pedido da família do usuário lanterna_83.' },
      ],
    },
  }, { campos: { Tópico: 'topico', 'Primeiro post': 'posts[0].texto' } })),

  M({ slug: 'historico-navegador', name: 'Histórico do navegador', category: 'Tecnologia', era: 'hoje', tom: 'horror', tags: ['navegador', 'histórico', 'buscas', 'madrugada', 'tela'] }, print({
    tipo: 'historico', tema: 'escuro',
    dados: {
      data: 'Hoje — sábado, 14 de março',
      entradas: [
        { hora: '03:41', titulo: 'como saber se alguém está dentro de casa sem ver', url: 'farol.com/busca?q=como+saber+se+alguém+está+dentro+de+casa' },
        { hora: '03:38', titulo: 'barulho de sino às 3 da manhã significado', url: 'farol.com/busca?q=sino+3+da+manhã' },
        { hora: '03:30', titulo: 'Alguém mais ouviu o sino do Solar? — Fórum Aurora', url: 'forumaurora.net/t/sino-do-solar' },
        { hora: '03:12', titulo: 'Solar dos Pinhais planta original 1895', url: 'farol.com/busca?q=solar+dos+pinhais+planta' },
        { hora: '02:58', titulo: 'Estudante desaparece após visita ao Solar — Gazeta do Vale', url: 'gazetadovale.com.br/policia/estudante-desaparecida' },
        { hora: '23:50', titulo: 'como recuperar mensagens apagadas', url: 'farol.com/busca?q=recuperar+mensagens+apagadas', data: 'Ontem' },
        { hora: '23:44', titulo: 'duda.alencar • Retrato', url: 'retrato.app/duda.alencar' },
      ],
      formato: 'celular',
    },
  }, { campos: { Data: 'data', 'Última página': 'entradas[0].titulo' } })),

  M({ slug: 'sms-celular-antigo', name: 'SMS de celular antigo', category: 'Tecnologia', era: '1990', tom: 'investigação', tags: ['celular', 'sms', 'retrô', 'anos 2000', 'teclas'] }, noAparelho({
    tipo: 'sms-retro', tema: 'claro',
    dados: {
      contato: 'ODETE',
      operadora: 'AURORA',
      mensagens: [
        { de: 'ODETE', texto: 'MENINO NAO VOLTA NO SOLAR. TEU AVO SUMIU LA EM 54', hora: '03:02' },
        { de: 'ODETE', texto: 'SE OUVIR O SINO NAO RESPONDE', hora: '03:04' },
      ],
    },
  }, { aparelho: 'casa-aparelho-celular-de-teclas', page: { width: 760, height: 1260 }, x: 180, y: 150, w: 400, rot: -8, fundo: 'casa-superficie-wood060', campos: { Contato: 'contato', Mensagens: 'mensagens' } })),

  M({ slug: 'pagina-pager', name: 'Página de pager', category: 'Tecnologia', era: '1990', tom: 'investigação', tags: ['pager', 'bipe', 'retrô', 'anos 90', 'médico'] }, noAparelho({
    tipo: 'pager', tema: 'claro',
    dados: {
      mensagens: [
        { texto: 'DR AVELAR LIGAR P/ 3250-4471 URGENTE LAB 3', hora: '03:07', de: 'CENTRAL' },
      ],
    },
  }, { aparelho: 'casa-aparelho-pager', page: { width: 900, height: 640 }, x: 130, y: 130, w: 640, rot: 5, fundo: 'casa-superficie-leather004', campos: { Mensagens: 'mensagens' } })),

  M({ slug: 'canal-irc', name: 'Canal de IRC', category: 'Tecnologia', era: '1990', tom: 'horror', tags: ['irc', 'chat', 'anos 90', 'computador', 'monitor', 'retrô'] }, noAparelho({
    tipo: 'irc', tema: 'escuro',
    dados: {
      servidor: 'irc.aurora.net',
      canal: '#vilaaurora',
      topico: 'bem-vindos ao canal da cidade | sem flood | encontro sábado na praça',
      nicks: ['@op_marcos', 'lanterna_83', 'DonaOdete', 'b1a', 'sino'],
      linhas: [
        { hora: '02:40', tipo: 'sistema', texto: 'Agora falando em #vilaaurora' },
        { hora: '02:41', nick: 'op_marcos', texto: 'lembrete: encontro sabado na praca, 15h' },
        { hora: '02:44', nick: 'b1a', texto: 'alguem viu a noticia do solar? abriram o porao' },
        { hora: '02:45', nick: 'DonaOdete', texto: 'nunca deviam ter aberto' },
        { hora: '02:47', tipo: 'acao', nick: 'lanterna_83', texto: 'grava o sino de novo, janela aberta' },
        { hora: '02:51', nick: 'lanterna_83', texto: 'alguem acordado?' },
        { hora: '02:52', nick: 'b1a', texto: 'eu. nao consigo dormir com esse sino' },
        { hora: '02:53', nick: 'DonaOdete', texto: 'nao respondam ao sino, meninos' },
        { hora: '02:59', tipo: 'entrada', nick: 'sino', texto: 'entrou em #vilaaurora' },
        { hora: '03:00', nick: 'sino', texto: 'lanterna_83, abre a porta' },
        { hora: '03:00', nick: 'lanterna_83', texto: 'quem e voce' },
        { hora: '03:00', nick: 'sino', texto: 'a porta do porao' },
        { hora: '03:01', tipo: 'sistema', texto: 'lanterna_83 saiu (conexão encerrada)' },
      ],
    },
  }, { aparelho: 'casa-aparelho-monitor-crt-bege', page: { width: 1300, height: 1200 }, x: 150, y: 120, w: 1000, fundo: 'casa-superficie-wood060', natural: { width: 900 }, campos: { Canal: 'canal', Conversa: 'linhas' } })),

  M({ slug: 'quadro-cctv', name: 'Quadro de câmera de segurança', category: 'Tecnologia', era: 'hoje', tom: 'horror', tags: ['cctv', 'câmera', 'segurança', 'vigilância', 'evidência'] }, print({
    tipo: 'cctv', tema: 'escuro',
    dados: { camera: 'CAM 03', local: 'SOLAR · CORREDOR B', data: '14-03-2023', hora: '03:07:09', imagem: foto('lugar-igreja-interior') },
  }, { campos: { Câmera: 'camera', Hora: 'hora', Foto: 'imagem' } })),

  M({ slug: 'comprovante-transferencia', name: 'Comprovante de transferência', category: 'Tecnologia', era: 'hoje', tom: 'investigação', tags: ['banco', 'comprovante', 'transferência', 'dinheiro', 'celular', 'tela'] }, print({
    tipo: 'comprovante', tema: 'claro',
    dados: {
      banco: 'Banco Pinhal',
      tipo: 'Transferência instantânea',
      valor: 'R$ 48.000,00',
      data: '13/03/2023',
      hora: '23:58',
      de: { nome: 'Ricardo Avelar', documento: '123.456.789-09', instituicao: 'Banco Pinhal' },
      para: { nome: 'Antônio Salgueiro', chave: 'antonio.salgueiro@vilamail.com', instituicao: 'Cooperativa do Vale' },
      descricao: 'acerto do porão',
    },
  }, { campos: { Valor: 'valor', Para: 'para.nome', Descrição: 'descricao' } })),
];
