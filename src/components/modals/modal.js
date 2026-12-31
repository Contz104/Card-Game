/**
 * BIG TWO CLUB — Accessible Modal Component Foundation (modal.js)
 */

import { escapeHtml } from '../../utils/formatters.js';

export class ModalManager {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
    this._onKeyDown = (e) => {
      if (e.key === 'Escape') this.close();
    };
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  open({ title, bodyHtml = '', confirmLabel = 'Close' } = {}) {
    if (!this._rootEl || typeof document === 'undefined') return;

    this._rootEl.innerHTML = `
      <div class="btc-modal-backdrop" data-modal-close="true">
        <div class="btc-modal pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
          <div class="btc-modal__header">
            <h2 class="pixel-subheading text-gold" style="margin: 0;">${escapeHtml(title)}</h2>
            <button type="button" class="pixel-btn pixel-btn--ghost btc-modal__close" data-modal-close="true" aria-label="Close modal">✕</button>
          </div>
          <div class="btc-modal__body">${bodyHtml}</div>
          <div class="btc-modal__footer">
            <button type="button" class="pixel-btn pixel-btn--gold" data-modal-close="true">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;

    this._rootEl.querySelectorAll('[data-modal-close="true"]').forEach((node) => {
      node.addEventListener('click', (event) => {
        if (event.target === node) this.close();
      });
    });

    document.addEventListener('keydown', this._onKeyDown);
  }

  close() {
    if (!this._rootEl) return;
    this._rootEl.innerHTML = '';
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this._onKeyDown);
    }
  }
}
