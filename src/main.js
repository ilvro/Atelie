import './ui/styles.css';
import './ui/editor.css';
import './ui/surfaces.css';
import './ui/ambient.css';
import './ui/tutorial.css';
import './ui/controls.css';
import './ui/start.css';
import './ui/reader.css';
import './ui/export.css';
import './ui/help.css';
import { createShell } from './ui/shell.js';
import { renderHandout } from './render/handout-render.js';
import { createHandoutImages } from './data/handout-images.js';
import { createHandoutFonts } from './data/handout-fonts.js';
import { api } from './data/api.js';
import * as exchange from './data/exchange.js';
import { createEditor } from './editor/editor.js';
import { createReading } from './reading/reading.js';
import { play, getSoundSettings, setSoundSettings, matchTypingVoice, isSoundEnabled } from './ui/sound.js';
import { notify } from './ui/notify.js';
import { mountTutorials } from './tutorial/host.js';
import { iniciarMesa, registrarPista, removerPista, refDoDocumento } from './mesa.js';

const appRoot = document.getElementById('app');
if (appRoot) {
  const shell = createShell(appRoot, {
    onAction(action) {
      // Shell actions hook
    },
  });

  const badgeEl = appRoot.querySelector('#desk-storage-badge span');
  if (badgeEl) {
    badgeEl.textContent = api.mode === 'browser' ? 'Salvando neste navegador' : 'Conectado ao servidor local';
  }

  if (typeof window !== 'undefined') {
    const images = createHandoutImages({ api });
    const fonts = createHandoutFonts({ api });
    const isDiagnostics = window.location.search.includes('diagnostics');

    let reading = null;
    let mesa = null;
    const editor = createEditor(shell, {
      api,
      images,
      fonts,
      onOpenReader: (id) => reading?.open(id),
      onArchived: (handout) => mesa?.documentoSalvo(handout),
      onRemoveDocument: (id) => removerPista(id).catch(err => console.warn('[atelie] removerPista:', err)),
    });

    // Contrato da mesa (Atlas, Mesa…): atende `atelie.abrir` e avisa os documentos salvos.
    if (editor) {
      mesa = iniciarMesa({
        existe: async (id) => Boolean(await api.handouts.read(id)),
        abrir: (id) => editor.openDocumentById(id),
      });
    }

    // Ponte do assistente: em desenvolvimento e no app de desktop (fora do build do Pages).
    if ((import.meta.env.DEV || import.meta.env.VITE_PONTE === '1') && editor) {
      import('./ponte.js').then(m => m.iniciarPonte({
        editor,
        api,
        images,
        fonts,
        registrarPista,
        removerPista,
        removerDocumento: (id) => editor.deleteDocumentById(id, { notifyRemove: false }),
        definirVerso: (frontId, backDoc) => editor.setBackDocument(frontId, backDoc),
        refDoDocumento,
      }))
        .catch(err => console.warn('Ateliê: ponte do assistente indisponível', err));
    }

    reading = createReading(shell, { api, images, fonts, editor });

    shell.onAction((action) => {
      if (action === 'reader') {
        reading?.open(editor?.state?.handout?.id);
      }
    });

    const soundApi = {
      play,
      getSettings: getSoundSettings,
      setSettings: setSoundSettings,
      matchTypingVoice,
      isSoundEnabled,
    };

    const atelieApi = {
      ...shell,
      api,
      sound: soundApi,
      ...(reading ? { reading } : {}),
      ...(isDiagnostics && editor ? { editor, exchange } : {}),
      renderHandout: async (handout, { scale = 0.25, light = 'normal', at = [] } = {}) => {
        const canvas = document.createElement('canvas');
        const res = await renderHandout(canvas, handout, {
          scale,
          light,
          loadImage: src => images.load(src),
          loadFont: font => fonts.load(font),
        });
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const pixels = at.map(([x, y]) => {
          const px = Math.round(x * scale);
          const py = Math.round(y * scale);
          const data = ctx.getImageData(px, py, 1, 1).data;
          return Array.from(data);
        });
        return {
          canvas,
          pixels,
          missing: res.missing,
          warnings: res.warnings,
        };
      },
    };

    window.__atelie = Object.freeze(atelieApi);

    mountTutorials({ root: document.body, shell, editor, reading, api, diagnostics: isDiagnostics });

    // Initial polite welcome offer for sound (opt-in)
    if (typeof localStorage !== 'undefined' && !localStorage.getItem('atelie-sound-prompt')) {
      setTimeout(() => {
        try {
          if (!localStorage.getItem('atelie-sound-prompt')) {
            localStorage.setItem('atelie-sound-prompt', 'seen');
            if (!getSoundSettings().enabled) {
              notify('A bancada tem sons táteis (máquina de escrever, caneta e carimbos). Deseja ligar?', {
                tone: 'info',
                duration: 9000,
                action: {
                  label: 'Ligar sons',
                  run: () => {
                    setSoundSettings({ enabled: true });
                    play('stamp', { preview: true });
                    notify('Sons da bancada ativados!', { tone: 'ok' });
                  },
                },
              });
            }
          }
        } catch {}
      }, 1500);
    }
  }
}
