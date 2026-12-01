/**
 * Peles das telas: paleta (claro e escuro), raios e métricas de cada app FICTÍCIO.
 * Os valores estão em unidades de uma tela de 360 pt desenhada a 2× (a camada nasce com 720 px de largura);
 * `escala` da tela multiplica tudo. O desenho final é da T3; aqui vivem os números que a diagramação usa.
 *
 * Cada pele herda de uma família (mensageiro, correio, social, retro…) e muda só o que a distingue.
 */
import { TELA_PELES } from './esquema.js';

/** Fonte lógica da interface; o render (T3) a resolve para uma família real da casa. */
export const FONTE_UI = 'tela-ui';
/** Fontes lógicas das telas web e retrô (T8): o render as resolve para fontes livres da casa. */
export const FONTE_MONO = 'tela-mono';
export const FONTE_PIXEL = 'tela-pixel';
export const FONTE_TITULO = 'tela-titulo';
export const FONTE_SERIFA = 'tela-serifa';

const METRICAS_MENSAGEIRO = {
  fonte: FONTE_UI,
  tamanho: 30,
  tamanhoHora: 20,
  tamanhoNome: 26,
  alturaLinha: 1.3,
  larguraBalao: 0.75,
  raioBalao: 22,
  raioMenor: 6,
  padH: 18,
  padV: 12,
  folga: 4,
  folgaGrupo: 16,
  margem: 18,
  alturaStatus: 48,
  alturaTopo: 112,
  alturaRodape: 104,
  rabinho: 14,
  /** 'gancho' (ponta fina que sai do canto), 'gota' (curva cheia) ou 'nenhum'. */
  estiloRabinho: 'gancho',
  /** Mensagens do mesmo grupo têm os cantos do lado do remetente menores. */
  cantosDeGrupo: false,
  /** Papel de parede desenhado no fundo da conversa: null, 'folhas' ou 'losangos'. */
  papelDeParede: null,
};

const FAMILIAS = {
  mensageiro: {
    ...METRICAS_MENSAGEIRO,
    claro: {
      fundo: '#e7ede9', topo: '#0f5f56', textoTopo: '#ffffff', textoTopoSuave: '#c9e6df',
      balaoEu: '#d5f1d0', balaoEle: '#ffffff', textoEu: '#16241d', textoEle: '#16241d',
      hora: '#6b7a73', vistoLido: '#2a9bd8', visto: '#7b8a83',
      separador: '#dcebe4', textoSeparador: '#4c5b54', sistema: '#fdf1c8', textoSistema: '#5b4a10',
      citacaoEu: '#bfe2b9', citacaoEle: '#eef2ef', barraCitacao: '#0f8f7e', link: '#0b6aa8',
      rodape: '#f2f4f3', campo: '#ffffff', textoCampo: '#7b8a83', icone: '#4c5b54', emblema: '#17b26a', textoEmblema: '#ffffff',
      padrao: '#d3ddd7', sombraBalao: 'rgba(16, 36, 29, 0.14)', avatar: '#6aa89a',
    },
    escuro: {
      fundo: '#0e1614', topo: '#1a2624', textoTopo: '#ecf3f1', textoTopoSuave: '#8aa39d',
      balaoEu: '#0d5a45', balaoEle: '#202c2a', textoEu: '#eaf5f0', textoEle: '#e6efec',
      hora: '#8aa39d', vistoLido: '#53bdeb', visto: '#8aa39d',
      separador: '#1d2a27', textoSeparador: '#9bb3ad', sistema: '#2b2a1a', textoSistema: '#e6d9a0',
      citacaoEu: '#0a4a39', citacaoEle: '#17211f', barraCitacao: '#2dd4bf', link: '#6cc4f0',
      rodape: '#1a2624', campo: '#27332f', textoCampo: '#8aa39d', icone: '#b6c9c4', emblema: '#17b26a', textoEmblema: '#06251c',
      padrao: '#16211f', sombraBalao: null, avatar: '#3f6f65',
    },
  },
  email: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoAssunto: 38,
    tamanhoPequeno: 22,
    alturaLinha: 1.4,
    margem: 28,
    alturaStatus: 48,
    alturaTopo: 104,
    raioAvatar: 999,
    claro: {
      fundo: '#ffffff', topo: '#ffffff', textoTopo: '#2a2f36', texto: '#22262c', suave: '#6a727c', linha: '#e3e6ea',
      avatar: '#5b7bd5', textoAvatar: '#ffffff', citacao: '#6a727c', barraCitacao: '#c3c9d1',
      aviso: '#fff4d6', textoAviso: '#6b4b00', perigo: '#fde2e0', textoPerigo: '#8a1c13',
      anexo: '#f1f3f6', link: '#1a62c4', icone: '#4a525c',
      marca: '#5b7bd5', campo: '#eef1f5', lateral: '#f6f8fb', selecao: '#dfe6f7', textoSelecao: '#1d2f63',
      lido: '#f5f6f8', destaqueBusca: '#ffe27a', estrela: '#e3a21a', importante: '#e8b33a',
      chip: '#eceff3', textoChip: '#3d444d', escrever: '#dfe6f7', textoEscrever: '#1d2f63', botao: '#c9ced6',
    },
    escuro: {
      fundo: '#16181c', topo: '#1e2126', textoTopo: '#e8eaed', texto: '#e3e5e8', suave: '#9aa1ab', linha: '#2a2e35',
      avatar: '#4a67b8', textoAvatar: '#ffffff', citacao: '#9aa1ab', barraCitacao: '#3a4049',
      aviso: '#3a3012', textoAviso: '#f0d98a', perigo: '#3d1b18', textoPerigo: '#f2b1ab',
      anexo: '#23272d', link: '#8ab4f8', icone: '#b4bac3',
      marca: '#8ea8ef', campo: '#262a31', lateral: '#1b1e23', selecao: '#2c3a5c', textoSelecao: '#dbe4ff',
      lido: '#1b1d21', destaqueBusca: '#7a6514', estrela: '#f2c14e', importante: '#f2c14e',
      chip: '#2a2e35', textoChip: '#c9ced6', escrever: '#2c3a5c', textoEscrever: '#dbe4ff', botao: '#3a4049',
    },
  },
  social: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoNome: 28,
    tamanhoPequeno: 22,
    alturaLinha: 1.38,
    margem: 24,
    alturaStatus: 48,
    alturaTopo: 104,
    claro: {
      fundo: '#ffffff', topo: '#ffffff', textoTopo: '#1b1b1b', texto: '#1b1b1b', suave: '#737373', linha: '#e6e6e6',
      avatar: '#c9a27a', textoAvatar: '#ffffff', destaque: '#d6336c', foto: '#d9d9d9', icone: '#1b1b1b', botao: '#efefef', textoBotao: '#1b1b1b', campo: '#f2f2f2',
    },
    escuro: {
      fundo: '#101010', topo: '#181818', textoTopo: '#f2f2f2', texto: '#f2f2f2', suave: '#9a9a9a', linha: '#2a2a2a',
      avatar: '#8c6a47', textoAvatar: '#ffffff', destaque: '#f06595', foto: '#2b2b2b', icone: '#f2f2f2', botao: '#262626', textoBotao: '#f2f2f2', campo: '#1f1f1f',
    },
  },
  forum: {
    fonte: FONTE_UI,
    tamanho: 24,
    tamanhoNome: 24,
    tamanhoPequeno: 20,
    alturaLinha: 1.35,
    margem: 16,
    alturaStatus: 0,
    alturaTopo: 96,
    claro: {
      fundo: '#e9ecf1', topo: '#3b4f7a', textoTopo: '#ffffff', textoTopoSuave: '#c7d1e6', texto: '#1e2430', suave: '#5d6678',
      linha: '#b8c0cf', cabecalhoPost: '#c9d3e6', textoCabecalho: '#1e2a45', post: '#f7f8fb', postAlt: '#eef1f6',
      citacao: '#e4e7ee', barraCitacao: '#8a96ad', link: '#2a4fa8', destaque: '#b8541f', avatar: '#7d8aa6', textoAvatar: '#ffffff', icone: '#3b4f7a',
    },
    escuro: {
      fundo: '#191c22', topo: '#26324d', textoTopo: '#e8ecf4', textoTopoSuave: '#9aa7c2', texto: '#dde2ec', suave: '#9099ab',
      linha: '#363c49', cabecalhoPost: '#2b3446', textoCabecalho: '#cfd8ea', post: '#20242c', postAlt: '#242933',
      citacao: '#2a2f39', barraCitacao: '#5d6a85', link: '#8fb0f0', destaque: '#f09a62', avatar: '#55607a', textoAvatar: '#ffffff', icone: '#b8c4dc',
    },
  },
  navegador: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoPequeno: 22,
    alturaLinha: 1.38,
    margem: 28,
    alturaStatus: 48,
    alturaTopo: 120,
    claro: {
      fundo: '#ffffff', topo: '#f1f3f4', textoTopo: '#202124', texto: '#202124', suave: '#5f6368', linha: '#dadce0',
      barra: '#ffffff', textoBarra: '#3c4043', link: '#1a0dab', visitado: '#681da8', url: '#188038', destaque: '#d93025', icone: '#5f6368',
      abas: '#e3e5e8', abaAtiva: '#ffffff', campo: '#eef0f2', cartao: '#ffffff', fundoPagina: '#f6f7f9', faixa: '#f3f3f1',
      cookies: '#ffffff', textoCookies: '#202124', sombra: 'rgba(0, 0, 0, 0.16)', anuncio: '#f4f2ec', textoAnuncio: '#6b6558', selo: '#e8eaed',
    },
    escuro: {
      fundo: '#202124', topo: '#35363a', textoTopo: '#e8eaed', texto: '#e8eaed', suave: '#9aa0a6', linha: '#3c4043',
      barra: '#202124', textoBarra: '#e8eaed', link: '#8ab4f8', visitado: '#c58af9', url: '#81c995', destaque: '#f28b82', icone: '#9aa0a6',
      abas: '#1b1c1e', abaAtiva: '#35363a', campo: '#2a2b2e', cartao: '#292a2d', fundoPagina: '#18191b', faixa: '#26272a',
      cookies: '#2a2b2e', textoCookies: '#e8eaed', sombra: 'rgba(0, 0, 0, 0.5)', anuncio: '#2c2a25', textoAnuncio: '#b5ad9c', selo: '#3c4043',
    },
  },
  /** O próprio celular (T7): bloqueio, chamadas, linha do tempo, galeria e notas. */
  sistema: {
    fonte: FONTE_UI,
    tamanho: 30,
    tamanhoPequeno: 24,
    alturaLinha: 1.3,
    margem: 32,
    alturaStatus: 48,
    alturaTopo: 96,
    claro: {
      fundo: '#ffffff', topo: '#ffffff', texto: '#111214', suave: '#6e7178', linha: '#e3e4e8', agrupado: '#f2f2f6', cartao: '#ffffff',
      destaque: '#2f6fde', perdida: '#e0362c', campo: '#ebebef', icone: '#3d4048', notas: '#c7940a', avatar: '#a2a7b1', textoAvatar: '#ffffff',
      sucesso: '#1f9d55', mapa: '#e9ece4', ruas: '#ffffff', trajeto: '#2f6fde', abas: '#f8f8fa', inativo: '#8e9198',
    },
    escuro: {
      fundo: '#0c0c0e', topo: '#0c0c0e', texto: '#f2f2f4', suave: '#9a9ca3', linha: '#2a2a2e', agrupado: '#0c0c0e', cartao: '#1c1c1f',
      destaque: '#5b9bff', perdida: '#ff5b52', campo: '#1c1c1f', icone: '#c7c9cf', notas: '#f2c230', avatar: '#5c616b', textoAvatar: '#ffffff',
      sucesso: '#3ccf7d', mapa: '#252b2f', ruas: '#3a4247', trajeto: '#5b9bff', abas: '#141416', inativo: '#7b7e86',
    },
  },
  /** Banco fictício: comprovantes. A cor da marca vem do nome do banco (`corDoBanco`). */
  banco: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoPequeno: 23,
    alturaLinha: 1.3,
    margem: 32,
    alturaStatus: 48,
    alturaTopo: 100,
    claro: {
      fundo: '#f1f2f4', cartao: '#ffffff', texto: '#14171c', suave: '#666d78', linha: '#e1e4e8', sucesso: '#1c8a52', textoMarca: '#ffffff', icone: '#3d4450',
    },
    escuro: {
      fundo: '#0f1114', cartao: '#1a1d22', texto: '#eef0f3', suave: '#9aa1ad', linha: '#2b3038', sucesso: '#3fcf86', textoMarca: '#ffffff', icone: '#c3c8d1',
    },
  },
  /**
   * Retrô (T8): o celular de teclas e o pager (cristal líquido), o cliente de IRC e as janelas dos anos 90.
   * As cores de cada aparelho vivem com prefixo (`lcd*`, `irc*`, `jan*`); o tema escuro apaga a luz do visor,
   * escurece o cliente de IRC e troca o esquema de cores das janelas.
   */
  retro: {
    fonte: FONTE_PIXEL,
    tamanho: 64,
    alturaLinha: 1.0,
    margem: 24,
    alturaStatus: 0,
    claro: {
      fundo: '#a9c48e', lcd: '#a9c48e', lcdCentro: '#bcd6a0', lcdTinta: '#1c2716', lcdGrade: 'rgba(255, 255, 255, 0.22)', lcdFantasma: 'rgba(28, 39, 22, 0.06)',
      ircFundo: '#ffffff', ircTexto: '#141414', ircSuave: '#7a7a7a', ircPainel: '#ececec', ircLinha: '#b9b9b9', ircAcao: '#9a1d9a', ircEntrada: '#16801c', ircSaida: '#a01818', ircTopo: '#dcdcdc', ircSelecao: '#2b4f8c', ircTextoSelecao: '#ffffff', ircOp: '#a01818',
      janDesktop: '#2f7473', janFace: '#c4c4c0', janLuz: '#ffffff', janSombra: '#808080', janEscura: '#1a1a1a', janTitulo: ['#14306e', '#5b88c4'], janTituloInativo: ['#7d7d7d', '#b8b8b8'], janTextoTitulo: '#ffffff', janTexto: '#111111', janCampo: '#ffffff', janSelecao: '#14306e', janTextoSelecao: '#ffffff', janBarra: '#c4c4c0',
    },
    escuro: {
      fundo: '#7f8a77', lcd: '#7f8a77', lcdCentro: '#8a957f', lcdTinta: '#252b21', lcdGrade: 'rgba(255, 255, 255, 0.12)', lcdFantasma: 'rgba(37, 43, 33, 0.05)',
      ircFundo: '#0d0d0f', ircTexto: '#d6d6d6', ircSuave: '#7c7c84', ircPainel: '#17171b', ircLinha: '#2c2c33', ircAcao: '#d78bd7', ircEntrada: '#6fcf6f', ircSaida: '#ef7a7a', ircTopo: '#1d1d22', ircSelecao: '#3b5c99', ircTextoSelecao: '#ffffff', ircOp: '#ef7a7a',
      janDesktop: '#25313b', janFace: '#8f9ba3', janLuz: '#c9d2d8', janSombra: '#4e585f', janEscura: '#14181b', janTitulo: ['#283a4c', '#6e879c'], janTituloInativo: ['#5d666d', '#88929a'], janTextoTitulo: '#f2f4f6', janTexto: '#0e1215', janCampo: '#d9dfe3', janSelecao: '#283a4c', janTextoSelecao: '#ffffff', janBarra: '#8f9ba3',
    },
  },
  /** Terminal de fósforo: a cor vem de `dados.fosforo`; o tema escuro só apaga o brilho do vidro. */
  terminal: {
    fonte: FONTE_PIXEL,
    tamanho: 38,
    alturaLinha: 1.08,
    margem: 34,
    alturaStatus: 0,
    claro: { fundo: '#060a07', vidro: 0.16, linhas: 'rgba(0, 0, 0, 0.32)' },
    escuro: { fundo: '#030504', vidro: 0.07, linhas: 'rgba(0, 0, 0, 0.42)' },
  },
  /** Câmera de segurança: imagem lavada, ruído e o texto da gravação queimado por cima. */
  cctv: {
    fonte: FONTE_PIXEL,
    tamanho: 46,
    alturaLinha: 1.05,
    margem: 30,
    alturaStatus: 0,
    claro: { fundo: '#101211', texto: '#f4f4ee', contorno: 'rgba(0, 0, 0, 0.85)', gravando: '#ff3326', tom: '#d9e6dc', linhas: 'rgba(0, 0, 0, 0.22)' },
    escuro: { fundo: '#060707', texto: '#f4f4ee', contorno: 'rgba(0, 0, 0, 0.85)', gravando: '#ff3326', tom: '#b8c9d9', linhas: 'rgba(0, 0, 0, 0.3)' },
  },
  neutra: {
    fonte: FONTE_UI,
    tamanho: 28,
    alturaLinha: 1.35,
    margem: 24,
    alturaStatus: 48,
    claro: { fundo: '#ffffff', texto: '#202124', suave: '#6b7078', linha: '#e1e3e6', icone: '#4a4f57' },
    escuro: { fundo: '#121315', texto: '#e8eaed', suave: '#9aa0a8', linha: '#2a2c30', icone: '#b4b9c0' },
  },
};

/** Só o que cada pele muda da sua família. */
const AJUSTES = {
  tucano: { papelDeParede: 'folhas' },
  'correio-azul': {
    raioBalao: 26,
    raioMenor: 8,
    estiloRabinho: 'gota',
    cantosDeGrupo: true,
    papelDeParede: 'losangos',
    claro: { topo: '#1d5fa8', textoTopoSuave: '#c5dcf3', fundo: '#dfe8f2', balaoEu: '#d8ecfb', separador: '#c9d8e8', textoSeparador: '#3d5570', emblema: '#2f80d1', barraCitacao: '#1d5fa8', citacaoEu: '#c3dbf5', vistoLido: '#2f80d1', padrao: '#cfdcea', sombraBalao: 'rgba(20, 45, 80, 0.13)', avatar: '#5b8fd0', rodape: '#ffffff', campo: '#ffffff', icone: '#7b8ea3', link: '#1d6fc4' },
    escuro: { topo: '#17283b', fundo: '#0d141c', balaoEu: '#1c4a7a', balaoEle: '#1d2733', barraCitacao: '#6bb3f2', citacaoEu: '#173d63', citacaoEle: '#161f29', emblema: '#2f80d1', textoEmblema: '#ffffff', vistoLido: '#8cc8ff', separador: '#1a2533', textoSeparador: '#9fb4ca', padrao: '#121c27', avatar: '#3d6a9e', rodape: '#17212d', campo: '#17212d', textoCampo: '#7d8fa3', link: '#7cc0ff' },
  },
  bolha: {
    raioBalao: 34,
    raioMenor: 34,
    padH: 24,
    padV: 14,
    alturaTopo: 120,
    rabinho: 12,
    estiloRabinho: 'gota',
    folga: 3,
    claro: { topo: '#f6f6f8', textoTopo: '#16161a', textoTopoSuave: '#7a7a82', fundo: '#ffffff', balaoEu: '#2a8cf7', balaoEle: '#e9e9ee', textoEu: '#ffffff', textoEle: '#16161a', hora: '#8a8a92', vistoLido: '#2a8cf7', visto: '#8a8a92', separador: '#ffffff', textoSeparador: '#8a8a92', citacaoEu: '#1f6fcd', citacaoEle: '#d6d6dc', barraCitacao: '#8a8a92', rodape: '#f6f6f8', campo: '#ffffff', textoCampo: '#a0a0a8', icone: '#2a8cf7', emblema: '#2a8cf7', avatar: '#a3a8b4', sistema: '#ffffff', textoSistema: '#8a8a92', link: '#1f74d8', linkEu: '#ffffff', horaEu: 'rgba(255, 255, 255, 0.78)' },
    escuro: { topo: '#1c1c1e', textoTopo: '#ffffff', textoTopoSuave: '#8e8e93', fundo: '#000000', balaoEu: '#2a8cf7', balaoEle: '#26262a', textoEu: '#ffffff', textoEle: '#ffffff', hora: '#8e8e93', vistoLido: '#2a8cf7', visto: '#8e8e93', separador: '#000000', textoSeparador: '#8e8e93', citacaoEu: '#1f6fcd', citacaoEle: '#34343a', barraCitacao: '#8e8e93', rodape: '#1c1c1e', campo: '#000000', textoCampo: '#6e6e74', icone: '#2a8cf7', emblema: '#2a8cf7', avatar: '#5d6270', sistema: '#000000', textoSistema: '#8e8e93', link: '#4aa3ff', linkEu: '#ffffff', horaEu: 'rgba(255, 255, 255, 0.78)' },
  },
  sms: {
    raioBalao: 30,
    raioMenor: 8,
    estiloRabinho: 'nenhum',
    cantosDeGrupo: true,
    claro: { topo: '#f3f6fc', textoTopo: '#1f1f1f', textoTopoSuave: '#5f6368', fundo: '#ffffff', balaoEu: '#d3e3fd', balaoEle: '#eef1f6', textoEu: '#041e49', textoEle: '#1f1f1f', hora: '#5f6368', icone: '#444746', emblema: '#0b57d0', textoEmblema: '#ffffff', separador: '#ffffff', textoSeparador: '#5f6368', rodape: '#ffffff', campo: '#eef1f6', avatar: '#e8a33d', barraCitacao: '#0b57d0', citacaoEu: '#bcd2f7', citacaoEle: '#e1e5ec', sistema: '#ffffff', textoSistema: '#5f6368', vistoLido: '#0b57d0', link: '#0b57d0' },
    escuro: { topo: '#1b1c1f', textoTopo: '#e3e3e3', textoTopoSuave: '#9aa0a6', fundo: '#131314', balaoEu: '#0842a0', balaoEle: '#2d2e30', textoEu: '#d3e3fd', textoEle: '#e3e3e3', hora: '#9aa0a6', icone: '#c4c7c5', emblema: '#a8c7fa', textoEmblema: '#062e6f', separador: '#131314', textoSeparador: '#9aa0a6', rodape: '#131314', campo: '#2d2e30', textoCampo: '#9aa0a6', avatar: '#b37a25', barraCitacao: '#a8c7fa', citacaoEu: '#06357d', citacaoEle: '#3a3b3e', sistema: '#131314', textoSistema: '#9aa0a6', vistoLido: '#a8c7fa', link: '#a8c7fa' },
  },
  'vila-mail': {
    claro: {
      avatar: '#c5543a', marca: '#c5543a', fundo: '#ffffff', topo: '#fbf8f6', anexo: '#f6f1ee', lateral: '#fbf8f6', campo: '#f1ebe7',
      selecao: '#f8dcd2', textoSelecao: '#6e2412', escrever: '#f8dcd2', textoEscrever: '#6e2412', lido: '#f8f6f4',
    },
    escuro: {
      avatar: '#a8442f', marca: '#e07b62', fundo: '#17181b', topo: '#1f2024', anexo: '#25262b', lateral: '#1f2024', campo: '#2a2b30',
      selecao: '#4a2a22', textoSelecao: '#ffd9cc', escrever: '#4a2a22', textoEscrever: '#ffd9cc', lido: '#1b1c20',
    },
  },
  impresso: {
    // a página que o navegador imprime: tinta preta no papel do documento (o fundo é transparente)
    tamanho: 24,
    tamanhoAssunto: 32,
    tamanhoPequeno: 19,
    alturaLinha: 1.38,
    margem: 60,
    alturaStatus: 0,
    alturaTopo: 0,
    soClaro: true,
    claro: {
      fundo: '#ffffff00', topo: '#ffffff00', textoTopo: '#000000', texto: '#141414', suave: '#4f4f4f', linha: '#8a8a8a', avatar: '#777777',
      anexo: '#00000000', citacao: '#3c3c3c', barraCitacao: '#9a9a9a', marca: '#a8483a', chip: '#00000000', textoChip: '#333333',
      aviso: '#00000000', textoAviso: '#333333', perigo: '#00000000', textoPerigo: '#7a1d14', icone: '#333333', botao: '#8a8a8a',
    },
  },
  retrato: {
    fotoSangrada: true,
    legendaDepois: true,
    tituloTopo: 'Retrato',
    claro: { destaque: '#e2513c', avatar: '#c9a27a' },
    escuro: { destaque: '#ff7a63', avatar: '#8c6a47' },
  },
  mural: {
    raioFoto: 24,
    claro: { fundo: '#ffffff', destaque: '#1f8fd6', avatar: '#6f8fb0', linha: '#e4e8ec', suave: '#66717d' },
    escuro: { fundo: '#0b0f14', topo: '#0b0f14', destaque: '#4cb8f7', avatar: '#4d6a87', linha: '#232b34', suave: '#8794a1' },
  },
  'forum-aurora': {},
  navegador: {},
};

const FAMILIA_DA_PELE = {
  tucano: 'mensageiro',
  'correio-azul': 'mensageiro',
  bolha: 'mensageiro',
  sms: 'mensageiro',
  'vila-mail': 'email',
  impresso: 'email',
  retrato: 'social',
  mural: 'social',
  'forum-aurora': 'forum',
  navegador: 'navegador',
  sistema: 'sistema',
  banco: 'banco',
  retro: 'retro',
  terminal: 'terminal',
  cctv: 'cctv',
};

/** Cores de marca dos sites fictícios (jornais, buscadores); o nome escolhe uma, sempre a mesma. */
export const CORES_MARCA = Object.freeze(['#b3121f', '#0b3d91', '#1f5f3f', '#6b2c91', '#b8580a', '#1d1d1d', '#00707a', '#8a1538']);

export function corDaMarca(nome, paleta = CORES_MARCA) {
  let h = 0;
  for (const ch of String(nome ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return paleta[h % paleta.length];
}

/** Cores de marca dos bancos fictícios; o nome escolhe uma, sempre a mesma. */
export const CORES_BANCO = Object.freeze(['#0d5c63', '#7a2e3a', '#1f4e9c', '#2f6b3a', '#4a3a8c', '#8a5a14']);

export function corDoBanco(nome) {
  let h = 0;
  for (const ch of String(nome ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_BANCO[h % CORES_BANCO.length];
}

/**
 * A pele resolvida para um tema: `{ id, familia, tema, ...metricas, cores }`.
 * Pele sem desenho próprio ainda (T6 a T8) cai na família neutra.
 */
export function peleDe(id, tema = 'claro') {
  if (!Object.hasOwn(TELA_PELES, id)) throw new Error(`Pele desconhecida: ${id}.`);
  if (tema !== 'claro' && tema !== 'escuro') throw new Error(`Tema desconhecido: ${tema}.`);
  const familia = FAMILIA_DA_PELE[id] ?? 'neutra';
  const base = FAMILIAS[familia];
  const aj = AJUSTES[id] ?? {};
  const { claro: _c, escuro: _e, ...metricasBase } = base;
  const { claro: _ac, escuro: _ae, ...metricasAj } = aj;
  return {
    id,
    familia,
    tema,
    ...metricasBase,
    ...metricasAj,
    // papel não tem tema escuro: a pele `soClaro` usa as cores claras nos dois temas
    cores: aj.soClaro ? { ...base.claro, ...(aj.claro ?? {}) } : { ...base[tema], ...(aj[tema] ?? {}) },
  };
}

/** Cores de remetente em grupo (nome colorido) quando o membro não traz a sua. */
export const CORES_REMETENTE = Object.freeze([
  '#c2410c', '#0f766e', '#6d28d9', '#b45309', '#be185d', '#1d4ed8', '#4d7c0f', '#9f1239',
]);

export function corDoRemetente(nome, membros = []) {
  const m = membros.find(x => x.nome === nome);
  if (m?.cor) return m.cor;
  let h = 0;
  for (const c of String(nome)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_REMETENTE[h % CORES_REMETENTE.length];
}
