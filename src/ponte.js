// Ponte do assistente (só em desenvolvimento; carregada por `main.js` dentro de `if (import.meta.env.DEV)`).
// As ferramentas são criadas por `ferramentasDoAtelie(ctx)`, um contexto injetável: testam-se sem navegador.
// O contexto (montado em `main.js`) entrega o que o Ateliê sabe fazer; nada aqui toca o DOM ou o `localStorage` direto,
// exceto `iniciarPonte`, que liga as peças reais.
import { json, imagem } from '../vendor/mesa-core/ponte.js';
import { acabar, ENVELHECIMENTOS, SILHUETAS, IDADES } from './domain/acabamento/aplicar.js';
import { acrescentarCamadas, listarElementos, MAXIMO_DE_ELEMENTOS, CORES, FIXACOES, FORMAS_DE_CARIMBO, MANCHAS, MOLDURAS, TIPOS_DE_PEDIDO } from './domain/acabamento/elementos.js';
import { compor, ALINHAMENTOS, FORMATOS, FONTES, MAXIMO_DE_BLOCOS, MOLDURAS_DE_PAGINA, SEPARADORES, TIPOS_DE_BLOCO, TIPOS_DE_ITEM } from './domain/acabamento/compor.js';
import { TAMANHOS } from './domain/acabamento/posicionar.js';
import { marcarTrechos, TIPOS_DE_MARCA } from './domain/acabamento/marcas.js';
import { anotacoesDoDocumento, anotar, MAOS, MAXIMO_DE_ANOTACOES, TAMANHOS_DE_LETRA } from './domain/acabamento/anotacoes.js';
import { sanitizarSvg, estilizarSvgComoTinta, tracosParaCamadas, inserirCamadaDeImagem, ESTILOS_SVG, TIPOS_DE_TRACO, PONTAS_DE_TRACO, LUZES_DE_TRACO, MAXIMO_DE_TRACOS } from './domain/acabamento/desenho.js';
import { montarDocumentoDeTela, acharAparelho, telasDoDocumento, validarTela, resumoDoEsquema, EFEITOS_DE_TELA, FUNDO_MESA } from './domain/telas/editar.js';
import { TELA_TIPOS, TELA_PELES, TELA_TEMAS } from './domain/telas/esquema.js';
import { textoDoCampo, telaComCampo, campoDeImagem, chaveDoCampo } from './domain/telas/campos.js';
import { erroLegivel } from './domain/telas/editar.js';
import { addLayer, BLEND_MODES, createHandout, fillFields, HANDOUT_LIMITS, inheritedTextStyle, insertionIndex, isPaperLayer, moveLayer, newLayerId, removeLayer, textLayer, updateLayer, validateHandout } from './domain/handouts.js';

export const MODOS_DE_BLEND = BLEND_MODES.map(([id]) => id);

export const MAXIMO_DE_MODELOS = 40;
export const NOME_DA_CAMADA_UV = 'Texto UV';
export const TIPOS_DE_IMAGEM = ['image/png', 'image/jpeg', 'image/webp'];
export const MAXIMO_DE_IMAGEM = 15 * 1024 * 1024;
export const TAMANHO_DA_VISTA = { minimo: 128, padrao: 1024, maximo: 1024 };
export const LUZES = ['normal', 'uv'];
export const LADOS = ['frente', 'verso'];
const CHAVE_CRIADOS = 'atelie:ponte-criados';
const MAXIMO_DE_CRIADOS = 500;

const ERAS = { medieval: 'Medieval', 1890: 'Anos 1890', 1920: 'Anos 1920', 1950: 'Anos 1950', 1980: 'Anos 1980', hoje: 'Hoje' };
const TONS = { 'investigação': 'Investigação', horror: 'Horror', fantasia: 'Fantasia', cotidiano: 'Cotidiano', 'sci-fi': 'Ficção científica' };

/** Minúsculas e sem acentos, para comparar. */
const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const mesmo = (a, b) => norm(a) === norm(b);
/** Aceita o id (`1890`) ou o rótulo (`Anos 1890`). */
const bate = (valor, rotulos, pedido) => mesmo(valor, pedido) || mesmo(rotulos[valor] ?? '', pedido);

const textoDe = h => (h.layers || []).filter(l => l.kind === 'text');
const camadaUV = h => (h.layers || []).find(l => l.kind === 'text' && l.light === 'uv' && l.name === NOME_DA_CAMADA_UV)
  ?? (h.layers || []).find(l => l.kind === 'text' && l.light === 'uv');

/** Os campos de texto do documento: `[{ rotulo, layerId, texto }]` (os de imagem ficam em `camposDeImagemDoDocumento`). */
export function camposDoDocumento(h) {
  const saida = [];
  for (const f of h.fields || []) {
    const camada = (h.layers || []).find(l => l.id === f.layerId);
    if (camada?.kind === 'text' && camada.text) saida.push({ rotulo: f.label, layerId: f.layerId, texto: camada.text.content ?? '' });
    else if (camada?.kind === 'tela' && f.caminho && !campoDeImagem(camada.tela, f.caminho)) saida.push({ rotulo: f.label, layerId: f.layerId, caminho: f.caminho, texto: textoDoCampo(camada.tela, f.caminho) });
  }
  return saida;
}

/** Os campos de imagem do documento: `[{ rotulo, layerId, temImagem }]`. */
export function camposDeImagemDoDocumento(h) {
  const saida = [];
  for (const f of h.fields || []) {
    const camada = (h.layers || []).find(l => l.id === f.layerId);
    if (camada?.kind === 'image') saida.push({ rotulo: f.label, layerId: f.layerId, temImagem: Boolean(camada.image?.src) });
    else if (camada?.kind === 'tela' && f.caminho && campoDeImagem(camada.tela, f.caminho)) saida.push({ rotulo: f.label, layerId: f.layerId, caminho: f.caminho, temImagem: Boolean(textoDoCampo(camada.tela, f.caminho)) });
  }
  return saida;
}

/** As marcas por trecho: `[{ camada, tipo, trecho }]`. */
export function marcasDoDocumento(h) {
  const nomes = Object.fromEntries(Object.entries(TIPOS_DE_MARCA).map(([pt, k]) => [k, pt]));
  return textoDe(h).flatMap(l => (l.text.marks || []).map(m => ({ camada: l.name, tipo: nomes[m.kind] ?? m.kind, trecho: l.text.content.slice(m.start, m.end) })));
}

/** Base64 → bytes (`atob` existe no navegador e no Node). Lança se não for base64 válido. */
function bytesDeBase64(texto) {
  const bin = atob(String(texto ?? '').replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/**
 * Aplica ao documento o que o assistente pediu (nome, categoria, tags, campos, texto UV), sem mutar o original.
 * Devolve `{ handout, ignorados, mudou }`: `ignorados` são os rótulos que o documento não tem.
 */
export function aplicarPedido(handout, { nome, categoria, tags, campos, textoUV, telas } = {}) {
  let h = structuredClone(handout);
  const ignorados = [];
  let mudou = false;
  if (typeof nome === 'string' && nome.trim() && nome.trim() !== h.name) { h.name = nome.trim(); mudou = true; }
  if (typeof categoria === 'string' && categoria !== h.category) { h.category = categoria; mudou = true; }
  if (Array.isArray(tags)) { h.tags = tags.map(String).map(t => t.trim()).filter(Boolean); mudou = true; }

  if (campos && typeof campos === 'object') {
    const existentes = camposDoDocumento(h);
    for (const [rotulo, valor] of Object.entries(campos)) {
      const alvo = existentes.find(c => c.rotulo === rotulo) ?? existentes.find(c => mesmo(c.rotulo, rotulo));
      if (!alvo) { ignorados.push(rotulo); continue; }
      if (alvo.caminho) {
        const camada = h.layers.find(l => l.id === alvo.layerId);
        let tela;
        try { tela = telaComCampo(camada.tela, alvo.caminho, String(valor ?? '')); } catch (e) { throw new Error(`Campo "${alvo.rotulo}": ${e.motivo ? erroLegivel(e.caminho, e.motivo) : e.message}`); }
        h = updateLayer(h, alvo.layerId, { tela });
        mudou = true;
        continue;
      }
      h = updateLayer(h, alvo.layerId, { text: { content: String(valor ?? '') } });
      mudou = true;
    }
  }

  if (telas && typeof telas === 'object') {
    const existentes = telasDoDocumento(h);
    for (const [rotulo, dados] of Object.entries(telas)) {
      const alvo = existentes.find(t => t.rotulo === rotulo) ?? existentes.find(t => mesmo(t.rotulo, rotulo)) ?? existentes.find(t => t.layerId === rotulo);
      if (!alvo) { ignorados.push(rotulo); continue; }
      if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) throw new Error(`Tela "${alvo.rotulo}": os dados devem ser um objeto.`);
      const camada = h.layers.find(l => l.id === alvo.layerId);
      let tela;
      try { tela = validarTela({ ...camada.tela, dados }); } catch (e) { throw new Error(`Tela "${alvo.rotulo}": ${e.message}`); }
      h = updateLayer(h, camada.id, { tela });
      mudou = true;
    }
  }

  if (typeof textoUV === 'string') {
    const atual = camadaUV(h);
    if (atual && textoUV === '') { h = removeLayer(h, atual.id); mudou = true; }
    else if (atual) { h = updateLayer(h, atual.id, { text: { ...atual.text, content: textoUV } }); mudou = true; }
    else if (textoUV !== '') {
      const { width, height } = h.page;
      const camada = textLayer({
        name: NOME_DA_CAMADA_UV, light: 'uv',
        x: Math.round(width * 0.08), y: Math.round(height * 0.78), width: Math.round(width * 0.84), height: Math.round(height * 0.14),
        text: { ...(inheritedTextStyle(h) ?? {}), content: textoUV },
      });
      h = addLayer(h, camada, insertionIndex(h, camada));
      mudou = true;
    }
  }
  return { handout: h, ignorados, mudou };
}

const origemDe = m => (typeof m.source === 'string' && m.source) || 'casa';
const rotulosDe = m => (Array.isArray(m.fields) ? m.fields : []);

export const resumoDoModelo = m => {
  const pendente = m.status === 'pending';
  const campos = !pendente && Array.isArray(m.fields) ? m.fields : null;
  return {
    id: m.id, nome: m.name, categoria: m.category ?? '', era: m.era ?? null, tom: m.tom ?? null,
    campos, ...(campos ? {} : { camposAoCriar: true }),
    origem: origemDe(m), pendente,
    descricao: m.description ?? (typeof m.texto === 'string' ? m.texto.slice(0, 160) : null),
    frenteVerso: Boolean(m.backTemplate),
  };
};

/** Intercala as listas (uma por origem): 1 de cada, depois mais 1 de cada, e assim por diante. */
function intercalar(lista) {
  const filas = new Map();
  for (const m of lista) { const o = origemDe(m); if (!filas.has(o)) filas.set(o, []); filas.get(o).push(m); }
  const saida = [];
  const listas = [...filas.values()];
  for (let i = 0; listas.some(l => i < l.length); i++) for (const l of listas) if (i < l.length) saida.push(l[i]);
  return saida;
}

/**
 * Filtra, ordena e pagina os modelos para o assistente. Era e tom ausentes não excluem: o modelo entra depois dos que batem.
 * Sem `origem`, casa e expansões se intercalam. Devolve `{ total, mostrados, pagina, paginas, porOrigem, modelos }`.
 */
export function listarModelos(todos, args = {}) {
  const busca = norm(args.busca);
  const origem = args.origem ? norm(args.origem) : null;
  const exatos = [];
  const incertos = [];
  for (const m of todos) {
    const o = origemDe(m);
    if (origem && (origem === 'expansao' ? o === 'casa' : norm(o) !== origem)) continue;
    if (args.semPendentes && m.status === 'pending') continue;
    if (args.categoria && !mesmo(m.category, args.categoria)) continue;
    let incerto = false;
    if (args.era) { if (!m.era) incerto = true; else if (!bate(m.era, ERAS, args.era)) continue; }
    if (args.tom) { if (!m.tom) incerto = true; else if (!bate(m.tom, TONS, args.tom)) continue; }
    if (busca) {
      const palheiro = norm([m.name, m.category, rotulosDe(m).join(' '), (m.tags || []).join(' '), ERAS[m.era] ?? m.era, TONS[m.tom] ?? m.tom, m.orgNome, m.org, m.description].filter(Boolean).join(' '));
      if (!busca.split(/\s+/).every(p => palheiro.includes(p))) continue;
    }
    (incerto ? incertos : exatos).push(m);
  }
  const ordem = lista => (origem ? lista : intercalar(lista));
  const achados = [...ordem(exatos), ...ordem(incertos)];
  const porOrigem = {};
  for (const m of achados) porOrigem[origemDe(m)] = (porOrigem[origemDe(m)] ?? 0) + 1;
  const paginas = Math.max(1, Math.ceil(achados.length / MAXIMO_DE_MODELOS));
  const pagina = Math.min(Math.max(1, Math.floor(Number(args.pagina)) || 1), paginas);
  const fatia = achados.slice((pagina - 1) * MAXIMO_DE_MODELOS, pagina * MAXIMO_DE_MODELOS);
  return {
    total: achados.length, mostrados: fatia.length, pagina, paginas, porOrigem,
    modelos: fatia.map(m => ({
      ...resumoDoModelo(m),
      ...(args.era && !m.era ? { eraDesconhecida: true } : {}),
      ...(args.tom && !m.tom ? { tomDesconhecido: true } : {}),
    })),
  };
}

const resumoDoDocumento = (h, ctx) => ({
  id: h.id, nome: h.name, categoria: h.category ?? '', tags: h.tags ?? [], temUV: (h.layers || []).some(l => l.visible !== false && l.light === 'uv'),
  revisao: h.revision, criadoPeloAssistente: ctx.criados.tem(h.id),
});

const esquemaAcabamento = {
  type: 'object', additionalProperties: false,
  description: 'Papel, idade, envelhecimento e silhueta; reaplicar troca o anterior.',
  properties: {
    papel: { type: 'string', description: 'Papel da casa: "oficio-creme", "kraft"… (só onde o modelo tem papel da casa).' },
    idade: { type: 'string', enum: IDADES },
    envelhecimento: { type: 'string', enum: [...ENVELHECIMENTOS, 'nenhum'], description: 'Receita de desgaste.' },
    intensidade: { type: 'number', minimum: 0, maximum: 1.5, description: 'Força do envelhecimento (padrão 1).' },
    silhueta: { type: 'string', enum: [...SILHUETAS, 'nenhuma'], description: 'Corte das bordas (rasgado, queimado, picote…).' },
    semente: { type: 'integer', description: 'Para repetir o mesmo resultado (padrão: sorteada).' },
  },
};

const esquemaPedidoDeCamada = {
  type: 'object', required: ['tipo'], additionalProperties: false,
  properties: {
    tipo: { type: 'string', enum: TIPOS_DE_PEDIDO, description: 'elemento (da biblioteca), carimbo (de texto), foto (presa), mancha.' },
    elemento: { type: 'string', description: 'tipo elemento: id de atelie_elementos_listar.' },
    texto: { type: 'string', description: 'tipo carimbo: o que vai escrito ("ARQUIVADO\\n12 MAR 1958").' },
    forma: { type: 'string', enum: FORMAS_DE_CARIMBO, description: 'tipo carimbo (padrão retangulo).' },
    imagem: { type: 'string', description: 'tipo foto: id de uma foto da biblioteca (categoria Fotografias).' },
    campo: { type: 'string', description: 'tipo foto: campo de imagem do documento a prender (a imagem é opcional).' },
    presa: { type: 'string', enum: FIXACOES, description: 'tipo foto: como fica presa.' },
    moldura: { type: 'string', enum: MOLDURAS, description: 'tipo foto: moldura em volta (padrão nenhuma).' },
    de: { type: 'string', enum: Object.keys(MANCHAS), description: 'tipo mancha.' },
    onde: { type: 'string', description: 'canto-sup-dir, topo, centro, rodape…, livre, perto:<trecho> ou sobre:<campo>.' },
    sobreTexto: { type: 'boolean', description: 'Pode cobrir o texto (padrão: desvia das linhas).' },
    tamanho: { anyOf: [{ type: 'string', enum: Object.keys(TAMANHOS) }, { type: 'number', minimum: 0.03, maximum: 1 }], description: 'Lado maior em fração da página (padrão medio).' },
    rotacao: { type: 'number', description: 'Graus (padrão: sorteada, conforme a peça).' },
    opacidade: { type: 'number', minimum: 0.05, maximum: 1 },
    cor: { type: 'string', description: `Tinta: ${Object.keys(CORES).join(', ')} ou #rrggbb.` },
  },
};

const esquemaAnotacoes = {
  type: 'array', maxItems: MAXIMO_DE_ANOTACOES,
  description: 'Anotações à mão de outra pessoa, com seta opcional até um trecho.',
  items: {
    type: 'object', required: ['texto'], additionalProperties: false,
    properties: {
      texto: { type: 'string', description: 'O que a pessoa escreveu ("ELE MENTE", "?!").' },
      onde: { type: 'string', description: 'margem-dir, margem-esq, topo, rodape, canto-*, perto:<trecho>, sobre:<campo>' },
      mao: { type: 'string', enum: Object.keys(MAOS), description: 'Instrumento e cor (padrão caneta-azul).' },
      pessoa: { type: 'string', description: 'Quem escreve: a mesma pessoa tem a mesma letra (padrão: a mão).' },
      seta: { anyOf: [{ type: 'string' }, { type: 'boolean' }], description: 'Trecho literal do texto até onde vai uma seta à mão (true = o trecho de perto:).' },
      inclinacao: { type: 'number', minimum: -45, maximum: 45, description: 'Graus (padrão: sorteada entre −8 e 8).' },
      tamanho: { type: 'string', enum: Object.keys(TAMANHOS_DE_LETRA) },
      cor: { type: 'string', description: '#rrggbb, troca a cor da mão.' },
    },
  },
};

const esquemaAcabamentoCurto = {
  type: 'object',
  description: 'Papel, idade, envelhecimento, intensidade, silhueta (como em acabar).',
};

const esquemaAnotacoesCurto = {
  type: 'array', maxItems: MAXIMO_DE_ANOTACOES, items: { type: 'object', properties: { mao: { type: 'string', enum: Object.keys(MAOS) } } },
  description: 'Anotações à mão [{ texto, onde?, mao?, pessoa?, seta? }] (guia).',
};

const esquemaBloco = {
  type: 'object', required: ['tipo'], additionalProperties: true,
  description: 'Bloco da folha; campos por tipo no guia ferramentas-atelie.',
  properties: {
    tipo: { type: 'string', enum: TIPOS_DE_BLOCO },
    texto: { type: 'string' },
    fonte: { type: 'string' },
    cor: { type: 'string' },
  },
};

const esquemaItemLivre = {
  type: 'object', required: ['tipo', 'x', 'y', 'largura'], additionalProperties: true,
  description: 'Item de colagem em fração 0..1 da página (guia ferramentas-atelie).',
  properties: {
    id: { type: 'string' },
    tipo: { type: 'string', enum: TIPOS_DE_ITEM },
    x: { type: 'number' },
    y: { type: 'number' },
    largura: { type: 'number' },
    altura: { type: 'number' },
    rotacao: { type: 'number' },
  },
};

const esquemaSetaLivre = {
  type: 'object', required: ['de', 'para'], additionalProperties: false,
  properties: {
    de: { anyOf: [{ type: 'integer' }, { type: 'string' }] },
    para: { anyOf: [{ type: 'integer' }, { type: 'string' }] },
    cor: { type: 'string' },
    mao: { type: 'string' },
  },
};

const esquemaVer = { type: 'boolean', description: 'Devolve também a imagem do documento pronto (para conferir e corrigir).' };

const esquemaCampos = { type: 'object', additionalProperties: { type: 'string' }, description: 'Texto por rótulo de campo.' };

export function ferramentasDoAtelie(ctx) {
  const exigir = (cond, msg) => { if (!cond) throw new Error(msg); };
  /** O documento na lixeira com esse id (`{ name, deletedAt }`), ou null; sem `ctx.naLixeira`, sempre null. */
  const naLixeira = async (id) => { try { return (await ctx.naLixeira?.(String(id ?? ''))) ?? null; } catch { return null; } };
  const achar = async (id) => {
    const h = await ctx.lerDocumento(String(id ?? ''));
    if (h) return h;
    const lixo = await naLixeira(id);
    if (lixo) throw new Error(`O documento "${lixo.name}" (${id}) foi removido e está na lixeira do Ateliê. Use atelie_documentos_listar para os documentos atuais.`);
    throw new Error(`Não há documento com id "${id}". Use atelie_documentos_listar.`);
  };
  const lerEArquivar = async (id, textoDeFalha) => {
    await ctx.arquivar();
    const salvo = await ctx.lerDocumento(id);
    if (!salvo || !(salvo.revision >= 1)) throw new Error(textoDeFalha);
    return salvo;
  };
  const pistaDe = async (salvo) => {
    try {
      const r = await ctx.registrarPista(salvo);
      return r.registrada ? 'registrada como pista na campanha ativa' : (r.motivo || 'sem campanha ativa na Mesa');
    } catch (erro) {
      return `não registrada (${erro?.message ?? erro})`;
    }
  };
  const removerPistaDe = async (id) => {
    if (typeof ctx.removerPista !== 'function') return 'sem sincronização com a Mesa';
    try {
      const r = await ctx.removerPista(id);
      if (r?.removida) return 'removida da campanha ativa';
      if (r?.refDesvinculada) return `ref desvinculada (${r.motivo || 'entidade de outro app'})`;
      return r?.motivo || 'sem pista na campanha ativa';
    } catch (erro) {
      return `não removida (${erro?.message ?? erro})`;
    }
  };
  const acabarDocumento = async (h, pedido) => {
    if (typeof pedido !== 'object' || pedido === null || Array.isArray(pedido)) throw new Error('"acabamento" deve ser um objeto.');
    const catalogo = pedido.papel !== undefined || pedido.idade !== undefined ? (await ctx.catalogo?.()) ?? null : null;
    return acabar(h, { ...pedido, semente: pedido.semente ?? 1 + Math.floor(Math.random() * 1e6), catalogo });
  };
  const anotarDocumento = (h, anotacoes, limpar = false) => {
    if (!Array.isArray(anotacoes)) throw new Error('"anotacoes" deve ser uma lista.');
    return anotar(h, anotacoes, { semente: 1 + Math.floor(Math.random() * 1e6), limpar, ...(ctx.medir ? { medir: ctx.medir } : {}) });
  };
  const catalogo = async () => {
    exigir(typeof ctx.catalogo === 'function', 'A biblioteca não está disponível nesta ponte.');
    return (await ctx.catalogo()) ?? [];
  };
  const validarPedido = args => {
    if (args.campos !== undefined && (typeof args.campos !== 'object' || args.campos === null || Array.isArray(args.campos))) throw new Error('"campos" deve ser um objeto { rótulo: texto }.');
    if (args.textoUV !== undefined && typeof args.textoUV !== 'string') throw new Error('"textoUV" deve ser texto.');
    if (args.tags !== undefined && !Array.isArray(args.tags)) throw new Error('"tags" deve ser uma lista de textos.');
    if (args.telas !== undefined && (typeof args.telas !== 'object' || args.telas === null || Array.isArray(args.telas))) throw new Error('"telas" deve ser um objeto { rótulo: dados }.');
  };

  /** A imagem do documento, assada em `tamanho` px no lado maior (até 1024), pela luz e o lado pedidos. */
  const vista = async (h, { luz = 'normal', lado = 'frente', tamanho = TAMANHO_DA_VISTA.padrao } = {}) => {
    exigir(typeof ctx.assar === 'function', 'O Ateliê não consegue desenhar o documento nesta ponte.');
    exigir(LUZES.includes(luz), `"luz" deve ser ${LUZES.join(' ou ')}.`);
    exigir(LADOS.includes(lado), `"lado" deve ser ${LADOS.join(' ou ')}.`);
    exigir(tamanho === undefined || (typeof tamanho === 'number' && Number.isFinite(tamanho)), '"tamanho" deve ser um número (pixels do lado maior).');
    let alvo = h;
    if (lado === 'verso') {
      exigir(h.back?.handoutId, `O documento "${h.name}" não tem verso.`);
      alvo = await ctx.lerDocumento(h.back.handoutId);
      exigir(alvo, `Não achei o verso de "${h.name}" (${h.back.handoutId}).`);
    }
    if (luz === 'uv') exigir((alvo.layers || []).some(l => l.light === 'uv'), `O documento "${alvo.name}" não tem texto nem camadas de luz UV.`);
    const lado_maior = Math.min(TAMANHO_DA_VISTA.maximo, Math.max(TAMANHO_DA_VISTA.minimo, Math.round(tamanho ?? TAMANHO_DA_VISTA.padrao)));
    return imagem(await ctx.assar(alvo, { luz, tamanho: lado_maior }));
  };
  /** Com `ver: true`, junta a imagem ao resultado da ferramenta. */
  const comVista = async (resultado, ver, h) => (ver === true ? [resultado, await vista(h)] : [resultado]);

  return [
    {
      nome: 'atelie_modelos_listar',
      descricao: `Lista modelos de documento (id, nome, categoria, época, tom, origem, descrição e os CAMPOS), ${MAXIMO_DE_MODELOS} por página; casa e expansões vêm intercaladas. Filtra por busca, categoria, era, tom, origem. Detalhes: plataforma_guia ferramentas-atelie.`,
      anotacoes: { leitura: true },
      esquema: {
        type: 'object', additionalProperties: false,
        properties: {
          busca: { type: 'string', description: 'Texto livre.' },
          categoria: { type: 'string', description: 'Ex.: "Cartas e bilhetes".' },
          era: { type: 'string', description: 'Época (valores no guia). Modelo sem época vem depois, marcado.' },
          tom: { type: 'string', description: 'Tom (valores no guia). Modelo sem tom vem depois, marcado.' },
          origem: { type: 'string', description: '"casa", "expansao" (todas as expansões) ou o id de uma expansão.' },
          semPendentes: { type: 'boolean', description: 'Omite modelos ainda não convertidos (padrão: falso).' },
          pagina: { type: 'integer', minimum: 1, description: 'Página (padrão 1).' },
        },
      },
      async executar(args) {
        return [json(listarModelos(await ctx.modelos(), args))];
      },
    },
    {
      nome: 'atelie_documento_criar',
      descricao: 'Cria um documento (pista) de um modelo: preenche campos, texto UV opcional, arquiva e registra na campanha. Modelo e rótulos vêm de atelie_modelos_listar. Detalhes: plataforma_guia ferramentas-atelie.',
      esquema: {
        type: 'object', required: ['modelo', 'nome'], additionalProperties: false,
        properties: {
          modelo: { type: 'string', description: 'De atelie_modelos_listar.' },
          nome: { type: 'string', description: 'Nome do documento.' },
          campos: esquemaCampos,
          textoUV: { type: 'string', description: 'Visível só sob a luz UV.' },
          categoria: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          variar: { type: 'boolean', description: 'Sorteia manchas, carimbos e ângulos; texto fica (padrão: verdadeiro).' },
          acabamento: esquemaAcabamento,
          anotacoes: esquemaAnotacoes,
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(typeof args.modelo === 'string' && args.modelo.trim(), '"modelo" é obrigatório. Use atelie_modelos_listar.');
        exigir(typeof args.nome === 'string' && args.nome.trim(), '"nome" é obrigatório.');
        validarPedido(args);
        const modelos = await ctx.modelos();
        const modelo = modelos.find(m => m.id === args.modelo) ?? modelos.find(m => mesmo(m.name, args.modelo));
        if (!modelo) throw new Error(`Não há modelo "${args.modelo}". Use atelie_modelos_listar para ver os ids.`);

        const doc = await ctx.instanciar(modelo.id, { variar: args.variar !== false });
        ctx.criados.marcar(doc.id);
        let { handout, ignorados } = aplicarPedido(doc, args);
        let acabamento;
        if (args.acabamento !== undefined) {
          const r = await acabarDocumento(handout, args.acabamento);
          handout = r.handout;
          acabamento = { mudancas: r.mudancas, ignorados: r.ignorados };
        }
        let anotadas;
        if (args.anotacoes !== undefined) ({ handout, anotadas } = anotarDocumento(handout, args.anotacoes));
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`O documento ficou inválido (${invalido.message}). Revise os textos e tente de novo.`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(doc.id, 'Não consegui arquivar o documento (veja o aviso no Ateliê). Ele ficou aberto numa aba, sem arquivar.');
        const pista = await pistaDe(salvo);
        return comVista(json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, ignorados, ...(acabamento ? { acabamento } : {}), ...(anotadas ? { anotadas } : {}), pista }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_documento_compor',
      descricao: 'Monta documento do zero com blocos, página dupla (esquerda/direita) ou colagem livre (itens + setas). Suporta moldura, marca-d\'água, texto rico inline, acabamento, anotações e texto UV. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: false },
      esquema: {
        type: 'object', required: ['nome'], additionalProperties: false,
        properties: {
          nome: { type: 'string', description: 'Nome do documento.' },
          formato: { type: 'string', enum: Object.keys(FORMATOS), description: 'Tamanho da folha (padrão A4 ou pagina-dupla).' },
          papel: { type: 'string', description: 'Papel da casa: "oficio-creme", "kraft", "caderno"…' },
          idade: { type: 'string', enum: IDADES, description: 'Idade do papel (padrão usado).' },
          fonte: { type: 'string', enum: Object.keys(FONTES), description: 'Letra padrão dos blocos (padrão maquina).' },
          tinta: { type: 'string', description: 'Cor do texto, #rrggbb (padrão quase preto).' },
          moldura: { type: 'string', description: 'Moldura de página (vitoriana, medieval, diploma, art-deco, fio-duplo…).' },
          marcaDagua: { anyOf: [{ type: 'string' }, { type: 'object' }], description: 'Texto, id de elemento ou { texto?, elemento?, opacidade?, rotacao? }.' },
          blocos: { type: 'array', minItems: 1, maxItems: MAXIMO_DE_BLOCOS, items: esquemaBloco },
          esquerda: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: { type: 'object' }, description: 'pagina-dupla: blocos da página esquerda.' },
          direita: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: { type: 'object' }, description: 'pagina-dupla: blocos da página direita.' },
          capa: { type: 'boolean', description: 'pagina-dupla: borda fina de capa externa.' },
          itens: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: esquemaItemLivre, description: 'Modo livre/colagem: itens em coordenadas 0..1.' },
          setas: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: esquemaSetaLivre, description: 'Setas à mão ligando itens do modo livre.' },
          categoria: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          textoUV: { type: 'string', description: 'Visível só sob a luz UV.' },
          acabamento: esquemaAcabamentoCurto,
          anotacoes: esquemaAnotacoesCurto,
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(typeof ctx.novoDocumento === 'function', 'O Ateliê não consegue abrir documentos novos nesta ponte.');
        validarPedido(args);
        const { handout: composto, resumo } = compor(args, { catalogo: (await ctx.catalogo?.()) ?? null, ...(ctx.medir ? { medir: ctx.medir } : {}) });
        const doc = await ctx.novoDocumento(composto);
        ctx.criados.marcar(doc.id);
        let { handout, ignorados } = aplicarPedido(doc, { textoUV: args.textoUV });
        let acabamento;
        if (args.acabamento !== undefined) {
          const r = await acabarDocumento(handout, args.acabamento);
          handout = r.handout;
          acabamento = { mudancas: r.mudancas, ignorados: r.ignorados };
        }
        let anotadas;
        if (args.anotacoes !== undefined) ({ handout, anotadas } = anotarDocumento(handout, args.anotacoes));
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`O documento ficou inválido (${invalido.message}). Revise os blocos e tente de novo.`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(doc.id, 'Não consegui arquivar o documento (veja o aviso no Ateliê). Ele ficou aberto numa aba, sem arquivar.');
        const pista = await pistaDe(salvo);
        return comVista(json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, ...resumo, ignorados, ...(acabamento ? { acabamento } : {}), ...(anotadas ? { anotadas } : {}), pista }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_documento_verso',
      descricao: 'Cria ou substitui o verso de um documento existente e vincula frente e verso. Aceita modelo (com campos), blocos/itens (via compor) ou verso no papel da frente só com acabamento, anotações e texto UV. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: false },
      esquema: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'Id do documento da frente (de atelie_documentos_listar).' },
          nome: { type: 'string', description: 'Nome do verso (padrão: "<nome> (verso)").' },
          modelo: { type: 'string', description: 'Id/nome de modelo para o verso (de atelie_modelos_listar).' },
          campos: esquemaCampos,
          variar: { type: 'boolean', description: 'Com modelo: varia manchas e ângulos (padrão verdadeiro).' },
          formato: { type: 'string', enum: Object.keys(FORMATOS), description: 'Com compor: tamanho da folha.' },
          papel: { type: 'string', description: 'Papel da casa para o verso.' },
          idade: { type: 'string', enum: IDADES },
          fonte: { type: 'string', enum: Object.keys(FONTES) },
          tinta: { type: 'string', description: '#rrggbb.' },
          moldura: { type: 'string', description: 'Moldura de página (vitoriana, medieval, diploma…).' },
          marcaDagua: { anyOf: [{ type: 'string' }, { type: 'object' }], description: 'Marca-d\'água no verso.' },
          blocos: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: { type: 'object' }, description: 'Blocos do verso (mesmo formato de atelie_documento_compor).' },
          esquerda: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: { type: 'object' }, description: 'pagina-dupla: blocos da página esquerda.' },
          direita: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: { type: 'object' }, description: 'pagina-dupla: blocos da página direita.' },
          capa: { type: 'boolean' },
          itens: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: esquemaItemLivre, description: 'Itens livres em coordenadas 0..1.' },
          setas: { type: 'array', maxItems: MAXIMO_DE_BLOCOS, items: esquemaSetaLivre, description: 'Setas ligando itens livres.' },
          textoUV: { type: 'string', description: 'Visível só sob a luz UV no verso.' },
          acabamento: esquemaAcabamentoCurto,
          anotacoes: esquemaAnotacoesCurto,
          ver: esquemaVer,
        },
      },
      async executar(args) {
        validarPedido(args);
        const frente = await achar(args.id);
        const versoAnteriorId = frente.back?.handoutId ?? null;
        const temModelo = typeof args.modelo === 'string' && args.modelo.trim().length > 0;
        const temComposicao = (Array.isArray(args.blocos) && args.blocos.length > 0)
          || (Array.isArray(args.esquerda) && args.esquerda.length > 0)
          || (Array.isArray(args.direita) && args.direita.length > 0)
          || (Array.isArray(args.itens) && args.itens.length > 0);
        exigir(!(temModelo && temComposicao), 'Passe "modelo" OU "blocos"/"esquerda"/"direita"/"itens" para o verso, não ambos.');

        const nomeVerso = (typeof args.nome === 'string' && args.nome.trim() ? args.nome.trim() : `${frente.name} (verso)`).slice(0, HANDOUT_LIMITS.name);
        let handout;
        let ignorados = [];
        let resumoCompor = null;
        let abriuViaInstanciar = false;

        if (temModelo) {
          const modelos = await ctx.modelos();
          const modelo = modelos.find(m => m.id === args.modelo) ?? modelos.find(m => mesmo(m.name, args.modelo));
          if (!modelo) throw new Error(`Não há modelo "${args.modelo}". Use atelie_modelos_listar para ver os ids.`);
          const doc = await ctx.instanciar(modelo.id, { variar: args.variar !== false, abrir: false });
          abriuViaInstanciar = true;
          ({ handout, ignorados } = aplicarPedido(doc, { nome: nomeVerso, campos: args.campos, textoUV: args.textoUV }));
        } else if (temComposicao) {
          const r = compor(
            {
              nome: nomeVerso, formato: args.formato, papel: args.papel, idade: args.idade,
              fonte: args.fonte, tinta: args.tinta, moldura: args.moldura, marcaDagua: args.marcaDagua,
              blocos: args.blocos, esquerda: args.esquerda, direita: args.direita, capa: args.capa,
              itens: args.itens, setas: args.setas,
            },
            { catalogo: (await ctx.catalogo?.()) ?? null, ...(ctx.medir ? { medir: ctx.medir } : {}) },
          );
          resumoCompor = r.resumo;
          ({ handout, ignorados } = aplicarPedido(r.handout, { textoUV: args.textoUV }));
        } else {
          // Verso em branco com o papel e tamanho da frente (ideal para verso só com anotações, UV ou acabamento).
          const base = createHandout({ name: nomeVerso });
          base.page = structuredClone(frente.page);
          const papeisFrente = (frente.layers || []).filter(isPaperLayer).map(l => ({ ...structuredClone(l), id: newLayerId() }));
          base.layers = papeisFrente.length
            ? papeisFrente
            : base.layers.map(l => ({ ...l, width: base.page.width, height: base.page.height }));
          ({ handout, ignorados } = aplicarPedido(base, { textoUV: args.textoUV }));
        }

        let acabamento;
        if (args.acabamento !== undefined) {
          const r = await acabarDocumento(handout, args.acabamento);
          handout = r.handout;
          acabamento = { mudancas: r.mudancas, ignorados: r.ignorados };
        }
        let anotadas;
        if (args.anotacoes !== undefined) ({ handout, anotadas } = anotarDocumento(handout, args.anotacoes));

        handout.back = { handoutId: frente.id };
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`O verso ficou inválido (${invalido.message}). Revise os parâmetros e tente de novo.`);

        let frenteSalva;
        let versoSalvo;
        if (typeof ctx.definirVerso === 'function') {
          ({ frente: frenteSalva, verso: versoSalvo } = await ctx.definirVerso(frente.id, handout));
        } else {
          exigir(typeof ctx.novoDocumento === 'function', 'O Ateliê não consegue criar o verso nesta ponte.');
          if (!abriuViaInstanciar) await ctx.novoDocumento(handout);
          ctx.aplicar(handout);
          versoSalvo = await lerEArquivar(handout.id, 'Não consegui arquivar o verso.');
          if (versoAnteriorId && versoAnteriorId !== versoSalvo.id) {
            const antigo = await ctx.lerDocumento(versoAnteriorId);
            if (antigo && antigo.back?.handoutId === frente.id) {
              await ctx.abrir(antigo.id);
              const abertoAntigo = ctx.documentoAberto();
              if (abertoAntigo?.id === antigo.id) {
                ctx.aplicar({ ...abertoAntigo, back: null });
                await ctx.arquivar();
              }
            }
          }
          await ctx.abrir(frente.id);
          const frenteAberta = ctx.documentoAberto();
          if (!frenteAberta || frenteAberta.id !== frente.id) throw new Error('Não consegui abrir a frente para vincular o verso.');
          ctx.aplicar({ ...frenteAberta, back: { handoutId: versoSalvo.id } });
          frenteSalva = await lerEArquivar(frente.id, 'Não consegui arquivar o vínculo do verso na frente.');
        }

        ctx.criados.marcar(versoSalvo.id);
        return comVista(json({
          id: frenteSalva.id,
          versoId: versoSalvo.id,
          nome: versoSalvo.name,
          revisao: versoSalvo.revision,
          revisaoFrente: frenteSalva.revision,
          substituido: Boolean(versoAnteriorId),
          ...(resumoCompor ? { formato: resumoCompor.formato, pagina: resumoCompor.pagina, campos: resumoCompor.campos } : {}),
          ...(ignorados.length ? { ignorados } : {}),
          ...(acabamento ? { acabamento } : {}),
          ...(anotadas ? { anotadas } : {}),
        }), args.ver, versoSalvo);
      },
    },
    {
      nome: 'atelie_tela_criar',
      descricao: `Cria uma tela digital como pista: conversa de mensageiro, e-mail, post, bloqueio do celular, chamadas, comprovante, fórum, terminal, câmera… Só o print ou dentro de um aparelho (celular, notebook, monitor antigo…) sobre a mesa, com tela rachada e/ou foto da tela. Arquiva e registra na campanha. Os campos de cada tipo vêm no erro se faltar algo. Detalhes: plataforma_guia ferramentas-atelie.`,
      esquema: {
        type: 'object', required: ['nome', 'tipo', 'dados'], additionalProperties: false,
        properties: {
          nome: { type: 'string', description: 'Nome do documento.' },
          tipo: { type: 'string', enum: TELA_TIPOS },
          pele: { type: 'string', enum: Object.keys(TELA_PELES), description: 'Aparência (padrão: a do tipo).' },
          tema: { type: 'string', enum: TELA_TEMAS, description: 'Padrão claro.' },
          dados: { type: 'object', description: 'Conteúdo da tela, pelo tipo. Campos no guia; um erro também os lista.' },
          aparelho: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'celular, celular-coral-capinha, notebook, monitor-crt-bege, pager… (guia).' },
          fundo: { type: 'string', description: 'Com aparelho: mesa (padrão), nenhum ou #rrggbb.' },
          efeitos: { type: 'array', items: { type: 'string', enum: EFEITOS_DE_TELA }, description: 'Vidro estilhaçado e/ou foto tirada da tela (moiré, reflexo).' },
          textoUV: { type: 'string', description: 'Visível só sob a luz UV.' },
          categoria: { type: 'string', description: 'Padrão "Telas".' },
          tags: { type: 'array', items: { type: 'string' } },
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(typeof ctx.novoDocumento === 'function', 'O Ateliê não consegue abrir documentos novos nesta ponte.');
        exigir(typeof args.nome === 'string' && args.nome.trim(), '"nome" é obrigatório.');
        exigir(TELA_TIPOS.includes(args.tipo), `"tipo" deve ser um de: ${TELA_TIPOS.join(', ')}.`);
        exigir(typeof args.dados === 'object' && args.dados !== null && !Array.isArray(args.dados), `"dados" deve ser um objeto. Campos de ${args.tipo}: ${resumoDoEsquema(args.tipo)}.`);
        exigir(args.efeitos === undefined || Array.isArray(args.efeitos), '"efeitos" deve ser uma lista.');
        validarPedido(args);
        const aparelho = args.aparelho ? acharAparelho(await catalogo(), args.aparelho) : null;
        let montado;
        try {
          montado = montarDocumentoDeTela({
            nome: args.nome.trim(), tipo: args.tipo, pele: args.pele, tema: args.tema, dados: args.dados,
            aparelho, efeitos: args.efeitos ?? [], fundo: args.fundo, semente: 1 + Math.floor(Math.random() * 1e6),
            mesa: !aparelho || (await catalogo()).some(i => i.id === FUNDO_MESA),
          });
        } catch (e) {
          throw new Error(e.caminho !== undefined ? `${e.message} Campos de ${args.tipo}: ${resumoDoEsquema(args.tipo)}.` : e.message);
        }
        montado.category = typeof args.categoria === 'string' ? args.categoria : 'Telas';
        if (Array.isArray(args.tags)) montado.tags = args.tags.map(String).map(t => t.trim()).filter(Boolean);
        const doc = await ctx.novoDocumento(montado);
        ctx.criados.marcar(doc.id);
        const { handout } = aplicarPedido(doc, { textoUV: args.textoUV });
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`A tela ficou inválida (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(doc.id, 'Não consegui arquivar a tela (veja o aviso no Ateliê). Ela ficou aberta numa aba, sem arquivar.');
        const pista = await pistaDe(salvo);
        const tela = telasDoDocumento(salvo)[0];
        return comVista(json({
          id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision,
          tela: { rotulo: tela?.rotulo, tipo: tela?.tipo, pele: tela?.pele, tema: tela?.tema },
          pagina: { largura: salvo.page.width, altura: salvo.page.height },
          ...(aparelho ? { aparelho: aparelho.id } : {}),
          efeitos: args.efeitos ?? [], pista,
        }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_documento_editar',
      descricao: 'Edita um documento: nome, campos, dados das telas, texto UV e/ou anotações à mão; arquiva de novo. Detalhes: plataforma_guia ferramentas-atelie.',
      esquema: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          nome: { type: 'string' },
          campos: esquemaCampos,
          textoUV: { type: 'string', description: '"" remove.' },
          telas: { type: 'object', additionalProperties: { type: 'object' }, description: '{ "<rótulo da tela>": dados }: troca os dados inteiros da tela.' },
          anotacoes: esquemaAnotacoes,
          limparAnotacoes: { type: 'boolean', description: 'Tira as anotações à mão anteriores (antes das novas).' },
        },
      },
      async executar(args) {
        validarPedido(args);
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        let { handout, ignorados, mudou } = aplicarPedido(aberto, { nome: args.nome, campos: args.campos, textoUV: args.textoUV, telas: args.telas });
        let anotadas;
        if (args.anotacoes !== undefined || args.limparAnotacoes === true) {
          const r = anotarDocumento(handout, args.anotacoes ?? [], args.limparAnotacoes === true);
          handout = r.handout;
          anotadas = r.anotadas;
          if (r.anotadas.length || r.removidas) mudou = true;
        }
        if (!mudou) throw new Error(ignorados.length ? `Nenhum campo bateu: ${ignorados.join(', ')}. Veja os rótulos com atelie_documento_ler.` : 'Nada a alterar: passe nome, campos, telas, textoUV ou anotacoes.');
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`A edição deixou o documento inválido (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar a edição (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return [json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, ignorados, ...(anotadas ? { anotadas } : {}), ...(pista ? { pista } : {}) })];
      },
    },
    {
      nome: 'atelie_documento_acabar',
      descricao: 'Dá acabamento a um documento: papel, idade, envelhecimento (queimado, molhado…), silhueta (rasgado…) e anotações à mão. Use depois de criar. Reaplicar troca o acabamento anterior. Detalhes: plataforma_guia ferramentas-atelie.',
      esquema: { ...esquemaAcabamento, required: ['id'], properties: { id: { type: 'string', description: 'De atelie_documentos_listar.' }, ...esquemaAcabamento.properties, anotacoes: esquemaAnotacoes, ver: esquemaVer }, description: undefined },
      async executar(args) {
        const { id, anotacoes, ver, ...pedido } = args;
        const comAcabamento = Object.keys(pedido).some(k => k !== 'semente' && pedido[k] !== undefined);
        exigir(comAcabamento || anotacoes !== undefined, 'Passe ao menos um de: papel, idade, envelhecimento, intensidade, silhueta, anotacoes.');
        const atual = await achar(id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        let { handout, mudancas, ignorados } = comAcabamento ? await acabarDocumento(aberto, pedido) : { handout: aberto, mudancas: [], ignorados: [] };
        let anotadas;
        if (anotacoes !== undefined) {
          ({ handout, anotadas } = anotarDocumento(handout, anotacoes));
          mudancas = [...mudancas, ...anotadas.map(a => `anotação ${a}`)];
        }
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`O acabamento deixou o documento inválido (${invalido.message}).`);
        if (!mudancas.length) throw new Error(ignorados.length ? ignorados.join(' ') : 'Nada mudou.');
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar o acabamento (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return comVista(json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, mudancas, ignorados, ...(pista ? { pista } : {}) }), ver, salvo);
      },
    },
    {
      nome: 'atelie_elementos_listar',
      descricao: `Lista elementos da biblioteca (carimbos, fitas, clipes, lacres, etiquetas, post-its, fotos, manchas, molduras…) da casa e das expansões, ${MAXIMO_DE_ELEMENTOS} por página, com as categorias achadas. Use os ids em atelie_camadas_acrescentar.`,
      anotacoes: { leitura: true },
      esquema: {
        type: 'object', additionalProperties: false,
        properties: {
          busca: { type: 'string', description: 'Texto livre (nome, categoria, tags).' },
          categoria: { type: 'string', description: 'Ex.: "Carimbos", "Fitas", "Fotografias".' },
          origem: { type: 'string', description: '"casa", "expansao" ou o id de uma expansão.' },
          pagina: { type: 'integer', minimum: 1 },
        },
      },
      async executar(args) {
        return [json(listarElementos(await catalogo(), args))];
      },
    },
    {
      nome: 'atelie_camadas_acrescentar',
      descricao: 'Acrescenta peças a um documento sem coordenadas: elementos da biblioteca, carimbo de texto, foto presa (fita, clipe, cantoneiras, alfinete; moldura polaroide) e manchas. Carimbos e fitas ficam sobre o texto; manchas, por baixo. Detalhes: plataforma_guia ferramentas-atelie.',
      esquema: {
        type: 'object', required: ['id', 'camadas'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          camadas: { type: 'array', minItems: 1, maxItems: 20, items: esquemaPedidoDeCamada },
          semente: { type: 'integer', description: 'Para repetir o mesmo resultado (padrão: sorteada).' },
        },
      },
      async executar(args) {
        exigir(Array.isArray(args.camadas) && args.camadas.length, '"camadas" deve ser uma lista com ao menos um pedido.');
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        const { handout, acrescentadas } = acrescentarCamadas(aberto, args.camadas, { catalogo: await catalogo(), semente: args.semente ?? 1 + Math.floor(Math.random() * 1e6), ...(ctx.medir ? { medir: ctx.medir } : {}) });
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`As peças deixaram o documento inválido (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar as peças (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return [json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, acrescentadas, ...(pista ? { pista } : {}) })];
      },
    },
    {
      nome: 'atelie_camadas_listar',
      descricao: 'Lista as camadas do documento (de baixo para cima) com id, tipo, caixa, rotação, opacidade, blend, visibilidade e origem. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { leitura: true },
      esquema: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'Id do documento (de atelie_documentos_listar).' },
        },
      },
      async executar(args) {
        const h = await achar(args.id);
        const camposIds = new Set((h.fields || []).map(f => f.layerId));
        const origemCamada = l => {
          if (camposIds.has(l.id)) return 'campo';
          if (l.meta?.anotacao) return 'anotacao';
          if (l.meta?.acabamento) return 'acabamento';
          if (isPaperLayer(l)) return 'papel';
          return 'camada';
        };
        const camadas = (h.layers || []).map((l, indice) => ({
          layerId: l.id,
          indice,
          nome: l.name ?? '',
          tipo: l.kind,
          x: l.x,
          y: l.y,
          largura: l.width,
          altura: l.height,
          rotacao: l.rotation ?? 0,
          opacidade: l.opacity ?? 1,
          blend: l.blend ?? 'normal',
          visivel: l.visible !== false,
          luz: l.light ?? 'both',
          origem: origemCamada(l),
        }));
        return [json({
          id: h.id,
          nome: h.name,
          pagina: { largura: h.page.width, altura: h.page.height },
          total: camadas.length,
          camadas,
        })];
      },
    },
    {
      nome: 'atelie_camadas_editar',
      descricao: 'Ajusta camadas existentes (posição, tamanho, rotação, opacidade, blend, visibilidade, nome ou ordem). Aceita px ou *Rel (0..1). Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: true },
      esquema: {
        type: 'object', required: ['id', 'alteracoes'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          alteracoes: {
            type: 'array', minItems: 1, maxItems: 40,
            description: 'Lista de ajustes por layerId (de atelie_camadas_listar).',
            items: {
              type: 'object', required: ['layerId'], additionalProperties: false,
              properties: {
                layerId: { type: 'string', description: 'Id da camada (de atelie_camadas_listar).' },
                nome: { type: 'string', description: 'Novo nome da camada.' },
                x: { type: 'number', description: 'Posição X em px.' },
                y: { type: 'number', description: 'Posição Y em px.' },
                largura: { type: 'number', minimum: 1, description: 'Largura em px.' },
                altura: { type: 'number', minimum: 1, description: 'Altura em px.' },
                xRel: { type: 'number', description: 'Posição X em fração 0..1 da página.' },
                yRel: { type: 'number', description: 'Posição Y em fração 0..1 da página.' },
                larguraRel: { type: 'number', exclusiveMinimum: 0, description: 'Largura em fração 0..1 da página.' },
                alturaRel: { type: 'number', exclusiveMinimum: 0, description: 'Altura em fração 0..1 da página.' },
                rotacao: { type: 'number', minimum: -360, maximum: 360, description: 'Rotação em graus (-360 a 360).' },
                opacidade: { type: 'number', minimum: 0, maximum: 1, description: 'Opacidade (0 a 1).' },
                blend: { type: 'string', enum: MODOS_DE_BLEND, description: 'Modo de mesclagem (normal, multiply…).' },
                visivel: { type: 'boolean', description: 'Se a camada aparece.' },
                indice: { type: 'integer', minimum: 0, description: 'Nova posição na pilha (0 = fundo).' },
              },
            },
          },
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(Array.isArray(args.alteracoes) && args.alteracoes.length > 0, '"alteracoes" deve ser uma lista com ao menos um ajuste.');
        exigir(args.alteracoes.length <= 40, 'No máximo 40 alterações por chamada.');
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        let handout = structuredClone(aberto);
        const { width: pw, height: ph } = handout.page;
        const alteradas = [];
        const num = (v, campo, i) => {
          if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Alteração ${i + 1}: "${campo}" deve ser um número.`);
          return v;
        };
        args.alteracoes.forEach((alt, i) => {
          if (!alt || typeof alt !== 'object' || Array.isArray(alt)) throw new Error(`Alteração ${i + 1}: deve ser um objeto.`);
          if (typeof alt.layerId !== 'string' || !alt.layerId.trim()) throw new Error(`Alteração ${i + 1}: "layerId" é obrigatório.`);
          const camada = handout.layers.find(l => l.id === alt.layerId);
          if (!camada) throw new Error(`Alteração ${i + 1}: camada "${alt.layerId}" não existe. Use atelie_camadas_listar.`);
          if (alt.x !== undefined && alt.xRel !== undefined) throw new Error(`Alteração ${i + 1}: passe x ou xRel, não ambos.`);
          if (alt.y !== undefined && alt.yRel !== undefined) throw new Error(`Alteração ${i + 1}: passe y ou yRel, não ambos.`);
          if (alt.largura !== undefined && alt.larguraRel !== undefined) throw new Error(`Alteração ${i + 1}: passe largura ou larguraRel, não ambos.`);
          if (alt.altura !== undefined && alt.alturaRel !== undefined) throw new Error(`Alteração ${i + 1}: passe altura ou alturaRel, não ambos.`);
          const patch = {};
          if (alt.nome !== undefined) {
            if (typeof alt.nome !== 'string' || !alt.nome.trim()) throw new Error(`Alteração ${i + 1}: "nome" deve ser texto não vazio.`);
            patch.name = alt.nome.trim();
          }
          if (alt.x !== undefined) patch.x = num(alt.x, 'x', i);
          if (alt.xRel !== undefined) patch.x = Math.round(num(alt.xRel, 'xRel', i) * pw);
          if (alt.y !== undefined) patch.y = num(alt.y, 'y', i);
          if (alt.yRel !== undefined) patch.y = Math.round(num(alt.yRel, 'yRel', i) * ph);
          if (alt.largura !== undefined) patch.width = num(alt.largura, 'largura', i);
          if (alt.larguraRel !== undefined) {
            const rel = num(alt.larguraRel, 'larguraRel', i);
            if (rel <= 0) throw new Error(`Alteração ${i + 1}: "larguraRel" deve ser maior que 0.`);
            patch.width = Math.max(1, Math.round(rel * pw));
          }
          if (alt.altura !== undefined) patch.height = num(alt.altura, 'altura', i);
          if (alt.alturaRel !== undefined) {
            const rel = num(alt.alturaRel, 'alturaRel', i);
            if (rel <= 0) throw new Error(`Alteração ${i + 1}: "alturaRel" deve ser maior que 0.`);
            patch.height = Math.max(1, Math.round(rel * ph));
          }
          if (alt.rotacao !== undefined) patch.rotation = num(alt.rotacao, 'rotacao', i);
          if (alt.opacidade !== undefined) patch.opacity = num(alt.opacidade, 'opacidade', i);
          if (alt.blend !== undefined) {
            if (!MODOS_DE_BLEND.includes(alt.blend)) throw new Error(`Alteração ${i + 1}: blend "${alt.blend}" inválido. Use: ${MODOS_DE_BLEND.join(', ')}.`);
            patch.blend = alt.blend;
          }
          if (alt.visivel !== undefined) {
            if (typeof alt.visivel !== 'boolean') throw new Error(`Alteração ${i + 1}: "visivel" deve ser booleano.`);
            patch.visible = alt.visivel;
          }
          const temIndice = alt.indice !== undefined;
          if (temIndice && (!Number.isInteger(alt.indice) || alt.indice < 0)) {
            throw new Error(`Alteração ${i + 1}: "indice" deve ser um inteiro >= 0.`);
          }
          if (!Object.keys(patch).length && !temIndice) {
            throw new Error(`Alteração ${i + 1}: passe ao menos uma propriedade para alterar.`);
          }
          if (Object.keys(patch).length) handout = updateLayer(handout, alt.layerId, patch);
          if (temIndice) handout = moveLayer(handout, alt.layerId, alt.indice);
          const idxFinal = handout.layers.findIndex(l => l.id === alt.layerId);
          alteradas.push({ layerId: alt.layerId, nome: handout.layers[idxFinal]?.name ?? '', indice: idxFinal });
        });
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`As alterações deixaram o documento inválido (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar as alterações nas camadas (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return comVista(json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, alteradas, ...(pista ? { pista } : {}) }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_camadas_remover',
      descricao: 'Remove camadas específicas pelos layerIds (de atelie_camadas_listar), limpando campos ligados a elas. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: true },
      esquema: {
        type: 'object', required: ['id', 'layerIds'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          layerIds: {
            type: 'array', minItems: 1, maxItems: 40, items: { type: 'string' },
            description: 'Ids das camadas a remover (de atelie_camadas_listar).',
          },
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(Array.isArray(args.layerIds) && args.layerIds.length > 0, '"layerIds" deve ser uma lista com ao menos um layerId.');
        exigir(args.layerIds.length <= 40, 'No máximo 40 camadas por chamada.');
        const ids = [...new Set(args.layerIds.map(x => String(x ?? '').trim()).filter(Boolean))];
        exigir(ids.length > 0, '"layerIds" deve conter ao menos um layerId válido.');
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        const faltando = ids.filter(lid => !(aberto.layers || []).some(l => l.id === lid));
        if (faltando.length) throw new Error(`Camada(s) não encontrada(s): ${faltando.join(', ')}. Use atelie_camadas_listar.`);
        let handout = structuredClone(aberto);
        const removidas = [];
        for (const lid of ids) {
          const camada = handout.layers.find(l => l.id === lid);
          removidas.push({ layerId: lid, nome: camada?.name ?? '' });
          handout = removeLayer(handout, lid);
        }
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`A remoção deixou o documento inválido (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar a remoção das camadas (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return comVista(json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision, removidas, totalCamadas: (salvo.layers || []).length, ...(pista ? { pista } : {}) }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_texto_marcar',
      descricao: 'Marca trechos do texto como à mão: marca-texto, tarja de censura, risco, sublinhado, círculo ou caixa. O trecho é o texto literal (a 1ª ocorrência, ou a enésima). As marcas acompanham o texto ao editar. Detalhes: plataforma_guia ferramentas-atelie.',
      esquema: {
        type: 'object', required: ['id', 'marcas'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          marcas: {
            type: 'array', minItems: 1, maxItems: 40,
            items: {
              type: 'object', required: ['trecho'], additionalProperties: false,
              properties: {
                trecho: { type: 'string', description: 'O texto exato a marcar.' },
                tipo: { type: 'string', enum: Object.keys(TIPOS_DE_MARCA), description: 'Padrão marca-texto.' },
                cor: { type: 'string', description: 'amarelo, verde, rosa, vermelho, azul, preto… ou #rrggbb.' },
                ocorrencia: { type: 'integer', minimum: 1, description: 'Qual ocorrência (padrão 1).' },
                campo: { type: 'string', description: 'Procura só neste campo.' },
                uvRevela: { type: 'boolean', description: 'tarja: sob a luz UV o texto aparece.' },
                remover: { type: 'boolean', description: 'Tira as marcas deste trecho.' },
              },
            },
          },
          limpar: { type: 'boolean', description: 'Tira todas as marcas antes.' },
        },
      },
      async executar(args) {
        exigir(Array.isArray(args.marcas) && args.marcas.length, '"marcas" deve ser uma lista com ao menos uma marca.');
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        const { handout, marcadas, removidas } = marcarTrechos(aberto, args.marcas, { semente: 1 + Math.floor(Math.random() * 1e6), limpar: args.limpar === true });
        const invalido = (() => { try { validateHandout(handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`As marcas deixaram o documento inválido (${invalido.message}).`);
        ctx.aplicar(handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar as marcas (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return [json({ id: salvo.id, ref: ctx.refDoDocumento(salvo.id), revisao: salvo.revision, marcadas, removidas, ...(pista ? { pista } : {}) })];
      },
    },
    {
      nome: 'atelie_desenho_acrescentar',
      descricao: 'Desenha no documento via SVG sanitizado (estilo tinta/lápis/carvão/sépia/gravura) ou traços de pincel (setas, círculos, X, contagem, rotas, livre). Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: false },
      esquema: {
        type: 'object', required: ['id', 'tipo'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          tipo: { type: 'string', enum: ['svg', 'tracos'], description: 'svg (diagrama/ilustração) ou tracos (pincel).' },
          svg: { type: 'string', description: 'tipo svg: código <svg ...>...</svg> autocontido.' },
          estilo: { type: 'string', enum: Object.keys(ESTILOS_SVG), description: 'tipo svg: tinta (padrão), sepia, lapis, carvao, vermelho, limpo.' },
          tremor: { type: 'boolean', description: 'tipo svg: tremor sutil de bico de pena à mão.' },
          cor: { type: 'string', description: 'Cor da tinta (nome ou #rrggbb).' },
          tracos: {
            type: 'array', minItems: 1, maxItems: MAXIMO_DE_TRACOS,
            description: `tipo tracos: lista de traços (${TIPOS_DE_TRACO.join(', ')}).`,
            items: {
              type: 'object', required: ['tipo'], additionalProperties: true,
              properties: {
                tipo: { type: 'string', enum: TIPOS_DE_TRACO },
                ponta: { type: 'string', enum: PONTAS_DE_TRACO },
                cor: { type: 'string' },
                luz: { type: 'string', enum: LUZES_DE_TRACO },
              },
            },
          },
          campo: { type: 'string', description: 'tipo svg: substitui campo de imagem.' },
          layerId: { type: 'string', description: 'tipo svg: substitui camada de imagem.' },
          onde: { type: 'string', description: 'canto-*, centro, livre, perto:<trecho>.' },
          tamanho: { anyOf: [{ type: 'string', enum: Object.keys(TAMANHOS) }, { type: 'number', minimum: 0.03, maximum: 1 }] },
          xRel: { type: 'number', description: 'Posição X relativa (0..1).' },
          yRel: { type: 'number', description: 'Posição Y relativa (0..1).' },
          larguraRel: { type: 'number', exclusiveMinimum: 0, description: 'Largura relativa (0..1).' },
          alturaRel: { type: 'number', exclusiveMinimum: 0, description: 'Altura relativa (0..1).' },
          rotacao: { type: 'number', description: 'Graus.' },
          opacidade: { type: 'number', minimum: 0.05, maximum: 1 },
          moldura: { type: 'string', enum: MOLDURAS },
          presa: { type: 'string', enum: FIXACOES },
          nome: { type: 'string', description: 'Nome da camada.' },
          luz: { type: 'string', enum: LUZES_DE_TRACO, description: 'both (padrão), normal ou uv.' },
          semente: { type: 'integer', description: 'Semente determinística.' },
          ver: esquemaVer,
        },
      },
      async executar(args) {
        exigir(args.tipo === 'svg' || args.tipo === 'tracos', '"tipo" deve ser "svg" ou "tracos".');
        const atual = await achar(args.id);
        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        const semente = args.semente ?? 1 + Math.floor(Math.random() * 1e6);

        if (args.tipo === 'svg') {
          exigir(typeof args.svg === 'string' && args.svg.trim(), '"svg" é obrigatório quando tipo é "svg".');
          exigir(typeof ctx.rasterizarSvg === 'function', 'Rasterização de SVG não está disponível nesta ponte.');
          const { svgLimpo, largura, altura, proporcao } = sanitizarSvg(args.svg);
          const estilizado = estilizarSvgComoTinta(svgLimpo, { estilo: args.estilo ?? 'tinta', cor: args.cor, tremor: args.tremor === true });
          const pngBytes = await ctx.rasterizarSvg(estilizado.svg, { largura, altura });
          const enviada = await ctx.guardarImagem(pngBytes, 'image/png');
          const r = inserirCamadaDeImagem(aberto, {
            uploadId: enviada.id,
            campo: args.campo,
            layerId: args.layerId,
            nome: args.nome ?? 'Desenho',
            onde: args.onde,
            xRel: args.xRel,
            yRel: args.yRel,
            tamanho: args.tamanho,
            larguraRel: args.larguraRel,
            alturaRel: args.alturaRel,
            proporcao,
            rotacao: args.rotacao,
            opacidade: args.opacidade ?? estilizado.opacity,
            tintaNoPapel: estilizado.removeLightBg,
            tint: estilizado.tint,
            blend: estilizado.blend,
            moldura: args.moldura,
            presa: args.presa,
            luz: args.luz,
            semente,
            catalogo: (await ctx.catalogo?.()) ?? [],
            ...(ctx.medir ? { medir: ctx.medir } : {}),
          });
          const invalido = (() => { try { validateHandout(r.handout); return null; } catch (e) { return e; } })();
          if (invalido) throw new Error(`O desenho deixou o documento inválido (${invalido.message}).`);
          ctx.aplicar(r.handout);
          const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar o desenho (veja o aviso no Ateliê). Ele ficou na aba, sem arquivar.');
          const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
          return comVista(json({
            id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision,
            tipo: 'svg', estilo: estilizado.estilo, layerId: r.layerId, resumo: r.resumo, ...(pista ? { pista } : {}),
          }), args.ver, salvo);
        }

        exigir(Array.isArray(args.tracos) && args.tracos.length > 0, '"tracos" deve ser uma lista com ao menos um traço.');
        const r = tracosParaCamadas(aberto, args.tracos, { semente, ...(ctx.medir ? { medir: ctx.medir } : {}) });
        const invalido = (() => { try { validateHandout(r.handout); return null; } catch (e) { return e; } })();
        if (invalido) throw new Error(`Os traços deixaram o documento inválido (${invalido.message}).`);
        ctx.aplicar(r.handout);
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar os traços (veja o aviso no Ateliê). Eles ficaram na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return comVista(json({
          id: salvo.id, ref: ctx.refDoDocumento(salvo.id), nome: salvo.name, revisao: salvo.revision,
          tipo: 'tracos', ids: r.ids, camadasCriadas: r.camadasCriadas, ...(pista ? { pista } : {}),
        }), args.ver, salvo);
      },
    },
    {
      nome: 'atelie_imagem_receber',
      descricao: 'Interna: usada por atelie_imagem_definir e atelie_ilustracao_gerar.',
      esquema: {
        type: 'object', required: ['id', 'imagem', 'tipo'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'Id do documento.' },
          campo: { type: 'string', description: 'Rótulo ou layerId do campo de imagem.' },
          layerId: { type: 'string', description: 'Id de camada de imagem para substituir.' },
          novaCamada: { anyOf: [{ type: 'boolean' }, { type: 'object' }], description: 'Insere como nova camada.' },
          imagem: { type: 'string', description: 'Imagem codificada em base64.' },
          tipo: { type: 'string', enum: TIPOS_DE_IMAGEM, description: 'Tipo MIME.' },
          tintaNoPapel: { type: 'boolean', description: 'Remove fundo claro e mescla em multiply.' },
          onde: { type: 'string', description: 'Posição na página (nova camada).' },
          tamanho: { anyOf: [{ type: 'string', enum: Object.keys(TAMANHOS) }, { type: 'number', minimum: 0.03, maximum: 1 }] },
          xRel: { type: 'number' },
          yRel: { type: 'number' },
          larguraRel: { type: 'number', exclusiveMinimum: 0 },
          alturaRel: { type: 'number', exclusiveMinimum: 0 },
          rotacao: { type: 'number' },
          opacidade: { type: 'number', minimum: 0.05, maximum: 1 },
          cor: { type: 'string' },
          moldura: { type: 'string', enum: MOLDURAS },
          presa: { type: 'string', enum: FIXACOES },
          nome: { type: 'string' },
        },
      },
      anotacoes: { destrutiva: false },
      async executar(args) {
        exigir(TIPOS_DE_IMAGEM.includes(args.tipo), `Tipo de imagem "${args.tipo}" não aceito: use ${TIPOS_DE_IMAGEM.join(', ')}.`);
        let bytes;
        try { bytes = bytesDeBase64(args.imagem); } catch { throw new Error('A imagem não é base64 válido.'); }
        exigir(bytes.length > 0, 'A imagem veio vazia.');
        exigir(bytes.length <= MAXIMO_DE_IMAGEM, 'A imagem passa de 15 MB.');
        const atual = await achar(args.id);

        const temCampo = typeof args.campo === 'string' && args.campo.trim() !== '';
        const temLayerId = typeof args.layerId === 'string' && args.layerId.trim() !== '';
        const modoNova = !temCampo && !temLayerId;
        if (temCampo && temLayerId) throw new Error('Passe "campo" ou "layerId", não ambos.');
        if (modoNova && !args.novaCamada) throw new Error('"campo", "layerId" ou "novaCamada" é obrigatório.');

        // Valida campo/layerId antes de guardar o upload (evita upload órfão em erro).
        let alvoTela = null;
        if (temCampo) {
          const campos = camposDeImagemDoDocumento(atual);
          const lista = campos.length ? campos.map(c => `"${c.rotulo}"`).join(', ') : '(este documento não tem campos de imagem)';
          const achado = campos.find(c => c.layerId === args.campo) ?? campos.find(c => c.rotulo === args.campo) ?? campos.find(c => mesmo(c.rotulo, args.campo));
          if (!achado) throw new Error(`O documento "${atual.name}" não tem o campo de imagem "${args.campo}". Campos de imagem: ${lista}.`);
          if (achado.caminho) alvoTela = achado;
        } else if (temLayerId) {
          const camada = (atual.layers || []).find(l => l.id === args.layerId.trim());
          if (!camada) throw new Error(`Camada "${args.layerId}" não existe em "${atual.name}". Use atelie_camadas_listar.`);
          if (camada.kind !== 'image') throw new Error(`Camada "${args.layerId}" não é de imagem (é "${camada.kind}").`);
        }

        await ctx.abrir(atual.id);
        const aberto = ctx.documentoAberto();
        if (!aberto || aberto.id !== atual.id) throw new Error('Não consegui abrir o documento no Ateliê. Peça ao mestre para abrir o Ateliê e tente de novo.');
        const enviada = await ctx.guardarImagem(bytes, args.tipo);

        let layerIdFinal = null;
        let rotuloFinal = null;
        let resumoFinal = null;
        if (alvoTela) {
          ctx.aplicar(fillFields(aberto, { [chaveDoCampo(alvoTela)]: { upload: enviada.id } }));
          layerIdFinal = alvoTela.layerId;
          rotuloFinal = alvoTela.rotulo;
        } else {
          const extra = typeof args.novaCamada === 'object' && args.novaCamada !== null ? args.novaCamada : {};
          const prop = proporcaoDaImagem(bytes, args.tipo);
          const r = inserirCamadaDeImagem(aberto, {
            uploadId: enviada.id,
            ...(temCampo ? { campo: args.campo.trim() } : {}),
            ...(temLayerId ? { layerId: args.layerId.trim() } : {}),
            nome: args.nome ?? extra.nome,
            onde: args.onde ?? extra.onde,
            xRel: args.xRel ?? extra.xRel,
            yRel: args.yRel ?? extra.yRel,
            tamanho: args.tamanho ?? extra.tamanho,
            larguraRel: args.larguraRel ?? extra.larguraRel,
            alturaRel: args.alturaRel ?? extra.alturaRel,
            proporcao: prop,
            rotacao: args.rotacao ?? extra.rotacao,
            opacidade: args.opacidade ?? extra.opacidade,
            tintaNoPapel: args.tintaNoPapel ?? extra.tintaNoPapel,
            cor: args.cor ?? extra.cor,
            moldura: args.moldura ?? extra.moldura,
            presa: args.presa ?? extra.presa,
            semente: 1 + Math.floor(Math.random() * 1e6),
            catalogo: (await ctx.catalogo?.()) ?? [],
            ...(ctx.medir ? { medir: ctx.medir } : {}),
          });
          const invalido = (() => { try { validateHandout(r.handout); return null; } catch (e) { return e; } })();
          if (invalido) throw new Error(`A imagem deixou o documento inválido (${invalido.message}).`);
          ctx.aplicar(r.handout);
          layerIdFinal = r.layerId;
          resumoFinal = r.resumo;
          if (temCampo) {
            const campos = camposDeImagemDoDocumento(aberto);
            const achado = campos.find(c => c.layerId === r.layerId);
            rotuloFinal = achado?.rotulo ?? args.campo.trim();
          }
        }
        const salvo = await lerEArquivar(atual.id, 'Não consegui arquivar a imagem (veja o aviso no Ateliê). A mudança ficou na aba, sem arquivar.');
        const pista = ctx.criados.tem(salvo.id) ? await pistaDe(salvo) : undefined;
        return [json({
          definido: true,
          ...(rotuloFinal ? { campo: rotuloFinal } : {}),
          layerId: layerIdFinal,
          ...(resumoFinal ? { resumo: resumoFinal } : {}),
          id: salvo.id,
          revisao: salvo.revision,
          ...(pista ? { pista } : {}),
        })];
      },
    },
    {
      nome: 'atelie_documentos_listar',
      descricao: 'Lista os documentos arquivados (recentes primeiro): id, nome, categoria, tags, UV, revisão.',
      anotacoes: { leitura: true },
      esquema: { type: 'object', additionalProperties: false, properties: { busca: { type: 'string', description: 'Nome, categoria ou tag.' } } },
      async executar(args) {
        const busca = norm(args.busca);
        const lista = (await ctx.listarDocumentos()).filter(d => !busca || norm([d.name, d.category, (d.tags || []).join(' ')].join(' ')).includes(busca));
        return [json({ total: lista.length, documentos: lista.map(d => ({
          id: d.id, nome: d.name, categoria: d.category ?? '', tags: d.tags ?? [], temUV: Boolean(d.hasUv), revisao: d.revision, criadoPeloAssistente: ctx.criados.tem(d.id),
        })) })];
      },
    },
    {
      nome: 'atelie_documento_ver',
      descricao: 'Mostra o documento como imagem (até 1024 px), na luz normal ou UV, frente ou verso. Use depois de criar ou acabar para conferir e corrigir. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { leitura: true },
      esquema: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'De atelie_documentos_listar.' },
          luz: { type: 'string', enum: LUZES, description: 'normal (padrão) ou uv (só o que a luz negra revela).' },
          lado: { type: 'string', enum: LADOS, description: 'frente (padrão) ou verso.' },
          tamanho: { type: 'number', minimum: TAMANHO_DA_VISTA.minimo, maximum: TAMANHO_DA_VISTA.maximo, description: 'Pixels do lado maior (padrão e máximo 1024).' },
        },
      },
      async executar(args) {
        const h = await achar(args.id);
        return [await vista(h, args)];
      },
    },
    {
      nome: 'atelie_documento_ler',
      descricao: 'Lê um documento: campos com o texto atual, telas com os dados, texto UV e revisão.',
      anotacoes: { leitura: true },
      esquema: { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string' } } },
      async executar(args) {
        const h = await achar(args.id);
        const uv = (h.layers || []).filter(l => l.kind === 'text' && l.light === 'uv').map(l => l.text?.content ?? '');
        return [json({
          ...resumoDoDocumento(h, ctx), ref: ctx.refDoDocumento(h.id),
          campos: camposDoDocumento(h).map(({ rotulo, texto }) => ({ rotulo, texto })),
          camposDeImagem: camposDeImagemDoDocumento(h),
          ...(telasDoDocumento(h).length ? { telas: telasDoDocumento(h).map(({ rotulo, tipo, pele, tema, dados }) => ({ rotulo, tipo, pele, tema, dados })) } : {}),
          ...(uv.length ? { textoUV: uv.join('\n\n') } : {}),
          ...(marcasDoDocumento(h).length ? { marcas: marcasDoDocumento(h) } : {}),
          ...(anotacoesDoDocumento(h).length ? { anotacoes: anotacoesDoDocumento(h).map(({ texto, mao, pessoa }) => ({ texto, mao, pessoa })) } : {}),
          outrosTextos: textoDe(h).filter(l => l.light !== 'uv' && !l.meta?.anotacao && !(h.fields || []).some(f => f.layerId === l.id)).length,
        })];
      },
    },
    {
      nome: 'atelie_documento_remover',
      descricao: 'Remove um documento arquivado (vai para a lixeira), fecha a aba, desvincula verso e remove a pista da campanha. Detalhes: plataforma_guia ferramentas-atelie.',
      anotacoes: { destrutiva: true, idempotente: false },
      esquema: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'Id do documento (de atelie_documentos_listar).' },
        },
      },
      async executar(args) {
        exigir(typeof ctx.removerDocumento === 'function', 'O Ateliê não consegue remover documentos nesta ponte.');
        // Repetir a remoção (p.ex. depois de um prazo estourado) não é erro: o documento já está na lixeira.
        if (!(await ctx.lerDocumento(String(args.id ?? '')))) {
          const lixo = await naLixeira(args.id);
          if (lixo) return [json({ removido: true, id: String(args.id), nome: lixo.name, jaEstavaNaLixeira: true })];
        }
        const atual = await achar(args.id);
        await ctx.removerDocumento(atual.id);
        ctx.criados?.esquecer?.(atual.id);
        const pista = await removerPistaDe(atual.id);
        return [json({ removido: true, id: atual.id, nome: atual.name, pista })];
      },
    },
  ];
}

/** Ids criados pelo assistente, no `localStorage` (só em desenvolvimento); `armazenamento` injetável. Decide quais edições também registram a pista na campanha. */
export function criarRegistroDeCriados(armazenamento = globalThis.localStorage) {
  const ler = () => { try { const v = JSON.parse(armazenamento?.getItem(CHAVE_CRIADOS) ?? '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
  return {
    tem: id => ler().includes(String(id)),
    marcar(id) {
      try { const l = ler().filter(x => x !== String(id)); l.push(String(id)); armazenamento?.setItem(CHAVE_CRIADOS, JSON.stringify(l.slice(-MAXIMO_DE_CRIADOS))); } catch { /* sem armazenamento: edições do assistente não registram pista */ }
    },
    esquecer(id) {
      try { const l = ler().filter(x => x !== String(id)); armazenamento?.setItem(CHAVE_CRIADOS, JSON.stringify(l)); } catch { /* ignora */ }
    },
  };
}

/**
 * Liga a ponte do assistente. `adaptador` (montado em `main.js`): `{ editor, api, registrarPista, refDoDocumento }`.
 * Fica em `window.__ponteAtelie` só para depuração.
 */
/** Medida real do texto (canvas), para as peças desviarem das linhas; sem canvas, a aproximação do domínio. */
async function criarMedidor() {
  const { getFontString } = await import('./render/handout-text.js');
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : globalThis.document?.createElement('canvas');
  const c2d = canvas?.getContext?.('2d');
  if (!c2d) return undefined;
  return (font, px, texto) => { c2d.font = getFontString(font, px, 'clean'); return c2d.measureText(texto).width; };
}

/** Proporção largura/altura lida do cabeçalho PNG (ou 1 como padrão seguro). */
function proporcaoDaImagem(bytes, tipo) {
  if (tipo === 'image/png' && bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const w = view.getUint32(16, false);
    const h = view.getUint32(20, false);
    if (w > 0 && h > 0) return w / h;
  }
  return 1;
}

/** Rasteriza um SVG sanitizado para PNG (Uint8Array) no navegador, em resolução nítida (lado maior até 1200 px). */
async function rasterizarSvgParaPng(svgTexto, { largura = 512, altura = 512 } = {}) {
  const maxLado = Math.max(largura || 512, altura || 512);
  const escala = maxLado < 1024 ? 1024 / maxLado : Math.min(1, 1600 / maxLado);
  const w = Math.max(16, Math.round((largura || 512) * escala));
  const h = Math.max(16, Math.round((altura || 512) * escala));
  const blobSvg = new Blob([svgTexto], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blobSvg);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não consegui desenhar o SVG (verifique a sintaxe XML).'));
      el.src = url;
    });
    const tela = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(w, h)
      : Object.assign(globalThis.document.createElement('canvas'), { width: w, height: h });
    const c2d = tela.getContext('2d');
    c2d.drawImage(img, 0, 0, w, h);
    const pngBlob = tela.convertToBlob
      ? await tela.convertToBlob({ type: 'image/png' })
      : await new Promise(resolve => tela.toBlob(resolve, 'image/png'));
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Desenha o documento numa tela com `tamanho` px no lado maior e devolve um data URL WebP (PNG se o navegador não souber WebP). */
async function assarParaVista(handout, { luz, tamanho, images, fonts }) {
  const { renderHandout } = await import('./render/handout-render.js');
  const escala = tamanho / Math.max(handout.page.width, handout.page.height);
  const largura = Math.max(1, Math.round(handout.page.width * escala));
  const altura = Math.max(1, Math.round(handout.page.height * escala));
  const tela = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(largura, altura) : Object.assign(globalThis.document.createElement('canvas'), { width: largura, height: altura });
  await renderHandout(tela, handout, { scale: escala, light: luz, loadImage: images?.load, loadFont: fonts?.load });
  const blob = tela.convertToBlob
    ? await tela.convertToBlob({ type: 'image/webp', quality: 0.9 })
    : await new Promise(resolve => tela.toBlob(resolve, 'image/webp', 0.9));
  const { blobToDataUrl } = await import('./editor/bake.js');
  return blobToDataUrl(blob);
}

export async function iniciarPonte(adaptador) {
  const { conectarPonte } = await import('../vendor/mesa-core/ponte.js');
  const { editor, api, images, fonts } = adaptador;
  const ctx = {
    modelos: async () => ((await api.library.list())?.items ?? []).filter(i => i.kind === 'template'),
    novoDocumento: async handout => { await editor.loadHandout(handout, { newTab: true }); return handout; },
    instanciar: (modeloId, { variar = true, abrir = true } = {}) => editor.instantiateTemplate(modeloId, { newTab: true, variar, open: abrir }),
    abrir: id => editor.openDocumentById(id, { newTab: true }),
    documentoAberto: () => editor.state?.handout ?? null,
    aplicar: handout => editor.state.edit(handout, { label: 'Assistente' }),
    arquivar: () => editor.archive(),
    listarDocumentos: () => api.handouts.list(),
    lerDocumento: async id => { try { return await api.handouts.read(id); } catch { return null; } },
    naLixeira: async id => { const l = await api.trash.list(); return (Array.isArray(l) ? l : l?.items ?? []).find(d => d.id === id) ?? null; },
    guardarImagem: async (bytes, tipo) => {
      const ext = tipo === 'image/jpeg' ? 'jpg' : tipo.split('/')[1];
      return api.uploads.send(new File([bytes], `imagem-do-assistente.${ext}`, { type: tipo }));
    },
    rasterizarSvg: (svgTexto, dims) => rasterizarSvgParaPng(svgTexto, dims),
    catalogo: async () => ((await api.library.list())?.items ?? []),
    assar: (handout, { luz, tamanho }) => assarParaVista(handout, { luz, tamanho, images, fonts }),
    medir: await criarMedidor(),
    registrarPista: adaptador.registrarPista,
    removerPista: adaptador.removerPista,
    removerDocumento: adaptador.removerDocumento ?? (id => editor.deleteDocumentById(id, { notifyRemove: false })),
    definirVerso: adaptador.definirVerso ?? ((frontId, backDoc) => editor.setBackDocument(frontId, backDoc)),
    refDoDocumento: adaptador.refDoDocumento,
    criados: criarRegistroDeCriados(),
  };
  return conectarPonte({ app: 'atelie', titulo: 'Ateliê', ferramentas: ferramentasDoAtelie(ctx) });
}
