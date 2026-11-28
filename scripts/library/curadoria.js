#!/usr/bin/env node
/**
 * Curadoria dos modelos de uma expansão (D3).
 *
 *   node scripts/library/curadoria.js --categorias                       lista as categorias e quantos modelos cada uma tem
 *   node scripts/library/curadoria.js --sheet "<categoria>" [--page 1] [--out <png>]   folha de contato (20 por página) + listagem
 *   node scripts/library/curadoria.js --validate                         confere curadoria.json (vocabulários, ids, nomes)
 *   node scripts/library/curadoria.js --apply                            grava os rótulos novos de campo nos JSON dos modelos
 *   (opcional: --expansion <id>, padrão arquivos-confidenciais)
 *
 * `curadoria.json` fica em `data-private/expansoes/<id>/` e nunca vai para o git. Formato em `server/curadoria.js`.
 */
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { expansionDir } from '../../server/paths.js';
import { NOME_DO_ARQUIVO } from '../../server/curadoria.js';
import { readManifest } from './lib/manifest.js';
import { ERAS, TONS } from '../colecao/universo.js';

const COLUNAS = 5;
const POR_PAGINA = 20;
const CELULA = 250;
const LEGENDA = 54;

const norm = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Confere as entradas da curadoria. Devolve a lista de erros (vazia se tudo certo). */
export function validarCuradoria(curadoria, idsConhecidos) {
  const erros = [];
  for (const [id, e] of Object.entries(curadoria ?? {})) {
    if (idsConhecidos && !idsConhecidos.has(id)) { erros.push(`${id}: id não existe no library.json`); continue; }
    if (e.era !== undefined && !ERAS.includes(e.era)) erros.push(`${id}: era "${e.era}" fora do vocabulário (${ERAS.join(', ')})`);
    if (e.tom !== undefined && !TONS.includes(e.tom)) erros.push(`${id}: tom "${e.tom}" fora do vocabulário (${TONS.join(', ')})`);
    if (e.name !== undefined && (!String(e.name).trim() || /^[\d\s.\-_]+$/.test(e.name))) erros.push(`${id}: nome "${e.name}" não é legível`);
    if (e.description !== undefined && !String(e.description).trim()) erros.push(`${id}: descrição vazia`);
    if (e.tags !== undefined && !Array.isArray(e.tags)) erros.push(`${id}: tags deve ser uma lista`);
    if (e.fieldLabels !== undefined && (typeof e.fieldLabels !== 'object' || Array.isArray(e.fieldLabels))) erros.push(`${id}: fieldLabels deve ser { antigo: novo }`);
  }
  return erros;
}

/** Troca os rótulos de `handout.fields` conforme o mapa `{ antigo: novo }`. Devolve quantos mudou. Puro sobre o objeto recebido. */
export function renomearRotulos(handout, mapa) {
  let n = 0;
  for (const f of handout.fields ?? []) {
    const novo = mapa?.[f.label];
    if (novo && novo !== f.label) { f.label = novo; n++; }
  }
  return n;
}

async function lerCuradoria(dir) {
  try { return JSON.parse(await readFile(path.join(dir, NOME_DO_ARQUIVO), 'utf8')); } catch { return {}; }
}

const modelosDe = manifest => manifest.items.filter(i => i.kind === 'template' && i.status !== 'pending');

async function folha(dir, manifest, categoria, pagina, saida) {
  const lista = modelosDe(manifest).filter(i => norm(i.category) === norm(categoria)).sort((a, b) => a.id.localeCompare(b.id));
  const total = lista.length;
  const fatia = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  if (!fatia.length) throw new Error(`Nada na página ${pagina} de "${categoria}" (${total} modelos).`);
  const linhas = Math.ceil(fatia.length / COLUNAS);
  const alturaCelula = CELULA + LEGENDA;
  const composicoes = [];
  for (let i = 0; i < fatia.length; i++) {
    const item = fatia[i];
    const x = (i % COLUNAS) * CELULA;
    const y = Math.floor(i / COLUNAS) * alturaCelula;
    try {
      const img = await sharp(path.join(dir, item.preview)).resize(CELULA - 8, CELULA - 8, { fit: 'contain', background: '#202020' }).flatten({ background: '#202020' }).png().toBuffer();
      composicoes.push({ input: img, left: x + 4, top: y + 4 });
    } catch { /* sem prévia: fica o fundo */ }
    const n = (pagina - 1) * POR_PAGINA + i + 1;
    const svg = `<svg width="${CELULA}" height="${LEGENDA}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#111"/>
      <text x="6" y="18" font-size="15" font-family="sans-serif" font-weight="bold" fill="#ffd54a">#${n}</text>
      <text x="40" y="18" font-size="12" font-family="sans-serif" fill="#fff">${esc(String(item.name).slice(0, 28))}</text>
      <text x="6" y="38" font-size="10" font-family="monospace" fill="#aaa">${esc(item.id.replace(/^ac-tpl-/, '').slice(0, 40))}</text></svg>`;
    composicoes.push({ input: Buffer.from(svg), left: x, top: y + CELULA });
  }
  await sharp({ create: { width: COLUNAS * CELULA, height: linhas * alturaCelula, channels: 3, background: '#000' } })
    .composite(composicoes).png().toFile(saida);
  fatia.forEach((item, i) => console.log(`#${(pagina - 1) * POR_PAGINA + i + 1}\t${item.id}\t${item.name}\t[${(Array.isArray(item.fields) ? item.fields : []).join(' | ')}]`));
  console.log(`\nFolha: ${saida} (página ${pagina} de ${Math.ceil(total / POR_PAGINA)}, ${total} modelos em "${categoria}")`);
}

async function main(argv) {
  const arg = nome => { const i = argv.indexOf(nome); return i >= 0 ? argv[i + 1] : undefined; };
  const dir = expansionDir(arg('--expansion') || 'arquivos-confidenciais');
  const manifest = await readManifest(dir);

  if (argv.includes('--categorias')) {
    const por = {};
    for (const m of modelosDe(manifest)) por[m.category ?? ''] = (por[m.category ?? ''] ?? 0) + 1;
    for (const [c, n] of Object.entries(por).sort()) console.log(`${n}\t${c}`);
    return;
  }
  if (arg('--sheet')) {
    const saida = arg('--out') || path.join(process.env.TMPDIR || '.', `folha-${norm(arg('--sheet')).replace(/\W+/g, '-')}-${arg('--page') || 1}.png`);
    await folha(dir, manifest, arg('--sheet'), Number(arg('--page')) || 1, saida);
    return;
  }
  const curadoria = await lerCuradoria(dir);
  if (argv.includes('--validate')) {
    const erros = validarCuradoria(curadoria, new Set(manifest.items.map(i => i.id)));
    const feitos = Object.keys(curadoria).length;
    const todos = modelosDe(manifest).length;
    console.log(`Curadoria: ${feitos} de ${todos} modelos.`);
    for (const e of erros) console.log(`  ERRO ${e}`);
    process.exitCode = erros.length ? 1 : 0;
    return;
  }
  if (argv.includes('--apply')) {
    let mudou = 0;
    for (const [id, e] of Object.entries(curadoria)) {
      if (!e.fieldLabels) continue;
      const item = manifest.items.find(i => i.id === id);
      if (!item?.file) continue;
      const arquivo = path.join(dir, item.file);
      const handout = JSON.parse(await readFile(arquivo, 'utf8'));
      if (renomearRotulos(handout, e.fieldLabels)) { await writeFile(arquivo, JSON.stringify(handout, null, 2)); mudou++; }
    }
    console.log(`Rótulos de campo atualizados em ${mudou} modelos.`);
    return;
  }
  console.log('Use --categorias, --sheet "<categoria>", --validate ou --apply.');
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(err => { console.error(err.message); process.exit(1); });
}
