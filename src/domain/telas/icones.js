/**
 * Ícones vetoriais ORIGINAIS das telas, todos numa grade de 24 × 24 (`d` é um `path` SVG).
 * `modo: 'preenche'` pinta o interior; `'traco'` desenha só o contorno (com `largura`, na mesma grade).
 * Desenho próprio do Ateliê: não reproduz o conjunto de ícones de nenhum app real.
 */
export const ICONE_GRADE = 24;

export const ICONES = Object.freeze({
  visto: { modo: 'traco', largura: 2.2, d: 'M5 12.5 L10 17.5 L19 7' },
  'duplo-visto': { modo: 'traco', largura: 2.2, d: 'M2.5 12.5 L7.5 17.5 L15.5 8 M10.5 16 L11.5 17 L21 7' },
  relogio: { modo: 'traco', largura: 2, d: 'M12 3.5 A8.5 8.5 0 1 0 12.01 3.5 Z M12 7.5 V12 L15 14' },
  microfone: { modo: 'preenche', d: 'M12 3 C10.3 3 9 4.3 9 6 V11 C9 12.7 10.3 14 12 14 C13.7 14 15 12.7 15 11 V6 C15 4.3 13.7 3 12 3 Z M6 10.5 H7.6 V11 C7.6 13.6 9.4 15.4 12 15.4 C14.6 15.4 16.4 13.6 16.4 11 V10.5 H18 V11 C18 14.2 15.9 16.6 12.8 16.9 V20 H11.2 V16.9 C8.1 16.6 6 14.2 6 11 Z' },
  camera: { modo: 'preenche', d: 'M8.5 5 L7.3 7 H5 C3.9 7 3 7.9 3 9 V17 C3 18.1 3.9 19 5 19 H19 C20.1 19 21 18.1 21 17 V9 C21 7.9 20.1 7 19 7 H16.7 L15.5 5 Z M12 9.2 C14 9.2 15.6 10.8 15.6 12.8 C15.6 14.8 14 16.4 12 16.4 C10 16.4 8.4 14.8 8.4 12.8 C8.4 10.8 10 9.2 12 9.2 Z' },
  clipe: { modo: 'traco', largura: 1.9, d: 'M16.5 7.5 L9.2 14.8 C8.3 15.7 8.3 17 9.2 17.9 C10.1 18.8 11.4 18.8 12.3 17.9 L19 11.2 C20.7 9.5 20.7 6.9 19 5.2 C17.3 3.5 14.7 3.5 13 5.2 L5.8 12.4 C3.4 14.8 3.4 18.6 5.8 21' },
  bateria: { modo: 'preenche', d: 'M4 8 C4 7.4 4.4 7 5 7 H17 C17.6 7 18 7.4 18 8 V16 C18 16.6 17.6 17 17 17 H5 C4.4 17 4 16.6 4 16 Z M19 10 H20.5 V14 H19 Z M5.5 8.5 V15.5 H16.5 V8.5 Z' },
  sinal: { modo: 'preenche', d: 'M4 17 H6 V19 H4 Z M8.5 14 H10.5 V19 H8.5 Z M13 11 H15 V19 H13 Z M17.5 7 H19.5 V19 H17.5 Z' },
  wifi: { modo: 'traco', largura: 2, d: 'M3 9.5 C8 5 16 5 21 9.5 M6 13 C9.5 10 14.5 10 18 13 M9.2 16.4 C11 15 13 15 14.8 16.4 M12 19.5 L12.01 19.5' },
  cadeado: { modo: 'preenche', d: 'M12 2.5 C9.5 2.5 7.5 4.5 7.5 7 V10 H6 C5.4 10 5 10.4 5 11 V20 C5 20.6 5.4 21 6 21 H18 C18.6 21 19 20.6 19 20 V11 C19 10.4 18.6 10 18 10 H16.5 V7 C16.5 4.5 14.5 2.5 12 2.5 Z M9.3 10 V7 C9.3 5.5 10.5 4.3 12 4.3 C13.5 4.3 14.7 5.5 14.7 7 V10 Z' },
  lixeira: { modo: 'preenche', d: 'M9 3 H15 L15.8 4.5 H20 V6.3 H4 V4.5 H8.2 Z M5.6 8 H18.4 L17.5 20 C17.5 20.6 17 21 16.4 21 H7.6 C7 21 6.5 20.6 6.5 20 Z' },
  resposta: { modo: 'traco', largura: 2, d: 'M10 6 L4 11.5 L10 17 M4.5 11.5 H14 C17.6 11.5 20 13.6 20 18' },
  encaminhar: { modo: 'traco', largura: 2, d: 'M14 6 L20 11.5 L14 17 M19.5 11.5 H10 C6.4 11.5 4 13.6 4 18' },
  telefone: { modo: 'preenche', d: 'M6.6 3.5 C5.7 3.5 5 4.2 5 5.1 C5 13.9 10.1 19 18.9 19 C19.8 19 20.5 18.3 20.5 17.4 V15 C20.5 14.4 20.1 13.9 19.5 13.8 L16.9 13.2 C16.4 13.1 15.9 13.3 15.6 13.6 L14.6 14.7 C12.7 13.8 10.7 11.8 9.8 9.9 L10.9 8.9 C11.3 8.6 11.4 8.1 11.3 7.6 L10.7 5 C10.6 4.4 10.1 4 9.5 4 Z' },
  'telefone-perdido': { modo: 'traco', largura: 2, d: 'M5 6 L9 6 L10 10 L8 11.5 C9 13.5 10.5 15 12.5 16 L14 14 L18 15 L18 19 C10.5 19.5 4.5 13.5 5 6 Z M15 4 L20 9 M20 4 L15 9' },
  mais: { modo: 'preenche', d: 'M12 5.2 A1.8 1.8 0 1 0 12.01 5.2 Z M12 10.2 A1.8 1.8 0 1 0 12.01 10.2 Z M12 15.2 A1.8 1.8 0 1 0 12.01 15.2 Z' },
  'seta-esquerda': { modo: 'traco', largura: 2.2, d: 'M15 5 L8 12 L15 19 M8.5 12 H20' },
  'seta-direita': { modo: 'traco', largura: 2.2, d: 'M9 5 L16 12 L9 19 M15.5 12 H4' },
  play: { modo: 'preenche', d: 'M8 5.2 L19 12 L8 18.8 Z' },
  pino: { modo: 'preenche', d: 'M12 2.5 C8.4 2.5 5.5 5.4 5.5 9 C5.5 13.6 12 21.5 12 21.5 C12 21.5 18.5 13.6 18.5 9 C18.5 5.4 15.6 2.5 12 2.5 Z M12 6.4 C13.5 6.4 14.6 7.5 14.6 9 C14.6 10.5 13.5 11.6 12 11.6 C10.5 11.6 9.4 10.5 9.4 9 C9.4 7.5 10.5 6.4 12 6.4 Z' },
  coracao: { modo: 'traco', largura: 2, d: 'M12 20 C5 14.5 3.5 11.5 3.5 8.7 C3.5 6.2 5.4 4.5 7.6 4.5 C9.5 4.5 11.1 5.6 12 7.2 C12.9 5.6 14.5 4.5 16.4 4.5 C18.6 4.5 20.5 6.2 20.5 8.7 C20.5 11.5 19 14.5 12 20 Z' },
  comentario: { modo: 'traco', largura: 2, d: 'M5 5 H19 C19.6 5 20 5.4 20 6 V15 C20 15.6 19.6 16 19 16 H10 L5.5 19.8 V16 H5 C4.4 16 4 15.6 4 15 V6 C4 5.4 4.4 5 5 5 Z' },
  compartilhar: { modo: 'traco', largura: 2, d: 'M20 4 L3.5 10.8 L10.5 13.5 L13.2 20.5 Z M10.5 13.5 L20 4' },
  estrela: { modo: 'traco', largura: 2, d: 'M12 3.5 L14.6 9 L20.5 9.7 L16.1 13.7 L17.3 19.6 L12 16.6 L6.7 19.6 L7.9 13.7 L3.5 9.7 L9.4 9 Z' },
  verificado: { modo: 'preenche', d: 'M12 2.5 L14.4 4.3 L17.4 4.1 L18.3 7 L20.7 8.8 L19.8 11.7 L20.7 14.6 L18.3 16.4 L17.4 19.3 L14.4 19.1 L12 20.9 L9.6 19.1 L6.6 19.3 L5.7 16.4 L3.3 14.6 L4.2 11.7 L3.3 8.8 L5.7 7 L6.6 4.1 L9.6 4.3 Z M10.8 14.8 L16.3 9.3 L15.3 8.3 L10.8 12.8 L8.7 10.7 L7.7 11.7 Z' },
  lupa: { modo: 'traco', largura: 2.2, d: 'M10.5 4 A6.5 6.5 0 1 0 10.51 4 Z M15.5 15.5 L21 21' },
  fechar: { modo: 'traco', largura: 2.2, d: 'M6 6 L18 18 M18 6 L6 18' },
  documento: { modo: 'traco', largura: 1.9, d: 'M6 3 H14 L19 8 V20.5 C19 20.8 18.8 21 18.5 21 H6.5 C6.2 21 6 20.8 6 20.5 Z M14 3 V8 H19' },
  imagem: { modo: 'traco', largura: 1.9, d: 'M4.5 5 H19.5 C19.8 5 20 5.2 20 5.5 V18.5 C20 18.8 19.8 19 19.5 19 H4.5 C4.2 19 4 18.8 4 18.5 V5.5 C4 5.2 4.2 5 4.5 5 Z M4.5 16.5 L9 11.5 L13 15.5 L15.5 13 L20 17.5' },
  encaminhado: { modo: 'traco', largura: 2, d: 'M12 7 L17 12 L12 17 M6 7 L11 12 L6 17' },
  pessoa: { modo: 'preenche', d: 'M12 3.5 A4.2 4.2 0 1 0 12.01 3.5 Z M3.8 20.5 C3.8 15.9 7.5 13.4 12 13.4 C16.5 13.4 20.2 15.9 20.2 20.5 Z' },
  'video-perdido': { modo: 'traco', largura: 2, d: 'M4 7 H14 C14.6 7 15 7.4 15 8 V16 C15 16.6 14.6 17 14 17 H4 C3.4 17 3 16.6 3 16 V8 C3 7.4 3.4 7 4 7 Z M15 10.5 L21 7.5 V16.5 L15 13.5 M3 3.5 L20.5 21' },
  bloqueado: { modo: 'traco', largura: 2, d: 'M12 3.5 A8.5 8.5 0 1 0 12.01 3.5 Z M6 6 L18 18' },
  menu: { modo: 'traco', largura: 2.2, d: 'M4 7 H20 M4 12 H20 M4 17 H20' },
  'caixa-entrada': { modo: 'traco', largura: 1.9, d: 'M4 13 L6.2 5.6 C6.4 5.2 6.8 5 7.2 5 H16.8 C17.2 5 17.6 5.2 17.8 5.6 L20 13 V18.5 C20 18.8 19.8 19 19.5 19 H4.5 C4.2 19 4 18.8 4 18.5 Z M4 13 H8.5 L10 15.5 H14 L15.5 13 H20' },
  'estrela-cheia': { modo: 'preenche', d: 'M12 3 L14.8 8.8 L21 9.6 L16.4 13.9 L17.6 20.2 L12 17 L6.4 20.2 L7.6 13.9 L3 9.6 L9.2 8.8 Z' },
  lapis: { modo: 'traco', largura: 1.9, d: 'M4.5 19.5 L5.4 15.4 L15.6 5.2 C16.4 4.4 17.6 4.4 18.4 5.2 L18.8 5.6 C19.6 6.4 19.6 7.6 18.8 8.4 L8.6 18.6 Z M14 6.8 L17.2 10' },
  alerta: { modo: 'traco', largura: 2, d: 'M12 3.8 L21 19.5 H3 Z M12 9.5 V14 M12 16.8 L12.01 16.8' },
  quadrado: { modo: 'traco', largura: 1.8, d: 'M6 5 H18 C18.6 5 19 5.4 19 6 V18 C19 18.6 18.6 19 18 19 H6 C5.4 19 5 18.6 5 18 V6 C5 5.4 5.4 5 6 5 Z' },
  importante: { modo: 'preenche', d: 'M3.5 6.5 H15.5 L20.5 12 L15.5 17.5 H3.5 L8 12 Z' },
  arquivar: { modo: 'traco', largura: 1.9, d: 'M4 5 H20 V9 H4 Z M5.5 9 V18.5 C5.5 18.8 5.7 19 6 19 H18 C18.3 19 18.5 18.8 18.5 18.5 V9 M10 12.5 H14' },
  impressora: { modo: 'traco', largura: 1.9, d: 'M7 9 V4 H17 V9 M7 16 H5 C4.4 16 4 15.6 4 15 V10 C4 9.4 4.4 9 5 9 H19 C19.6 9 20 9.4 20 10 V15 C20 15.6 19.6 16 19 16 H17 M7 13 H17 V20 H7 Z' },
  'responder-todos': { modo: 'traco', largura: 2, d: 'M8 6 L3 11.5 L8 17 M13 6 L7 11.5 L13 17 M7.5 11.5 H15 C18.2 11.5 20.5 13.6 20.5 18' },
  // T7: celular além do chat
  lanterna: { modo: 'preenche', d: 'M7.5 2.5 H16.5 V6.2 L14.6 9.4 V20.3 C14.6 21 14.1 21.5 13.4 21.5 H10.6 C9.9 21.5 9.4 21 9.4 20.3 V9.4 L7.5 6.2 Z M11.1 11.5 V15.5 H12.9 V11.5 Z' },
  'chamada-recebida': { modo: 'traco', largura: 2.2, d: 'M18.5 5.5 L7 17 M7 9.5 V17 H14.5' },
  'chamada-feita': { modo: 'traco', largura: 2.2, d: 'M5.5 18.5 L17 7 M9.5 7 H17 V14.5' },
  'chamada-perdida': { modo: 'traco', largura: 2.2, d: 'M3 8.5 L10.5 16 L19 7.5 M13.5 7.5 H19 V13' },
  carro: { modo: 'preenche', d: 'M6.6 5.5 C6.1 5.5 5.6 5.8 5.4 6.3 L3.9 10.6 C3.3 10.9 3 11.5 3 12.2 V16.8 C3 17.4 3.4 17.8 4 17.8 H4.8 V19.6 C4.8 20.1 5.2 20.5 5.7 20.5 H7.1 C7.6 20.5 8 20.1 8 19.6 V17.8 H16 V19.6 C16 20.1 16.4 20.5 16.9 20.5 H18.3 C18.8 20.5 19.2 20.1 19.2 19.6 V17.8 H20 C20.6 17.8 21 17.4 21 16.8 V12.2 C21 11.5 20.7 10.9 20.1 10.6 L18.6 6.3 C18.4 5.8 17.9 5.5 17.4 5.5 Z M7.3 7.4 H16.7 L17.8 10.4 H6.2 Z M6.8 12.6 A1.6 1.6 0 1 0 6.81 12.6 Z M17.2 12.6 A1.6 1.6 0 1 0 17.21 12.6 Z' },
  'a-pe': { modo: 'traco', largura: 2, d: 'M13.2 2.8 A1.7 1.7 0 1 0 13.21 2.8 Z M9.5 21 L11.8 14.8 L14.4 17 V21 M11.8 14.8 L12.8 9.6 L9.2 11 L7.6 14 M12.8 9.6 L14.9 12.6 L17.6 13.3' },
  onibus: { modo: 'preenche', d: 'M6.5 2.8 H17.5 C18.9 2.8 20 3.9 20 5.3 V16.8 C20 17.4 19.6 17.9 19 18 V19.8 C19 20.4 18.6 20.8 18 20.8 H16.8 C16.2 20.8 15.8 20.4 15.8 19.8 V18.1 H8.2 V19.8 C8.2 20.4 7.8 20.8 7.2 20.8 H6 C5.4 20.8 5 20.4 5 19.8 V18 C4.4 17.9 4 17.4 4 16.8 V5.3 C4 3.9 5.1 2.8 6.5 2.8 Z M6 6 V11.2 H18 V6 Z M7.6 12.8 A1.4 1.4 0 1 0 7.61 12.8 Z M16.4 12.8 A1.4 1.4 0 1 0 16.41 12.8 Z' },
  bicicleta: { modo: 'traco', largura: 1.8, d: 'M5.8 11.6 A3.8 3.8 0 1 0 5.81 11.6 Z M18.2 11.6 A3.8 3.8 0 1 0 18.21 11.6 Z M5.8 15.4 L9.4 8.6 H15.2 L18.2 15.4 M9.4 8.6 L12.4 15.4 L15.2 8.6 M8 6.4 H11 M15.2 8.6 L14.6 6 H17.2' },
  metro: { modo: 'preenche', d: 'M7.2 2.8 H16.8 C18.6 2.8 20 4.2 20 6 V14.8 C20 16.2 19 17.4 17.7 17.7 L19.6 21 H17.4 L15.7 18 H8.3 L6.6 21 H4.4 L6.3 17.7 C5 17.4 4 16.2 4 14.8 V6 C4 4.2 5.4 2.8 7.2 2.8 Z M6.4 5.8 V10.4 H17.6 V5.8 Z M8 12.2 A1.4 1.4 0 1 0 8.01 12.2 Z M16 12.2 A1.4 1.4 0 1 0 16.01 12.2 Z' },
  teclado: { modo: 'preenche', d: 'M6 3.3 A1.7 1.7 0 1 0 6.01 3.3 Z M12 3.3 A1.7 1.7 0 1 0 12.01 3.3 Z M18 3.3 A1.7 1.7 0 1 0 18.01 3.3 Z M6 8.3 A1.7 1.7 0 1 0 6.01 8.3 Z M12 8.3 A1.7 1.7 0 1 0 12.01 8.3 Z M18 8.3 A1.7 1.7 0 1 0 18.01 8.3 Z M6 13.3 A1.7 1.7 0 1 0 6.01 13.3 Z M12 13.3 A1.7 1.7 0 1 0 12.01 13.3 Z M18 13.3 A1.7 1.7 0 1 0 18.01 13.3 Z M12 18.3 A1.7 1.7 0 1 0 12.01 18.3 Z' },
  info: { modo: 'traco', largura: 1.8, d: 'M12 3 A9 9 0 1 0 12.01 3 Z M12 10.8 V16.8 M12 7.6 L12.01 7.6' },
  'chevron-direita': { modo: 'traco', largura: 2.2, d: 'M9 5 L16 12 L9 19' },
  'chevron-esquerda': { modo: 'traco', largura: 2.4, d: 'M15 4.5 L7.5 12 L15 19.5' },
  'check-circulo': { modo: 'preenche', d: 'M12 2.5 A9.5 9.5 0 1 0 12.01 2.5 Z M10.5 16.2 L6.4 12.1 L7.9 10.6 L10.5 13.2 L16.1 7.6 L17.6 9.1 Z' },
  copiar: { modo: 'traco', largura: 1.8, d: 'M9.2 8 H18 C18.6 8 19 8.4 19 9 V19 C19 19.6 18.6 20 18 20 H9.2 C8.6 20 8.2 19.6 8.2 19 V9 C8.2 8.4 8.6 8 9.2 8 Z M5 15.8 V5 C5 4.4 5.4 4 6 4 H15.6' },
  video: { modo: 'preenche', d: 'M4.2 6.5 H13.8 C15 6.5 16 7.5 16 8.7 V15.3 C16 16.5 15 17.5 13.8 17.5 H4.2 C3 17.5 2 16.5 2 15.3 V8.7 C2 7.5 3 6.5 4.2 6.5 Z M17 10 L22 7 V17 L17 14 Z' },
  pasta: { modo: 'traco', largura: 1.9, d: 'M3.5 6.5 C3.5 5.7 4.2 5 5 5 H9.4 L11.4 7.5 H19 C19.8 7.5 20.5 8.2 20.5 9 V17.5 C20.5 18.3 19.8 19 19 19 H5 C4.2 19 3.5 18.3 3.5 17.5 Z' },
  'nota-nova': { modo: 'traco', largura: 1.9, d: 'M11 4.5 H6 C5.2 4.5 4.5 5.2 4.5 6 V18 C4.5 18.8 5.2 19.5 6 19.5 H18 C18.8 19.5 19.5 18.8 19.5 18 V13 M10 14 L10.6 11.2 L17.8 4 C18.4 3.4 19.4 3.4 20 4 C20.6 4.6 20.6 5.6 20 6.2 L12.8 13.4 Z' },
  calendario: { modo: 'traco', largura: 1.9, d: 'M5 6 H19 C19.6 6 20 6.4 20 7 V19 C20 19.6 19.6 20 19 20 H5 C4.4 20 4 19.6 4 19 V7 C4 6.4 4.4 6 5 6 Z M4 10.5 H20 M8 3.5 V7.5 M16 3.5 V7.5' },
  grade: { modo: 'traco', largura: 1.8, d: 'M4.5 4.5 H10.5 V10.5 H4.5 Z M13.5 4.5 H19.5 V10.5 H13.5 Z M4.5 13.5 H10.5 V19.5 H4.5 Z M13.5 13.5 H19.5 V19.5 H13.5 Z' },
  escudo: { modo: 'traco', largura: 1.9, d: 'M12 3 L19.5 6 V11.5 C19.5 16 16.3 19.6 12 21 C7.7 19.6 4.5 16 4.5 11.5 V6 Z M8.8 12 L11.2 14.4 L15.6 10' },
  // T8: web, social e retrô
  recarregar: { modo: 'traco', largura: 2.1, d: 'M19 12 A7 7 0 1 1 16.9 7 M17.5 3.5 V7.5 H13.5' },
  adicionar: { modo: 'traco', largura: 2.2, d: 'M12 5 V19 M5 12 H19' },
  minimizar: { modo: 'traco', largura: 2, d: 'M5 12.5 H19' },
  maximizar: { modo: 'traco', largura: 1.9, d: 'M5.5 5.5 H18.5 V18.5 H5.5 Z' },
  'coracao-cheio': { modo: 'preenche', d: 'M12 20.5 C4.8 14.9 3 11.7 3 8.7 C3 6 5.1 4 7.6 4 C9.5 4 11.1 5 12 6.6 C12.9 5 14.5 4 16.4 4 C18.9 4 21 6 21 8.7 C21 11.7 19.2 14.9 12 20.5 Z' },
  marcador: { modo: 'traco', largura: 2, d: 'M6.5 3.5 H17.5 V20.5 L12 16.4 L6.5 20.5 Z' },
  etiqueta: { modo: 'traco', largura: 1.9, d: 'M3.5 12.6 V4.5 C3.5 3.9 3.9 3.5 4.5 3.5 H12.6 L20.5 11.4 C20.9 11.8 20.9 12.4 20.5 12.8 L12.8 20.5 C12.4 20.9 11.8 20.9 11.4 20.5 Z M8 6.6 A1.4 1.4 0 1 0 8.01 6.6 Z' },
  globo: { modo: 'traco', largura: 1.8, d: 'M12 3 A9 9 0 1 0 12.01 3 Z M3 12 H21 M12 3 C9.3 5.6 8.2 8.7 8.2 12 C8.2 15.3 9.3 18.4 12 21 C14.7 18.4 15.8 15.3 15.8 12 C15.8 8.7 14.7 5.6 12 3 Z' },
  envelope: { modo: 'traco', largura: 1.9, d: 'M4 6 H20 C20.6 6 21 6.4 21 7 V17 C21 17.6 20.6 18 20 18 H4 C3.4 18 3 17.6 3 17 V7 C3 6.4 3.4 6 4 6 Z M3.5 6.8 L12 13 L20.5 6.8' },
  citar: { modo: 'preenche', d: 'M4 17.5 V12.2 C4 8.6 5.6 6.3 9.2 5.5 L9.8 7 C8 7.7 7.2 8.8 7.1 10.6 H10 V17.5 Z M13.5 17.5 V12.2 C13.5 8.6 15.1 6.3 18.7 5.5 L19.3 7 C17.5 7.7 16.7 8.8 16.6 10.6 H19.5 V17.5 Z' },
});

export const ICONE_NOMES = Object.freeze(Object.keys(ICONES));

/** O ícone, ou lança erro com a lista (nome errado é erro de quem programa). */
export function iconeDe(nome) {
  const ic = ICONES[nome];
  if (!ic) throw new Error(`Ícone desconhecido: ${nome}. Use ${ICONE_NOMES.join(', ')}.`);
  return ic;
}
