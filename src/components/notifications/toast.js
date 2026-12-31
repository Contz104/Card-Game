/**
 * BIG TWO CLUB — Accessible Toast Notification System (toast.js)
 * Supports success, error, warning, and info variants with explicit text badges
 * so meaning is never communicated by colour alone.
 */

import { generateId } from '../../utils/id-generator.js';
import { escapeHtml } from '../../utils/formatters.js';

const VARIANT_TAGS = Object.freeze({
  success: '[OK]',
  error: '[ERR]',
  warning: '[WARN]',
  info: '[INFO]',
});

export class ToastManager {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  show(message, { variant = 'info', durationMs = 3600 } = {}) {
    const safeVariant = variant in VARIANT_TAGS ? variant : 'info';
    if (!this._rootEl || typeof document === 'undefined') {
      return { id: null, variant: safeVariant, message };
    }

    const id = generateId('toast');
    const el = document.createElement('div');
    el.className = `btc-toast btc-toast--${safeVariant}`;
    el.id = id;
    el.setAttribute('role', safeVariant === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <div class="btc-toast__body">
        <span class="btc-toast__tag" aria-hidden="true">${VARIANT_TAGS[safeVariant]}</span>
        <span>${escapeHtml(message)}</span>
      </div>
      <button type="button" class="btc-toast__close" aria-label="Dismiss notification">✕</button>
    `;

    let timer = null;
    const remove = () => {
      if (timer) window.clearTimeout(timer);
      el.remove();
    };

    el.querySelector('.btc-toast__close')?.addEventListener('click', remove);
    this._rootEl.appendChild(el);
    timer = window.setTimeout(remove, durationMs);

    return { id, variant: safeVariant, message };
  }

  success(message, opts = {}) {
    return this.show(message, { ...opts, variant: 'success' });
  }

  error(message, opts = {}) {
    return this.show(message, { ...opts, variant: 'error' });
  }

  warning(message, opts = {}) {
    return this.show(message, { ...opts, variant: 'warning' });
  }

  info(message, opts = {}) {
    return this.show(message, { ...opts, variant: 'info' });
  }
}
