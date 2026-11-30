/**
 * Onde pôr uma peça na página, sem coordenadas em pixels: o assistente diz "canto-sup-dir" e "pequeno",
 * e `posicionar` devolve a caixa, com um pequeno desvio sorteado para não ficar centrado em grade.
 */
import { mulberry32 } from '../noise.js';

export const ONDES = ['canto-sup-esq', 'topo', 'canto-sup-dir', 'margem-esq', 'centro', 'margem-dir', 'canto-inf-esq', 'rodape', 'canto-inf-dir'];

/** Lado maior da peça, em fração do menor lado da página. Um número entre 0,03 e 1 também vale. */
export const TAMANHOS = Object.freeze({ pequeno: 0.16, medio: 0.28, grande: 0.45 });

/** Recuo da borda (fração do menor lado) e desvio máximo sorteado (fração do menor lado). */
const RECUO = 0.07;
const DESVIO = 0.018;

/** Âncora de cada lugar: fração da página onde fica o centro da peça (`null` = encosta na borda). */
const ANCORAS = {
  'canto-sup-esq': [0, 0], topo: [0.5, 0], 'canto-sup-dir': [1, 0],
  'margem-esq': [0, 0.5], centro: [0.5, 0.5], 'margem-dir': [1, 0.5],
  'canto-inf-esq': [0, 1], rodape: [0.5, 1], 'canto-inf-dir': [1, 1],
};

const lista = itens => itens.map(i => `"${i}"`).join(', ');

/** `tamanho` ('pequeno' | 'medio' | 'grande' | número) → fração do menor lado da página. */
export function fracaoDoTamanho(tamanho = 'medio') {
  if (typeof tamanho === 'number') {
    if (!(tamanho >= 0.03 && tamanho <= 1)) throw new Error('"tamanho" numérico deve estar entre 0,03 e 1 (fração da página).');
    return tamanho;
  }
  const f = TAMANHOS[String(tamanho).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()];
  if (!f) throw new Error(`Tamanho "${tamanho}" não existe. Use ${lista(Object.keys(TAMANHOS))} ou uma fração (0,03 a 1).`);
  return f;
}

/** Caixa `{ w, h }` com o lado maior em `lado` e a proporção (largura/altura) dada. */
export function caixaDe(lado, proporcao = 1) {
  const p = proporcao > 0 && Number.isFinite(proporcao) ? proporcao : 1;
  return p >= 1 ? { w: lado, h: lado / p } : { w: lado * p, h: lado };
}

/** Área de interseção de dois retângulos. */
function sobreposicao(a, b) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Quanto a caixa cobre os obstáculos: 0 quando não toca nenhum; qualquer toque custa mais que andar
 * (0,2), mais a fração coberta. A caixa cresce uma folga (o traço da borda, o giro de poucos graus).
 */
function cobertura(caixa, obstaculos, folga = 0) {
  const c = { x: caixa.x - folga, y: caixa.y - folga, width: caixa.width + folga * 2, height: caixa.height + folga * 2 };
  let soma = 0;
  for (const o of obstaculos) soma += sobreposicao(c, o);
  return soma > 0 ? 0.2 + soma / (c.width * c.height || 1) : 0;
}

const prender = (c, lado, total) => (lado >= total ? total / 2 : Math.min(Math.max(c, lado / 2), total - lado / 2));

/**
 * Entre os candidatos (centros), o que menos cobre os obstáculos; empate decidido pela ordem (o primeiro é o
 * preferido) e por uma pitada da semente. `custo(i)` acrescenta a preferência do candidato i.
 */
function escolher(candidatos, w, h, page, obstaculos, rand, custo = () => 0) {
  let melhor = null;
  candidatos.forEach(([x, y], i) => {
    const cx = prender(x, w, page.width);
    const cy = prender(y, h, page.height);
    const caixa = { x: cx - w / 2, y: cy - h / 2, width: w, height: h };
    const nota = cobertura(caixa, obstaculos, Math.min(page.width, page.height) * 0.008) + custo(i) + rand() * 0.002;
    if (!melhor || nota < melhor.nota) melhor = { nota, cx, cy };
  });
  return melhor;
}

/**
 * Busca em grade em volta de `inicio` (raio `n` passos), depois uma passada fina em volta do melhor, que acha o
 * encaixe entre duas linhas que a grade grossa pula. `custo([x, y])` é a preferência de cada ponto.
 */
function buscar(inicio, n, passo, w, h, page, obstaculos, rand, custo) {
  const grade = (centro, raio, p) => {
    const pts = [centro];
    for (let i = -raio; i <= raio; i++) for (let j = -raio; j <= raio; j++) if (i || j) pts.push([centro[0] + i * p, centro[1] + j * p]);
    return pts;
  };
  const grossos = grade(inicio, n, passo);
  const r = escolher(grossos, w, h, page, obstaculos, rand, k => custo(grossos[k]));
  const finos = grade([r.cx, r.cy], 4, passo / 4);
  return escolher(finos, w, h, page, obstaculos, rand, k => custo(finos[k]));
}

/**
 * `posicionar(page, onde, tamanho, proporcao, semente, { campos, obstaculos, perto })` → `{ x, y, width, height }`.
 * `onde`: um de `ONDES`, `'livre'` (o lugar da página com menos texto), `perto:<trecho>` (ao lado do trecho; `perto`
 * é a caixa dele, já achada) ou `sobre:<rótulo do campo>` (centra na caixa do campo; `campos` = `[{ rotulo, x, y, width, height }]`).
 * `obstaculos`: retângulos a evitar (as linhas de texto, as peças já postas). Com eles, a peça procura, perto do
 * lugar pedido, a posição que menos os cobre; sem eles, fica no lugar com o pequeno desvio sorteado.
 * `semente`: número (o desvio é sorteado por ela) ou uma função `() => [0, 1)`.
 * A peça nunca sai da página, exceto quando é maior que ela.
 */
export function posicionar(page, onde = 'centro', tamanho = 'medio', proporcao = 1, semente = 1, { campos = [], obstaculos = [], perto = null } = {}) {
  const rand = typeof semente === 'function' ? semente : mulberry32(semente);
  const menor = Math.min(page.width, page.height);
  const { w, h } = caixaDe(menor * fracaoDoTamanho(tamanho), proporcao);
  const desvio = () => (rand() * 2 - 1) * menor * DESVIO;
  const saida = (cx, cy) => {
    const x = prender(cx, w, page.width);
    const y = prender(cy, h, page.height);
    return { x: Math.round(x - w / 2), y: Math.round(y - h / 2), width: Math.round(w), height: Math.round(h) };
  };

  let cx;
  let cy;
  const texto = String(onde ?? 'centro');
  if (texto.startsWith('sobre:')) {
    const rotulo = texto.slice(6).trim();
    const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const campo = campos.find(c => c.rotulo === rotulo) ?? campos.find(c => norm(c.rotulo) === norm(rotulo));
    if (!campo) throw new Error(`O documento não tem o campo "${rotulo}". Campos: ${campos.length ? lista(campos.map(c => c.rotulo)) : '(nenhum)'}.`);
    return saida(campo.x + campo.width / 2 + desvio() * 0.5, campo.y + campo.height / 2 + desvio() * 0.5);
  }

  if (texto.startsWith('perto:')) {
    if (!perto) throw new Error(`Não achei o trecho "${texto.slice(6).trim()}" no texto. Confira com atelie_documento_ler.`);
    // Começa à direita do trecho e procura em volta (até ~30% da página) o ponto livre mais perto dele.
    const folga = menor * 0.015;
    const alvoX = perto.x + perto.width / 2;
    const alvoY = perto.y + perto.height / 2;
    const distancia = ([x, y]) => {
      const dx = Math.max(0, Math.abs(x - alvoX) - (perto.width + w) / 2);
      const dy = Math.max(0, Math.abs(y - alvoY) - (perto.height + h) / 2);
      return (Math.hypot(dx, dy) / menor) * 0.3;
    };
    const r = buscar([perto.x + perto.width + folga + w / 2, alvoY], 6, menor * 0.05, w, h, page, obstaculos, rand, distancia);
    return saida(r.cx, r.cy);
  }

  if (texto === 'livre') {
    // A página inteira (dentro das margens) numa grade; prefere longe do centro (margens, cantos) quando tudo empata.
    const recuo = menor * RECUO;
    const candidatos = [];
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 14; j++) {
        candidatos.push([recuo + w / 2 + (page.width - 2 * recuo - w) * (i / 10), recuo + h / 2 + (page.height - 2 * recuo - h) * (j / 14)]);
      }
    }
    const r = escolher(candidatos, w, h, page, obstaculos, rand, k => {
      const [x, y] = candidatos[k];
      return 0.02 * (1 - Math.hypot((x - page.width / 2) / page.width, (y - page.height / 2) / page.height));
    });
    return saida(r.cx + desvio() * 0.3, r.cy + desvio() * 0.3);
  }

  const ancora = ANCORAS[texto];
  if (!ancora) throw new Error(`Lugar "${texto}" não existe. Use ${lista(ONDES)}, "livre", "perto:<trecho>" ou "sobre:<rótulo do campo>".`);
  const recuo = menor * RECUO;
  const eixo = (a, total, lado) => (a === 0 ? recuo + lado / 2 : a === 1 ? total - recuo - lado / 2 : total / 2);
  cx = eixo(ancora[0], page.width, w) + desvio();
  cy = eixo(ancora[1], page.height, h) + desvio();

  if (obstaculos.length) {
    // Perto do lugar pedido (até ~15% da página para cada lado), o ponto que menos cobre o texto; o próprio lugar vence os empates.
    const r = buscar([cx, cy], 3, menor * 0.05, w, h, page, obstaculos, rand, ([x, y]) => (x === cx && y === cy ? 0 : 0.01 + (Math.hypot(x - cx, y - cy) / menor) * 0.08));
    cx = r.cx;
    cy = r.cy;
  }
  return saida(cx, cy);
}
