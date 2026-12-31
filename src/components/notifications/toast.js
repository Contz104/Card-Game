/**
 * BIG TWO CLUB — Toast Notification Component (toast.js)
 */

import { generateId } from '../../utils/id-generator.js';

export class ToastManager {
  constructor({ rootEl = null } = {}) {
    this._rootEl = rootEl;
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  show(message, { variant = 'info', durationMs = 3500 } = {}) {
    if (!this._rootEl || typeof document === 'undefined') return null;

    const id = generateId('toast');
    const el = document.createElement('div');
    el.className = `btc-toast btc-toast--${variant}`;
    el.id = id;
    el.setAttribute('role', 'status');
    el.textContent = message;

    this._rootEl.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, durationMs);

    return id;
  }
}
