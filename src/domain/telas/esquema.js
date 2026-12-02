/**
 * Camada `tela`: dados estruturados de interface (conversa, e-mail, post, retrô…).
 *
 * Um esquema declarativo por tipo. `normalizarTela` valida e devolve a tela com os
 * valores padrão preenchidos; `erroTela` devolve só o problema (ou null), com o caminho
 * do campo, para o `validateHandout` e para erros legíveis na ponte.
 */

export const TELA_LIMITES = Object.freeze({
  mensagens: 80,
  linhas: 120,
  itens: 60,
  texto: 2000,
  corpo: 5000,
  curto: 120,
  nome: 60,
});

export const TELA_TEMAS = ['claro', 'escuro'];

/** Peles fictícias (a aparência vem na T3). Nenhuma reproduz um app real. */
export const TELA_PELES = Object.freeze({
  tucano: 'Tucano · mensageiro verde-petróleo',
  'correio-azul': 'Correio Azul · mensageiro azul de canais',
  bolha: 'Bolha · mensagens do celular de maçã fictício',
  sms: 'SMS genérico de Android',
  'vila-mail': 'Vila Mail · cliente de e-mail',
  impresso: 'E-mail impresso pelo navegador',
  retrato: 'Retrato · rede de fotos',
  mural: 'Mural · rede de texto e comentários',
  'forum-aurora': 'Fórum Aurora · fórum anos 2000',
  navegador: 'Navegador · web, busca e histórico',
  sistema: 'Sistema do celular · bloqueio, chamadas, galeria, notas',
  banco: 'Banco fictício · comprovantes',
  retro: 'Retrô · celular de teclas, pager, IRC, janelas dos anos 90',
  terminal: 'Terminal de fósforo',
  cctv: 'Câmera de segurança',
});

// ── Descritores ──────────────────────────────────────────────────────────────

const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const DURACAO_RE = /^\d{1,2}(:[0-5]\d){1,2}$/;
const COR_RE = /^#[0-9a-fA-F]{6}$/;

const texto = (max = TELA_LIMITES.curto, { obrig = false, padrao } = {}) => ({ t: 'texto', max, obrig, padrao });
const escolha = (valores, padrao) => ({ t: 'escolha', valores, padrao });
const num = (min, max, { padrao, inteiro = false } = {}) => ({ t: 'num', min, max, padrao, inteiro });
const bool = padrao => ({ t: 'bool', padrao });
const hora = ({ obrig = false, padrao } = {}) => ({ t: 'hora', obrig, padrao });
const duracao = ({ obrig = false } = {}) => ({ t: 'duracao', obrig });
const imagem = () => ({ t: 'imagem' });
const cor = () => ({ t: 'cor' });
const lista = (item, max, { min = 0 } = {}) => ({ t: 'lista', item, max, min });
const obj = (campos, { obrig = false, regra } = {}) => ({ t: 'obj', campos, obrig, regra });
const textos = (max, tam = TELA_LIMITES.curto, { vazios = false } = {}) => lista(texto(tam, vazios ? { padrao: '' } : { obrig: true }), max);

const L = TELA_LIMITES;
const nome = (opts) => texto(L.nome, opts);
const pessoa = (opts) => obj({ nome: nome({ obrig: true, padrao: 'Remetente' }), endereco: texto(L.curto), avatar: imagem() }, opts);

/** `auto`: desktop quando a tela tem 1000 pt ou mais de largura (na escala dela); celular abaixo disso. */
const FORMATO_EMAIL = escolha(['auto', 'celular', 'desktop'], 'auto');
const FORMATO_WEB = FORMATO_EMAIL;

const ESTADOS = ['enviando', 'enviada', 'entregue', 'lida'];
const TIPOS_MENSAGEM = ['texto', 'audio', 'foto', 'apagada', 'sistema', 'chamada-perdida', 'localizacao', 'link', 'figurinha'];

function regraMensagem(m) {
  const tipo = m.tipo ?? 'texto';
  const temTexto = typeof m.texto === 'string' && m.texto.trim() !== '';
  if (tipo !== 'sistema' && !m.hora) return ['hora', 'Hora obrigatória (HH:MM).'];
  if ((tipo === 'texto' || tipo === 'sistema') && !temTexto) return ['texto', `Mensagem do tipo ${tipo} precisa de texto.`];
  if (tipo === 'audio' && !m.duracao) return ['duracao', 'Áudio precisa de duração (M:SS).'];
  if (tipo === 'link' && !temTexto && !m.link?.url) return ['link', 'Link precisa de texto ou de link.url.'];
  return null;
}

const mensagem = obj({
  de: nome({ obrig: true }),
  texto: texto(L.texto),
  hora: hora(),
  data: texto(40),
  estado: escolha(ESTADOS),
  tipo: escolha(TIPOS_MENSAGEM, 'texto'),
  resposta: obj({ de: nome({ obrig: true }), texto: texto(L.curto * 2) }),
  encaminhada: escolha([false, true, 'frequente'], false),
  editada: bool(false),
  duracao: duracao(),
  imagem: imagem(),
  link: obj({ url: texto(300), titulo: texto(L.curto), dominio: texto(80), imagem: imagem() }),
}, { regra: regraMensagem });

const comentario = obj({
  autor: nome({ obrig: true }),
  avatar: imagem(),
  texto: texto(L.texto, { obrig: true }),
  data: texto(40),
  curtidas: num(0, 1e9, { inteiro: true }),
  resposta: bool(false),
});

// ── Esquemas por tipo ────────────────────────────────────────────────────────

export const TELA_ESQUEMAS = Object.freeze({
  conversa: {
    pele: 'tucano',
    dados: {
      contato: obj({ nome: nome({ obrig: true, padrao: 'Contato' }), status: texto(80), visto: texto(40), online: bool(false), avatar: imagem() }, { obrig: true }),
      grupo: obj({ nome: nome({ obrig: true }), membros: lista(obj({ nome: nome({ obrig: true }), cor: cor() }), 40) }),
      mensagens: lista(mensagem, L.mensagens),
      separadores: escolha(['auto', 'nenhum'], 'auto'),
      digitando: nome(),
      naoLidas: num(0, 9999, { inteiro: true }),
    },
  },
  'lista-conversas': {
    pele: 'tucano',
    dados: {
      titulo: texto(L.nome),
      conversas: lista(obj({
        nome: nome({ obrig: true }),
        previa: texto(L.curto * 2),
        hora: texto(20),
        naoLidas: num(0, 9999, { inteiro: true }),
        fixada: bool(false),
        silenciada: bool(false),
        estado: escolha(ESTADOS),
        avatar: imagem(),
      }), L.itens),
    },
  },
  'email-leitura': {
    pele: 'vila-mail',
    dados: {
      assunto: texto(200, { obrig: true, padrao: '(sem assunto)' }),
      de: pessoa({ obrig: true }),
      para: textos(20),
      cc: textos(20),
      data: texto(60),
      corpo: texto(L.corpo),
      anexos: lista(obj({ nome: texto(L.curto, { obrig: true }), tamanho: texto(20), tipo: texto(20), imagem: imagem() }), 12),
      externo: bool(false),
      rotulo: escolha([null, 'spam', 'phishing'], null),
      pasta: texto(L.nome),
      estrela: bool(false),
      /** Mensagens anteriores da corrente, da mais antiga para a mais recente; aparecem citadas sob o corpo. */
      corrente: lista(obj({
        de: pessoa({ obrig: true }),
        para: textos(20),
        cc: textos(20),
        data: texto(60),
        assunto: texto(200),
        corpo: texto(L.corpo),
        encaminhada: bool(false),
      }), 12),
      formato: FORMATO_EMAIL,
      /** Cabeçalho e rodapé que o navegador põe na impressão (pele `impresso`). */
      impressao: obj({ data: texto(60), titulo: texto(200), url: texto(300), pagina: texto(20), conta: texto(L.curto) }),
    },
  },
  'email-caixa': {
    pele: 'vila-mail',
    dados: {
      conta: texto(L.curto),
      pasta: texto(L.nome, { padrao: 'Caixa de entrada' }),
      pastas: lista(obj({ nome: nome({ obrig: true }), contagem: num(0, 1e6, { inteiro: true }) }), 16),
      busca: texto(L.curto),
      emails: lista(obj({
        de: nome({ obrig: true }),
        assunto: texto(200, { obrig: true }),
        previa: texto(L.curto * 2),
        data: texto(40),
        lido: bool(false),
        estrela: bool(false),
        anexo: bool(false),
        rotulo: texto(30),
        importante: bool(false),
      }), L.itens),
      total: num(0, 1e7, { inteiro: true }),
      formato: FORMATO_EMAIL,
    },
  },
  bloqueio: {
    pele: 'sistema',
    dados: {
      hora: hora({ obrig: true, padrao: '03:12' }),
      data: texto(60),
      papelDeParede: imagem(),
      bateria: num(0, 100, { inteiro: true, padrao: 100 }),
      operadora: texto(30),
      chamadasPerdidas: num(0, 999, { inteiro: true }),
      notificacoes: lista(obj({ app: nome({ obrig: true }), titulo: texto(L.curto), texto: texto(L.curto * 3, { obrig: true }), hora: texto(20) }), 20),
    },
  },
  chamadas: {
    pele: 'sistema',
    dados: {
      chamadas: lista(obj({
        nome: nome(),
        numero: texto(30),
        hora: texto(20, { obrig: true }),
        data: texto(40),
        tipo: escolha(['perdida', 'recebida', 'feita'], 'recebida'),
        duracao: duracao(),
        vezes: num(1, 999, { inteiro: true }),
      }, { regra: c => (!c.nome && !c.numero ? ['nome', 'Chamada precisa de nome ou número.'] : null) }), L.itens),
    },
  },
  post: {
    pele: 'retrato',
    dados: {
      autor: obj({ nome: nome({ obrig: true, padrao: 'Perfil' }), usuario: texto(L.nome), avatar: imagem(), verificado: bool(false) }, { obrig: true }),
      texto: texto(L.texto),
      imagem: imagem(),
      local: texto(L.curto),
      data: texto(40),
      curtidas: num(0, 1e9, { inteiro: true }),
      comentarios: num(0, 1e9, { inteiro: true }),
      compartilhamentos: num(0, 1e9, { inteiro: true }),
    },
  },
  perfil: {
    pele: 'retrato',
    dados: {
      nome: nome({ obrig: true, padrao: 'Perfil' }),
      usuario: texto(L.nome),
      bio: texto(300),
      avatar: imagem(),
      verificado: bool(false),
      link: texto(L.curto),
      seguidores: num(0, 1e10, { inteiro: true }),
      seguindo: num(0, 1e10, { inteiro: true }),
      publicacoes: num(0, 1e7, { inteiro: true }),
      fotos: lista(imagem(), 30),
    },
  },
  comentarios: {
    pele: 'mural',
    dados: {
      post: obj({ autor: nome({ obrig: true }), texto: texto(L.texto) }),
      comentarios: lista(comentario, L.itens),
    },
  },
  'noticia-web': {
    pele: 'navegador',
    dados: {
      veiculo: texto(L.nome, { obrig: true, padrao: 'Portal' }),
      url: texto(300),
      secao: texto(L.nome),
      manchete: texto(200, { obrig: true, padrao: 'Manchete' }),
      linhaFina: texto(300),
      autor: texto(L.curto),
      data: texto(60),
      imagem: imagem(),
      legenda: texto(200),
      corpo: texto(L.corpo),
      leiaTambem: textos(6, 200),
      comentarios: lista(comentario, 20),
      cookies: bool(false),
      anuncio: bool(false),
      formato: FORMATO_WEB,
    },
  },
  forum: {
    pele: 'forum-aurora',
    dados: {
      forum: texto(L.nome, { padrao: 'Fórum' }),
      secao: texto(L.nome),
      topico: texto(200, { obrig: true, padrao: 'Tópico' }),
      posts: lista(obj({
        autor: nome({ obrig: true }),
        avatar: imagem(),
        cargo: texto(L.nome),
        data: texto(60),
        texto: texto(L.texto, { obrig: true }),
        assinatura: texto(200),
        editado: texto(80),
      }), 40),
    },
  },
  busca: {
    pele: 'navegador',
    dados: {
      motor: texto(L.nome),
      termo: texto(200, { obrig: true, padrao: '' }),
      resultados: lista(obj({ titulo: texto(200, { obrig: true }), url: texto(300), trecho: texto(400) }), 20),
      sugestoes: textos(10),
      formato: FORMATO_WEB,
    },
  },
  historico: {
    pele: 'navegador',
    dados: {
      data: texto(60),
      /** `data` da entrada abre uma seção nova (como "Ontem"); sem ela, vale a `data` da página. */
      entradas: lista(obj({ hora: texto(20, { obrig: true }), titulo: texto(200, { obrig: true }), url: texto(300), data: texto(60) }), L.itens),
      formato: FORMATO_WEB,
    },
  },
  localizacao: {
    pele: 'sistema',
    dados: {
      data: texto(60),
      lugares: lista(obj({
        nome: texto(L.curto, { obrig: true }),
        endereco: texto(200),
        chegada: texto(20),
        saida: texto(20),
        modo: escolha([null, 'a-pe', 'carro', 'onibus', 'bicicleta', 'metro'], null),
      }), 30),
    },
  },
  galeria: {
    pele: 'sistema',
    dados: {
      album: texto(L.nome),
      aviso: texto(200),
      fotos: lista(obj({ imagem: imagem(), data: texto(40), apagada: bool(false), video: duracao() }), L.itens),
    },
  },
  'notas-app': {
    pele: 'sistema',
    dados: {
      notas: lista(obj({ titulo: texto(L.curto, { obrig: true }), previa: texto(200), data: texto(40) }), 40),
      aberta: obj({ titulo: texto(L.curto), texto: texto(L.corpo), data: texto(60) }),
    },
  },
  comprovante: {
    pele: 'banco',
    dados: {
      banco: texto(L.nome, { obrig: true, padrao: 'Banco' }),
      tipo: texto(L.nome, { padrao: 'Transferência' }),
      valor: texto(40, { obrig: true, padrao: 'R$ 0,00' }),
      data: texto(60),
      hora: texto(20),
      de: obj({ nome: nome({ obrig: true }), documento: texto(40), instituicao: texto(L.nome) }),
      para: obj({ nome: nome({ obrig: true }), chave: texto(L.curto), documento: texto(40), instituicao: texto(L.nome) }),
      codigo: texto(L.curto),
      descricao: texto(200),
    },
  },
  'sms-retro': {
    pele: 'retro',
    dados: {
      contato: nome({ obrig: true, padrao: 'Contato' }),
      operadora: texto(30),
      mensagens: lista(obj({ de: nome({ obrig: true }), texto: texto(480, { obrig: true }), hora: texto(20) }), L.mensagens),
    },
  },
  pager: {
    pele: 'retro',
    dados: {
      mensagens: lista(obj({ texto: texto(240, { obrig: true }), hora: texto(20), de: texto(40) }), 20),
    },
  },
  irc: {
    pele: 'retro',
    dados: {
      servidor: texto(L.curto),
      canal: texto(L.nome, { obrig: true, padrao: '#canal' }),
      topico: texto(300),
      nicks: textos(60, 30),
      linhas: lista(obj({
        hora: texto(20),
        nick: texto(30),
        texto: texto(L.texto, { obrig: true }),
        tipo: escolha(['msg', 'acao', 'entrada', 'saida', 'sistema'], 'msg'),
      }, { regra: l => ((l.tipo ?? 'msg') !== 'sistema' && !l.nick ? ['nick', 'Linha de IRC precisa de nick (exceto as de sistema).'] : null) }), L.linhas),
    },
  },
  terminal: {
    pele: 'terminal',
    dados: {
      titulo: texto(L.curto),
      prompt: texto(80, { padrao: '$' }),
      linhas: textos(L.linhas, 400, { vazios: true }),
      cursor: bool(true),
      fosforo: escolha(['verde', 'ambar', 'branco'], 'verde'),
    },
  },
  'janela-retro': {
    pele: 'retro',
    dados: {
      titulo: texto(L.curto, { obrig: true, padrao: 'Erro' }),
      sistema: texto(L.nome),
      tipo: escolha(['erro', 'aviso', 'arquivos'], 'erro'),
      mensagem: texto(L.texto),
      arquivos: lista(obj({ nome: texto(L.curto, { obrig: true }), tamanho: texto(20), data: texto(40), corrompido: bool(false) }), L.itens),
      botoes: textos(4, 30),
    },
  },
  cctv: {
    pele: 'cctv',
    dados: {
      camera: texto(40, { padrao: 'CAM 01' }),
      local: texto(L.curto),
      data: texto(40),
      hora: hora({ obrig: true, padrao: '03:12:45' }),
      imagem: imagem(),
      gravando: bool(true),
    },
  },
});

export const TELA_TIPOS = Object.freeze(Object.keys(TELA_ESQUEMAS));

// ── Normalização ─────────────────────────────────────────────────────────────

class ErroTela extends Error {
  constructor(caminho, mensagem) {
    super(mensagem);
    this.caminho = caminho;
  }
}

const ehObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const junta = (base, k) => (typeof k === 'number' ? `${base}[${k}]` : base ? `${base}.${k}` : k);
const falha = (caminho, mensagem) => { throw new ErroTela(caminho, mensagem); };
const ausente = v => v === undefined || v === null;
const formata = v => (v === null ? 'null' : typeof v === 'string' ? v : String(v));

function normalizarValor(d, v, caminho) {
  switch (d.t) {
    case 'texto': {
      if (ausente(v)) {
        if (d.padrao !== undefined) return d.padrao;
        if (d.obrig) falha(caminho, 'Campo obrigatório.');
        return undefined;
      }
      if (typeof v !== 'string') falha(caminho, 'Deve ser texto.');
      if (v.length > d.max) falha(caminho, `Texto com até ${d.max} caracteres.`);
      if (d.obrig && d.padrao === undefined && v.trim() === '') falha(caminho, 'Campo obrigatório.');
      return v;
    }
    case 'escolha': {
      if (v === undefined) return d.padrao;
      if (!d.valores.includes(v)) falha(caminho, `Valor inválido (use ${d.valores.map(formata).join(', ')}).`);
      return v;
    }
    case 'num': {
      if (ausente(v)) return d.padrao;
      if (typeof v !== 'number' || !Number.isFinite(v) || v < d.min || v > d.max || (d.inteiro && !Number.isInteger(v))) {
        falha(caminho, `Número${d.inteiro ? ' inteiro' : ''} de ${d.min} a ${d.max}.`);
      }
      return v;
    }
    case 'bool': {
      if (ausente(v)) return d.padrao;
      if (typeof v !== 'boolean') falha(caminho, 'Deve ser true ou false.');
      return v;
    }
    case 'hora': {
      if (ausente(v) || v === '') {
        if (d.padrao !== undefined) return d.padrao;
        if (d.obrig) falha(caminho, 'Hora obrigatória (HH:MM).');
        return undefined;
      }
      if (typeof v !== 'string' || !HORA_RE.test(v)) falha(caminho, 'Hora inválida (use HH:MM ou HH:MM:SS, de 00:00 a 23:59).');
      return v;
    }
    case 'duracao': {
      if (ausente(v) || v === '') {
        if (d.obrig) falha(caminho, 'Duração obrigatória (M:SS).');
        return undefined;
      }
      if (typeof v !== 'string' || !DURACAO_RE.test(v)) falha(caminho, 'Duração inválida (use M:SS ou H:MM:SS, como 0:47).');
      return v;
    }
    case 'imagem': {
      if (ausente(v)) return null;
      const ok = ehObjeto(v)
        && ((typeof v.library === 'string' && v.library !== '') || (typeof v.upload === 'string' && v.upload !== ''))
        && Object.keys(v).every(k => k === 'library' || k === 'upload');
      if (!ok) falha(caminho, 'Imagem deve ser null, { library: id } ou { upload: id }.');
      return { ...v };
    }
    case 'cor': {
      if (ausente(v)) return undefined;
      if (typeof v !== 'string' || !COR_RE.test(v)) falha(caminho, 'Cor inválida (use #rrggbb).');
      return v;
    }
    case 'lista': {
      if (ausente(v)) return [];
      if (!Array.isArray(v)) falha(caminho, 'Deve ser uma lista.');
      if (v.length > d.max) falha(caminho, `No máximo ${d.max} itens (recebidos ${v.length}).`);
      if (v.length < d.min) falha(caminho, `No mínimo ${d.min} itens.`);
      return v.map((item, i) => normalizarValor(d.item, item, junta(caminho, i)));
    }
    case 'obj': {
      if (ausente(v)) {
        if (d.obrig) return normalizarCampos(d, {}, caminho);
        return null;
      }
      if (!ehObjeto(v)) falha(caminho, 'Deve ser um objeto.');
      return normalizarCampos(d, v, caminho);
    }
    default:
      throw new Error(`descritor desconhecido: ${d.t}`);
  }
}

function normalizarCampos(d, v, caminho) {
  for (const k of Object.keys(v)) {
    if (!Object.hasOwn(d.campos, k)) {
      falha(junta(caminho, k), `Campo desconhecido (use ${Object.keys(d.campos).join(', ')}).`);
    }
  }
  const saida = {};
  for (const [k, dk] of Object.entries(d.campos)) {
    const nv = normalizarValor(dk, v[k], junta(caminho, k));
    if (nv !== undefined) saida[k] = nv;
  }
  if (d.regra) {
    const problema = d.regra(saida);
    if (problema) falha(junta(caminho, problema[0]), problema[1]);
  }
  return saida;
}

/** Os dados padrão de um tipo (todos os campos com o valor padrão). */
export function dadosPadrao(tipo) {
  const esquema = TELA_ESQUEMAS[tipo];
  if (!esquema) throw new Error(`Tipo de tela desconhecido: ${tipo}.`);
  return normalizarCampos({ campos: esquema.dados }, {}, '');
}

/**
 * Área segura do aparelho em que a tela está (T10): `topo` é a altura, em pt da tela, que a ilha ou o entalhe
 * ocupam (a barra de status cresce até ali); `lados`, o recuo extra da hora e dos ícones por causa dos cantos.
 */
function normalizarSeguro(v) {
  if (v === undefined || v === null) return null;
  if (!ehObjeto(v)) falha('seguro', 'Deve ser null ou { topo, lados }.');
  for (const k of Object.keys(v)) if (k !== 'topo' && k !== 'lados') falha(`seguro.${k}`, 'Campo desconhecido (use topo, lados).');
  const n = (k, max) => {
    const x = v[k] ?? 0;
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > max) falha(`seguro.${k}`, `Número de 0 a ${max}.`);
    return Math.round(x * 100) / 100;
  };
  return { topo: n('topo', 600), lados: n('lados', 300) };
}

/**
 * Valida a tela e devolve uma cópia com os padrões preenchidos.
 * Lança `Error` com `.caminho` (relativo à tela, ex.: `dados.mensagens[3].estado`).
 */
export function normalizarTela(tela) {
  try {
    if (!ehObjeto(tela)) falha('', 'A tela deve ser um objeto.');
    for (const k of Object.keys(tela)) {
      if (!['tipo', 'pele', 'tema', 'escala', 'dados', 'seguro'].includes(k)) falha(k, 'Campo desconhecido (use tipo, pele, tema, escala, dados, seguro).');
    }
    if (!Object.hasOwn(TELA_ESQUEMAS, tela.tipo)) falha('tipo', `Tipo de tela inválido (use ${TELA_TIPOS.join(', ')}).`);
    const esquema = TELA_ESQUEMAS[tela.tipo];
    const pele = tela.pele ?? esquema.pele;
    if (!Object.hasOwn(TELA_PELES, pele)) falha('pele', `Pele inválida (use ${Object.keys(TELA_PELES).join(', ')}).`);
    const tema = tela.tema ?? 'claro';
    if (!TELA_TEMAS.includes(tema)) falha('tema', 'Tema deve ser claro ou escuro.');
    const escala = tela.escala ?? 1;
    if (typeof escala !== 'number' || !Number.isFinite(escala) || escala < 0.25 || escala > 4) falha('escala', 'Escala de 0.25 a 4.');
    const dados = tela.dados ?? {};
    if (!ehObjeto(dados)) falha('dados', 'Os dados devem ser um objeto.');
    const seguro = normalizarSeguro(tela.seguro);
    return { tipo: tela.tipo, pele, tema, escala, ...(seguro ? { seguro } : {}), dados: normalizarCampos({ campos: esquema.dados }, dados, 'dados') };
  } catch (e) {
    if (!(e instanceof ErroTela)) throw e;
    const erro = new Error(e.caminho ? `${e.caminho}: ${e.message}` : e.message);
    erro.caminho = e.caminho;
    erro.motivo = e.message;
    throw erro;
  }
}

/** O problema da tela, ou null. `{ caminho, motivo }`. */
export function erroTela(tela) {
  try {
    normalizarTela(tela);
    return null;
  } catch (e) {
    if (e.caminho === undefined) throw e;
    return { caminho: e.caminho, motivo: e.motivo };
  }
}

/** As imagens da biblioteca citadas nos dados (avatares, fotos, papel de parede). */
export function imagensDaTela(tela) {
  const refs = [];
  const visita = v => {
    if (Array.isArray(v)) v.forEach(visita);
    else if (ehObjeto(v)) {
      if (typeof v.library === 'string' && Object.keys(v).every(k => k === 'library' || k === 'upload')) refs.push(v.library);
      else Object.values(v).forEach(visita);
    }
  };
  visita(tela?.dados);
  return refs;
}
