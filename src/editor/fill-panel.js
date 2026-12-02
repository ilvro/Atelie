import { escapeHTML as esc, icon as renderIcon } from '../ui/icons.js';
import { tape } from '../ui/primitives.js';
import { fillFields } from '../domain/handouts.js';
import { roteiroDaConversa, conversaDoRoteiro, validarTela, erroLegivel } from '../domain/telas/editar.js';
import { textoDoCampo, telaComCampo, campoDeImagem, chaveDoCampo } from '../domain/telas/campos.js';
import { getSampleText } from './sample-text.js';
import { play, isSoundEnabled } from '../ui/sound.js';
import { wireModal } from '../ui/modal.js';

export function createFillPanel(shell, { state, api, images } = {}) {
  const container = document.createElement('div');
  container.className = 'fill-panel-root';

  let unsubscribe = null;

  // Handle typing sounds on fill inputs via delegation so re-renders keep listening
  container.addEventListener('keydown', (e) => {
    const input = e.target.closest('.fill-field-input');
    if (!input) return;
    if (isSoundEnabled() && !e.ctrlKey && !e.metaKey && !e.altKey && !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
      const layer = state.handout?.layers?.find(l => l.id === input.dataset.fieldId);
      play('type', { font: layer?.text?.font, key: e.key });
    }
  });

  function render() {
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const isInputActive = activeEl && container.contains(activeEl) && activeEl.classList.contains('fill-field-input');
    const activeFieldId = isInputActive ? activeEl.dataset.fieldId : null;
    const activeSelectionStart = isInputActive ? activeEl.selectionStart : null;
    const activeSelectionEnd = isInputActive ? activeEl.selectionEnd : null;
    // O roteiro e o JSON de uma tela ficam como a pessoa digitou (o texto gerado dos dados pode diferir na forma).
    const activeTelaValue = isInputActive && (activeEl.classList.contains('fill-tela-input') || activeEl.classList.contains('fill-tela-campo')) ? activeEl.value : null;

    if (!state || !state.handout) {
      container.innerHTML = `
        <div class="fill-empty-state">
          <p>Nenhum documento aberto.</p>
        </div>
      `;
      return;
    }

    const doc = state.handout;
    const fields = doc.fields || [];

    if (fields.length === 0) {
      container.innerHTML = `
        <div class="fill-empty-state">
          <p class="fill-empty-title">Nenhum campo para preencher</p>
          <p class="fill-empty-hint">Este documento não tem campos marcados. Marque camadas como campos no painel de <strong>Propriedades</strong> para criar um modelo preenchível.</p>
        </div>
      `;
      return;
    }

    let fieldsHTML = '';
    for (const field of fields) {
      const layer = doc.layers.find(l => l.id === field.layerId);
      if (!layer) continue;

      const isText = layer.kind === 'text';
      const isImage = layer.kind === 'image';
      const isTela = layer.kind === 'tela' && layer.tela && !field.caminho;
      const trecho = layer.kind === 'tela' && layer.tela && field.caminho ? field.caminho : null;
      const trechoImagem = trecho && campoDeImagem(layer.tela, trecho);
      const chave = chaveDoCampo(field);

      fieldsHTML += `
        <div class="fill-field-card" data-layer-id="${esc(layer.id)}">
          <div class="fill-field-header">
            <button type="button" class="fill-field-tape-btn" data-action="highlight-layer" data-layer-id="${esc(layer.id)}" title="Destacar na página">
              <span class="at-tape fill-tape-label">${esc(field.label || layer.name)}</span>
            </button>
            <span class="fill-field-type-badge">${isText || (trecho && !trechoImagem) ? 'Texto' : isImage || trechoImagem ? 'Imagem' : isTela ? 'Tela' : layer.kind}</span>
          </div>

          <div class="fill-field-body">
      `;

      if (isText) {
        const textContent = layer.text?.content ?? '';
        const isMulti = textContent.includes('\n') || textContent.length > 60;

        fieldsHTML += `
          <div class="fill-input-wrap">
            ${isMulti
              ? `<textarea class="at-textarea fill-field-input" rows="3" data-field-id="${esc(layer.id)}">${esc(textContent)}</textarea>`
              : `<input type="text" class="at-input fill-field-input" data-field-id="${esc(layer.id)}" value="${esc(textContent)}" />`
            }
          </div>
          <div class="fill-actions-row">
            <button type="button" class="at-btn is-sm fill-sample-btn" data-field-id="${esc(layer.id)}">
              ${renderIcon('sparkle', 14)}
              <span>Preencher com exemplo</span>
            </button>
          </div>
        `;
      } else if (trecho && !trechoImagem) {
        const valor = textoDoCampo(layer.tela, trecho);
        const multi = valor.includes('\n') || valor.length > 60 || (layer.tela.tipo === 'conversa' && trecho === 'mensagens');
        fieldsHTML += `
          <div class="fill-input-wrap">
            ${multi
              ? `<textarea class="at-textarea fill-field-input fill-tela-campo" rows="${Math.min(12, Math.max(3, valor.split('\n').length + 1))}" data-field-id="${esc(chave)}">${esc(valor)}</textarea>`
              : `<input type="text" class="at-input fill-field-input fill-tela-campo" data-field-id="${esc(chave)}" value="${esc(valor)}" />`}
          </div>
          ${layer.tela.tipo === 'conversa' && trecho === 'mensagens' ? '<p class="fill-tela-dica">Uma mensagem por linha: <code>02:04 Rita: texto</code>; <code>eu</code> é quem segura o celular. <code>[áudio 0:47]</code>, <code>[foto]</code>, <code>[apagada]</code>, <code>-- aviso</code>, <code>== Ontem ==</code>.</p>' : ''}
          <p class="fill-tela-erro" role="alert" data-erro-de="${esc(chave)}" hidden></p>
        `;
      } else if (trechoImagem) {
        const src = textoDoCampo(layer.tela, trecho);
        const thumbUrl = src?.upload && api?.uploads ? api.uploads.fileURL(src.upload) : src?.library && api?.library ? api.library.previewURL(src.library) : null;
        fieldsHTML += `
          <div class="fill-image-row">
            <div class="fill-image-thumb-box">${thumbUrl ? `<img src="${esc(thumbUrl)}" class="fill-image-thumb" alt="Prévia" />` : '<div class="fill-image-thumb-empty">Sem imagem</div>'}</div>
            <div class="fill-image-actions"><button type="button" class="at-btn is-sm fill-change-image-btn" data-field-id="${esc(chave)}">Trocar imagem…</button></div>
          </div>
        `;
      } else if (isTela) {
        const conversa = layer.tela.tipo === 'conversa';
        const valor = conversa ? roteiroDaConversa(layer.tela.dados) : JSON.stringify(layer.tela.dados, null, 2);
        const linhas = Math.min(14, Math.max(4, valor.split('\n').length + 1));
        fieldsHTML += `
          <div class="fill-input-wrap">
            <textarea class="at-textarea fill-field-input fill-tela-input${conversa ? '' : ' is-json'}" rows="${linhas}" spellcheck="${conversa}" data-field-id="${esc(layer.id)}" data-tela="${conversa ? 'roteiro' : 'json'}">${esc(valor)}</textarea>
          </div>
          <p class="fill-tela-dica">${conversa
            ? 'Uma mensagem por linha: <code>02:04 Mãe: texto</code>. Use <code>eu</code> para quem segura o celular, <code>[áudio 0:47]</code>, <code>[foto]</code>, <code>[apagada]</code>, <code>[chamada perdida]</code>, <code>-- aviso do sistema</code> e <code>== Ontem ==</code> para o dia.'
            : 'Os dados da tela em JSON; valem ao sair do campo.'}</p>
          <p class="fill-tela-erro" role="alert" data-erro-de="${esc(layer.id)}" hidden></p>
          <div class="fill-actions-row">
            <button type="button" class="at-btn is-sm" data-action="tela-no-painel" data-layer-id="${esc(layer.id)}">${conversa ? 'Editar mensagem a mensagem…' : 'Abrir nas propriedades…'}</button>
          </div>
        `;
      } else if (isImage) {
        const img = layer.image;
        const srcId = img?.src?.upload || img?.src?.library || null;
        let thumbUrl = null;
        if (img?.src?.upload && api?.uploads) {
          thumbUrl = api.uploads.fileURL(srcId);
        } else if (img?.src?.library && api?.library) {
          thumbUrl = api.library.previewURL(srcId);
        }

        fieldsHTML += `
          <div class="fill-image-row">
            <div class="fill-image-thumb-box">
              ${thumbUrl
                ? `<img src="${esc(thumbUrl)}" class="fill-image-thumb" alt="Prévia" />`
                : '<div class="fill-image-thumb-empty">Sem imagem</div>'
              }
            </div>
            <div class="fill-image-actions">
              <button type="button" class="at-btn is-sm fill-change-image-btn" data-field-id="${esc(layer.id)}">
                Trocar imagem…
              </button>
            </div>
          </div>
        `;
      }

      fieldsHTML += `
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="fill-panel-inner">
        <div class="fill-panel-header">
          <span class="fill-fields-count">${fields.length} ${fields.length === 1 ? 'campo preenchível' : 'campos preenchíveis'}</span>
        </div>
        <div class="fill-fields-list">
          ${fieldsHTML}
        </div>
      </div>
    `;

    attachEvents();

    if (activeFieldId) {
      const restored = container.querySelector(`.fill-field-input[data-field-id="${activeFieldId}"]`);
      if (restored) {
        restored.focus();
        if (activeTelaValue !== null) restored.value = activeTelaValue;
        if (activeSelectionStart !== null && activeSelectionEnd !== null) {
          try { restored.setSelectionRange(activeSelectionStart, activeSelectionEnd); } catch {}
        }
      }
    }
  }

  function attachEvents() {
    // Highlight layer on tape click
    container.querySelectorAll('[data-action="highlight-layer"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const layerId = btn.dataset.layerId;
        state.select(layerId);
        // Pulse outline on stage if stage element exists
        const outline = document.querySelector('.stage-selection-outline');
        if (outline) {
          outline.classList.remove('pulse');
          void outline.offsetWidth;
          outline.classList.add('pulse');
        }
      });
    });

    container.querySelectorAll('[data-action="tela-no-painel"]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.select(btn.dataset.layerId);
        shell?.inspector?.tab?.('properties');
      });
    });

    // Telas: o roteiro da conversa vale a cada tecla (se todas as linhas fazem sentido); o JSON, ao sair do campo.
    container.querySelectorAll('.fill-tela-input').forEach(input => {
      const layerId = input.dataset.fieldId;
      const erro = container.querySelector(`[data-erro-de="${CSS.escape(layerId)}"]`);
      const mostrar = texto => { if (erro) { erro.textContent = texto; erro.hidden = !texto; } };
      const aplicar = final => {
        const layer = state.handout.layers.find(l => l.id === layerId);
        if (!layer?.tela) return;
        let dados;
        if (input.dataset.tela === 'roteiro') {
          const r = conversaDoRoteiro(input.value, layer.tela.dados);
          if (r.erros.length) { mostrar(`Linha ${r.erros[0].linha}: ${r.erros[0].motivo}.`); return; }
          dados = r.dados;
        } else {
          try { dados = JSON.parse(input.value); } catch (e) { mostrar(`JSON inválido: ${e.message}`); return; }
        }
        try { validarTela({ ...layer.tela, dados }); } catch (e) { mostrar(e.message); return; }
        mostrar('');
        if (!final && input.dataset.tela !== 'roteiro') return;
        if (JSON.stringify(dados) === JSON.stringify(layer.tela.dados)) return;
        state.edit(fillFields(state.handout, { [layerId]: dados }), { label: 'Preencher a tela', coalesce: 'fill-' + layerId });
      };
      input.addEventListener('input', () => aplicar(false));
      input.addEventListener('change', () => aplicar(true));
    });

    // Trechos de tela: validados antes de gravar; o erro aparece embaixo e o texto digitado fica.
    container.querySelectorAll('.fill-tela-campo').forEach(input => {
      const chave = input.dataset.fieldId;
      const [layerId, caminho] = chave.split('#');
      const erro = container.querySelector(`[data-erro-de="${CSS.escape(chave)}"]`);
      input.addEventListener('input', () => {
        const layer = state.handout.layers.find(l => l.id === layerId);
        if (!layer?.tela) return;
        let tela;
        try { tela = telaComCampo(layer.tela, caminho, input.value); } catch (e) {
          if (erro) { erro.textContent = e.motivo ? erroLegivel(e.caminho, e.motivo) : e.message; erro.hidden = false; }
          return;
        }
        if (erro) erro.hidden = true;
        if (JSON.stringify(tela) === JSON.stringify(layer.tela)) return;
        state.edit(fillFields(state.handout, { [chave]: input.value }), { label: 'Preencher a tela', coalesce: 'fill-' + chave });
      });
    });

    // Text inputs and textareas
    container.querySelectorAll('.fill-field-input:not(.fill-tela-input):not(.fill-tela-campo)').forEach(input => {
      input.addEventListener('input', (e) => {
        const layerId = input.dataset.fieldId;
        const val = e.target.value;
        const next = fillFields(state.handout, { [layerId]: val });
        state.edit(next, { coalesce: 'fill-' + layerId });
      });
    });

    // Sample button
    container.querySelectorAll('.fill-sample-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const layerId = btn.dataset.fieldId;
        const field = (state.handout.fields || []).find(f => f.layerId === layerId);
        const layer = state.handout.layers.find(l => l.id === layerId);
        const currentVal = layer?.text?.content || '';

        const sample = getSampleText(field?.label || layer?.name || '', currentVal);
        const input = container.querySelector(`.fill-field-input[data-field-id="${layerId}"]`);
        if (input) {
          input.value = sample;
        }
        const next = fillFields(state.handout, { [layerId]: sample });
        state.edit(next, { coalesce: 'fill-' + layerId });
      });
    });

    // Image change button
    container.querySelectorAll('.fill-change-image-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const layerId = btn.dataset.fieldId;
        openImageChooser((newSrc) => {
          if (!newSrc) return;
          const next = fillFields(state.handout, { [layerId]: newSrc });
          state.edit(next, { coalesce: 'fill-' + layerId });
          render();
        });
      });
    });
  }

  function openImageChooser(onSelect) {
    const modal = document.createElement('div');
    modal.className = 'at-modal-backdrop image-chooser-modal';
    modal.innerHTML = `
      <div class="at-modal at-card" style="width: 560px; max-width: 90vw;">
        <div class="at-modal-header">
          <h2 class="at-modal-title"><span class="at-tape">Trocar Imagem</span></h2>
          <button type="button" class="at-icon-btn modal-close-btn" aria-label="Fechar">${renderIcon('close', 16)}</button>
        </div>
        <div class="at-modal-body">
          <div class="image-chooser-tabs">
            <button type="button" class="at-chip is-active" data-tab="uploads">Imagens enviadas</button>
            <button type="button" class="at-chip" data-tab="library">Coleção da casa</button>
            <label class="at-btn is-sm is-primary chooser-upload-label" style="margin-left: auto; cursor: pointer;">
              Enviar nova imagem…
              <input type="file" accept="image/*" class="chooser-file-input" style="display: none;" />
            </label>
          </div>
          <div class="image-chooser-grid" style="min-height: 220px; max-height: 380px; overflow-y: auto; padding: 12px 0;">
            <p style="color: var(--eco-text-muted); font-size: 13px;">Carregando imagens…</p>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const close = () => { modal.remove(); dispose(); };
    const dispose = wireModal(modal, { onCancel: close, primary: '.chooser-upload-label' });
    modal.querySelector('.modal-close-btn').addEventListener('click', close);

    const grid = modal.querySelector('.image-chooser-grid');
    let currentTab = 'uploads';

    async function loadTab(tab) {
      currentTab = tab;
      grid.innerHTML = '<p style="color: var(--eco-text-muted); font-size: 13px;">Carregando imagens…</p>';

      if (tab === 'uploads') {
        try {
          const list = await api.uploads.list();
          if (list.length === 0) {
            grid.innerHTML = '<p style="color: var(--eco-text-muted); font-size: 13px;">Nenhuma imagem enviada ainda. Envie uma no botão acima.</p>';
            return;
          }
          grid.innerHTML = list.map(item => `
            <div class="chooser-item at-card" data-upload-id="${esc(item.id)}" style="display: inline-block; width: 100px; margin: 6px; cursor: pointer;">
              <img src="${esc(api.uploads.fileURL(item.id))}" style="width: 100%; height: 90px; object-fit: contain; background: #2a2634; border-radius: 4px;" alt="" />
              <div style="font-size: 10px; font-family: var(--at-font-type); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 4px;">
                ${esc(item.name || item.id)}
              </div>
            </div>
          `).join('');

          grid.querySelectorAll('[data-upload-id]').forEach(el => {
            el.addEventListener('click', () => {
              onSelect({ upload: el.dataset.uploadId });
              close();
            });
          });
        } catch (err) {
          grid.innerHTML = '<p style="color: var(--eco-danger); font-size: 13px;">Erro ao carregar imagens.</p>';
        }
      } else {
        try {
          const res = await api.library.list();
          const items = (res.items || []).filter(i => i.kind !== 'layer' && i.kind !== 'template' && i.kind !== 'font');
          if (items.length === 0) {
            grid.innerHTML = '<p style="color: var(--eco-text-muted); font-size: 13px;">Nenhum elemento encontrado.</p>';
            return;
          }
          grid.innerHTML = items.slice(0, 80).map(item => `
            <div class="chooser-item at-card" data-lib-id="${esc(item.id)}" style="display: inline-block; width: 100px; margin: 6px; cursor: pointer;">
              <img src="${esc(api.library.previewURL(item))}" style="width: 100%; height: 90px; object-fit: contain; background: #2a2634; border-radius: 4px;" alt="" />
              <div style="font-size: 10px; font-family: var(--at-font-type); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 4px;">
                ${esc(item.name)}
              </div>
            </div>
          `).join('');

          grid.querySelectorAll('[data-lib-id]').forEach(el => {
            el.addEventListener('click', () => {
              onSelect({ library: el.dataset.libId });
              close();
            });
          });
        } catch {
          grid.innerHTML = '<p style="color: var(--eco-danger); font-size: 13px;">Erro ao carregar elementos da biblioteca.</p>';
        }
      }
    }

    modal.querySelectorAll('.image-chooser-tabs [data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('.image-chooser-tabs [data-tab]').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        loadTab(btn.dataset.tab);
      });
    });

    modal.querySelector('.chooser-file-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const uploaded = await api.uploads.send(file);
        onSelect({ upload: uploaded.id });
        close();
      } catch (err) {
        shell.notify?.('Erro ao enviar imagem.', { tone: 'danger' });
      }
    });

    loadTab('uploads');
  }

  // Subscribe to state changes
  if (state && typeof state.subscribe === 'function') {
    unsubscribe = state.subscribe(() => {
      render();
    });
  }

  render();

  return {
    element: container,
    render,
    destroy() {
      if (unsubscribe) unsubscribe();
    },
  };
}

