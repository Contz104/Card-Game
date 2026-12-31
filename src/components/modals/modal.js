/**
 * BIG TWO CLUB — Accessible Modal System (modal.js)
 * Supports info, confirm, unavailable, and settings variants with Escape key handling
 * and focus restoration for keyboard accessibility.
 */

import { escapeHtml } from '../../utils/formatters.js';

const VARIANT_BADGES = Object.freeze({
  info: 'Information',
  confirm: 'Confirmation Required',
  unavailable: 'Feature In Development',
  settings: 'Settings Update',
});

export class ModalManager {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
    this._previousFocus = null;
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
    title = 'Notice',
    bodyHtml = '',
    variant = 'info',
    confirmLabel = 'Close',
    cancelLabel = null,
    onConfirm = null,
    onCancel = null,
  } = {}) {
    if (!this._rootEl || typeof document === 'undefined') return;

    this._previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._isOpen = true;
    const badgeText = VARIANT_BADGES[variant] || VARIANT_BADGES.info;

    this._rootEl.innerHTML = `
      <div class="btc-modal-backdrop" data-modal-backdrop="true">
        <div class="btc-modal pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-labelledby="btc-modal-title">
          <div class="btc-modal__header">
            <div>
              <span class="pixel-badge ${variant === 'unavailable' ? 'pixel-badge--purple' : ''}">${escapeHtml(badgeText)}</span>
              <h2 id="btc-modal-title" class="pixel-subheading text-gold" style="margin: 8px 0 0;">${escapeHtml(title)}</h2>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-modal-cancel="true" aria-label="Close dialog">✕</button>
          </div>
          <div class="btc-modal__body">${bodyHtml}</div>
          <div class="btc-modal__footer">
            ${
              cancelLabel
                ? `<button type="button" class="pixel-btn pixel-btn--ghost" data-modal-cancel="true">${escapeHtml(cancelLabel)}</button>`
                : ''
            }
            <button type="button" class="pixel-btn pixel-btn--gold" data-modal-confirm="true">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;

    const handleCancel = () => {
      this.close();
      if (typeof onCancel === 'function') onCancel();
    };

    const handleConfirm = () => {
      this.close();
      if (typeof onConfirm === 'function') onConfirm();
    };

    this._rootEl.querySelector('[data-modal-backdrop="true"]')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) handleCancel();
    });
    this._rootEl.querySelectorAll('[data-modal-cancel="true"]').forEach((btn) => {
      btn.addEventListener('click', handleCancel);
    });
    this._rootEl.querySelector('[data-modal-confirm="true"]')?.addEventListener('click', handleConfirm);

    document.addEventListener('keydown', this._onKeyDown);
    const focusTarget = this._rootEl.querySelector('[data-modal-confirm="true"]');
    if (focusTarget instanceof HTMLElement) {
      focusTarget.focus();
    }
  }

  openUnavailable({ title = 'Coming in a Later Phase', message }) {
    this.open({
      variant: 'unavailable',
      title,
      bodyHtml: `<p class="text-muted" style="margin: 0;">${escapeHtml(message)}</p>`,
      confirmLabel: 'Understood',
    });
  }

  openConfirm({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm }) {
    this.open({
      variant: 'confirm',
      title,
      bodyHtml: `<p class="text-muted" style="margin: 0;">${escapeHtml(message)}</p>`,
      confirmLabel,
      cancelLabel,
      onConfirm,
    });
  }

  close() {
    if (!this._rootEl) return;
    this._rootEl.innerHTML = '';
    this._isOpen = false;
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', this._onKeyDown);
    }
    if (this._previousFocus && typeof this._previousFocus.focus === 'function') {
      this._previousFocus.focus();
      this._previousFocus = null;
    }
  }
}
