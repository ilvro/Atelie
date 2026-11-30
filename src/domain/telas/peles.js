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
  alturaTopo: 112,
  alturaRodape: 104,
  rabinho: 14,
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
    },
    escuro: {
      fundo: '#0e1614', topo: '#1a2624', textoTopo: '#ecf3f1', textoTopoSuave: '#8aa39d',
      balaoEu: '#0d5a45', balaoEle: '#202c2a', textoEu: '#eaf5f0', textoEle: '#e6efec',
      hora: '#8aa39d', vistoLido: '#53bdeb', visto: '#8aa39d',
      separador: '#1d2a27', textoSeparador: '#9bb3ad', sistema: '#2b2a1a', textoSistema: '#e6d9a0',
      citacaoEu: '#0a4a39', citacaoEle: '#17211f', barraCitacao: '#2dd4bf', link: '#6cc4f0',
      rodape: '#1a2624', campo: '#27332f', textoCampo: '#8aa39d', icone: '#b6c9c4', emblema: '#17b26a', textoEmblema: '#06251c',
    },
  },
  email: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoAssunto: 38,
    tamanhoPequeno: 22,
    alturaLinha: 1.4,
    margem: 28,
    alturaTopo: 104,
    raioAvatar: 999,
    claro: {
      fundo: '#ffffff', topo: '#ffffff', textoTopo: '#2a2f36', texto: '#22262c', suave: '#6a727c', linha: '#e3e6ea',
      avatar: '#5b7bd5', textoAvatar: '#ffffff', citacao: '#6a727c', barraCitacao: '#c3c9d1',
      aviso: '#fff4d6', textoAviso: '#6b4b00', perigo: '#fde2e0', textoPerigo: '#8a1c13',
      anexo: '#f1f3f6', link: '#1a62c4', icone: '#4a525c',
    },
    escuro: {
      fundo: '#16181c', topo: '#1e2126', textoTopo: '#e8eaed', texto: '#e3e5e8', suave: '#9aa1ab', linha: '#2a2e35',
      avatar: '#4a67b8', textoAvatar: '#ffffff', citacao: '#9aa1ab', barraCitacao: '#3a4049',
      aviso: '#3a3012', textoAviso: '#f0d98a', perigo: '#3d1b18', textoPerigo: '#f2b1ab',
      anexo: '#23272d', link: '#8ab4f8', icone: '#b4bac3',
    },
  },
  social: {
    fonte: FONTE_UI,
    tamanho: 28,
    tamanhoNome: 28,
    tamanhoPequeno: 22,
    alturaLinha: 1.38,
    margem: 24,
    alturaTopo: 104,
    claro: {
      fundo: '#ffffff', topo: '#ffffff', textoTopo: '#1b1b1b', texto: '#1b1b1b', suave: '#737373', linha: '#e6e6e6',
      avatar: '#c9a27a', textoAvatar: '#ffffff', destaque: '#d6336c', foto: '#d9d9d9', icone: '#1b1b1b',
    },
    escuro: {
      fundo: '#101010', topo: '#181818', textoTopo: '#f2f2f2', texto: '#f2f2f2', suave: '#9a9a9a', linha: '#2a2a2a',
      avatar: '#8c6a47', textoAvatar: '#ffffff', destaque: '#f06595', foto: '#2b2b2b', icone: '#f2f2f2',
    },
  },
  neutra: {
    fonte: FONTE_UI,
    tamanho: 28,
    alturaLinha: 1.35,
    margem: 24,
    claro: { fundo: '#ffffff', texto: '#202124', suave: '#6b7078', linha: '#e1e3e6', icone: '#4a4f57' },
    escuro: { fundo: '#121315', texto: '#e8eaed', suave: '#9aa0a8', linha: '#2a2c30', icone: '#b4b9c0' },
  },
};

/** Só o que cada pele muda da sua família. */
const AJUSTES = {
  tucano: {},
  'correio-azul': {
    raioBalao: 26,
    claro: { topo: '#1d5fa8', textoTopoSuave: '#c5dcf3', fundo: '#e8eef5', balaoEu: '#d8e9fb', separador: '#dbe6f2', emblema: '#2f80d1', barraCitacao: '#1d5fa8', citacaoEu: '#c3dbf5' },
    escuro: { topo: '#17283b', fundo: '#0d141c', balaoEu: '#1c4a7a', balaoEle: '#1d2733', barraCitacao: '#6bb3f2', citacaoEu: '#173d63', citacaoEle: '#161f29', emblema: '#2f80d1' },
  },
  bolha: {
    raioBalao: 34,
    raioMenor: 34,
    padH: 22,
    padV: 14,
    alturaTopo: 120,
    rabinho: 12,
    claro: { topo: '#f6f6f8', textoTopo: '#16161a', textoTopoSuave: '#7a7a82', fundo: '#ffffff', balaoEu: '#2a8cf7', balaoEle: '#e7e7ec', textoEu: '#ffffff', textoEle: '#16161a', hora: '#8a8a92', vistoLido: '#2a8cf7', visto: '#8a8a92', separador: '#ffffff', textoSeparador: '#8a8a92', citacaoEu: '#1f6fcd', citacaoEle: '#d6d6dc', barraCitacao: '#8a8a92', rodape: '#f6f6f8', campo: '#ffffff', icone: '#2a8cf7', emblema: '#2a8cf7' },
    escuro: { topo: '#1c1c1e', textoTopo: '#ffffff', textoTopoSuave: '#8e8e93', fundo: '#000000', balaoEu: '#2a8cf7', balaoEle: '#26262a', textoEu: '#ffffff', textoEle: '#ffffff', hora: '#8e8e93', vistoLido: '#2a8cf7', visto: '#8e8e93', separador: '#000000', textoSeparador: '#8e8e93', citacaoEu: '#1f6fcd', citacaoEle: '#34343a', barraCitacao: '#8e8e93', rodape: '#1c1c1e', campo: '#000000', icone: '#2a8cf7', emblema: '#2a8cf7' },
  },
  sms: {
    raioBalao: 18,
    raioMenor: 18,
    claro: { topo: '#f1f3f4', textoTopo: '#202124', textoTopoSuave: '#5f6368', fundo: '#ffffff', balaoEu: '#d3e3fd', balaoEle: '#f1f3f4', textoEu: '#041e49', textoEle: '#202124', hora: '#5f6368', icone: '#444746', emblema: '#0b57d0' },
    escuro: { topo: '#1f1f1f', textoTopo: '#e3e3e3', textoTopoSuave: '#9aa0a6', fundo: '#131314', balaoEu: '#0842a0', balaoEle: '#2d2e30', textoEu: '#d3e3fd', textoEle: '#e3e3e3', hora: '#9aa0a6', icone: '#c4c7c5', emblema: '#a8c7fa' },
  },
  'vila-mail': {
    claro: { avatar: '#c5543a' },
    escuro: { avatar: '#a8442f' },
  },
  impresso: {
    tamanho: 26,
    claro: { fundo: '#ffffff', topo: '#ffffff', textoTopo: '#000000', texto: '#111111', suave: '#555555', linha: '#999999', avatar: '#777777', anexo: '#f2f2f2' },
    escuro: { fundo: '#ffffff', topo: '#ffffff', textoTopo: '#000000', texto: '#111111', suave: '#555555', linha: '#999999', avatar: '#777777', anexo: '#f2f2f2' },
  },
  retrato: {},
  mural: {
    claro: { fundo: '#f4f6f8', destaque: '#1d9bf0', avatar: '#6f8fb0' },
    escuro: { fundo: '#0b0f14', topo: '#10151c', destaque: '#4cb8f7', avatar: '#4d6a87' },
  },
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
};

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
    cores: { ...base[tema], ...(aj[tema] ?? {}) },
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
