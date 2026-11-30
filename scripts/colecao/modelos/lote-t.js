/**
 * Lote T · modelos feitos com a camada `tela` (Frente T do plano Ofício e Telas). Os dados da tela refluem
 * quando alguém edita o campo; o papel, o envelhecimento e a segunda mão ficam por cima e por baixo.
 */
import { A4, T, IMG, base, modelo } from './montagem.js';

/** A camada `tela` (o `camadasDe` normaliza os dados pelo esquema do tipo). */
const TELA = (name, tela, box, o = {}) => ({
  kind: 'tela', name, x: box.x, y: box.y, width: box.w, height: box.h,
  ...(o.blend ? { blend: o.blend } : {}), ...(o.field ? { _field: o.field } : {}),
  tela,
});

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
];
