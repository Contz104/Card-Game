/**
 * BIG TWO CLUB — Accessible Confirmation & Notice Modal (confirmation-modal.js)
 * Keyboard Escape handling and focus restoration (never uses browser alert()).
 */

import { escapeHtml } from '../utils/formatters.js';

export class ConfirmationModal {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
    this._prevFocus = null;
    this._isOpen = false;
    this._onKeyDown = (e) => {
      if (e.key === 'Escape') this.close();
    };
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  isOpen() {
    return this._isOpen;
  }

  open({
    badge = 'Notice',
    title = 'Confirmation',
    message = '',
    confirmLabel = 'OK',
    cancelLabel = null,
    onConfirm = null,
    onCancel = null,
  } = {}) {
    if (!this._rootEl || typeof document === 'undefined') return;

    this._prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._isOpen = true;

    this._rootEl.innerHTML = `
      <div class="modal-backdrop" data-confirm-backdrop="true">
        <div class="modal-card pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
          <div class="modal-card__header">
            <div>
              <span class="pixel-badge pixel-badge--purple">${escapeHtml(badge)}</span>
              <h2 id="confirm-modal-title" class="pixel-subheading text-gold" style="margin: 8px 0 0;">${escapeHtml(title)}</h2>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-confirm-cancel="true" aria-label="Close dialog">✕</button>
          </div>
          <p class="text-muted" style="margin: 0;">${escapeHtml(message)}</p>
          <div class="modal-card__footer">
            ${cancelLabel ? `<button type="button" class="pixel-btn pixel-btn--ghost" data-confirm-cancel="true">${escapeHtml(cancelLabel)}</button>` : ''}
            <button type="button" class="pixel-btn pixel-btn--gold" data-confirm-ok="true">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;

    const doCancel = () => {
      this.close();
      if (typeof onCancel === 'function') onCancel();
    };
    const doConfirm = () => {
      this.close();
      if (typeof onConfirm === 'function') onConfirm();
    };

    this._rootEl.querySelector('[data-confirm-backdrop="true"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) doCancel();
    });
    this._rootEl.querySelectorAll('[data-confirm-cancel="true"]').forEach((btn) => btn.addEventListener('click', doCancel));
    this._rootEl.querySelector('[data-confirm-ok="true"]')?.addEventListener('click', doConfirm);
    document.addEventListener('keydown', this._onKeyDown);

    const okBtn = this._rootEl.querySelector('[data-confirm-ok="true"]');
    if (okBtn instanceof HTMLElement) okBtn.focus();
  }

  close() {
    if (!this._rootEl) return;
    this._rootEl.innerHTML = '';
    this._isOpen = false;
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this._onKeyDown);
    }
    if (this._prevFocus && typeof this._prevFocus.focus === 'function') {
      this._prevFocus.focus();
      this._prevFocus = null;
    }
  }
}
