/**
 * BIG TWO CLUB — Notification Manager (notification-manager.js)
 * Reusable non-blocking notification system with semantic badges.
 */

import { generateId } from '../utils/id-generator.js';
import { escapeHtml } from '../utils/formatters.js';

const TAGS = Object.freeze({
  info: '[INFO]',
  success: '[OK]',
  warning: '[WARN]',
  error: '[ERR]',
});

export class NotificationManager {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  notify(message, { variant = 'info', durationMs = 3500 } = {}) {
    const safeVariant = variant in TAGS ? variant : 'info';
    if (!this._rootEl || typeof document === 'undefined') {
      return { id: null, variant: safeVariant, message };
    }

    const id = generateId('ntf');
    const el = document.createElement('div');
    el.id = id;
    el.className = `btc-notice btc-notice--${safeVariant}`;
    el.setAttribute('role', safeVariant === 'error' ? 'alert' : 'status');
    el.innerHTML = `
      <span class="btc-notice__tag" aria-hidden="true">${TAGS[safeVariant]}</span>
      <span>${escapeHtml(message)}</span>
      <button type="button" class="btc-notice__close" aria-label="Dismiss notification">✕</button>
    `;

    let timer = null;
    const dismiss = () => {
      if (timer) window.clearTimeout(timer);
      el.remove();
    };

    el.querySelector('.btc-notice__close')?.addEventListener('click', dismiss);
    this._rootEl.appendChild(el);
    timer = window.setTimeout(dismiss, durationMs);
    return { id, variant: safeVariant, message };
  }

  info(msg, opts) { return this.notify(msg, { ...opts, variant: 'info' }); }
  success(msg, opts) { return this.notify(msg, { ...opts, variant: 'success' }); }
  warning(msg, opts) { return this.notify(msg, { ...opts, variant: 'warning' }); }
  error(msg, opts) { return this.notify(msg, { ...opts, variant: 'error' }); }
}

export { NotificationManager as NotificationToast };
