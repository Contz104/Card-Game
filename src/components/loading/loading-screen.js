/**
 * BIG TWO CLUB — Branded Pixel-Art Loading Screen (loading-screen.js)
 * Displays actual startup progress steps (no fake percentages) and handles errors gracefully.
 */

import { escapeHtml } from '../../utils/formatters.js';

export class LoadingScreen {
  constructor({ totalSteps = 9 } = {}) {
    this._totalSteps = totalSteps;
    this._el = null;
  }

  mount(parentEl = typeof document !== 'undefined' ? document.body : null) {
    if (!parentEl || typeof document === 'undefined') return;
    if (this._el) return;

    const overlay = document.createElement('div');
    overlay.id = 'btc-loading-screen';
    overlay.className = 'loading-screen';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.innerHTML = `
      <div class="loading-screen__card">
        <img
          src="./assets/sprites/loading-card.svg"
          alt="BIG TWO CLUB pixel-art loading card"
          class="loading-screen__sprite pixel-art"
          width="72"
          height="96"
        />
        <div>
          <h1 class="pixel-heading" style="margin-bottom: 4px;">BIG TWO CLUB</h1>
          <span class="pixel-mono text-muted">STARLESS STUDIO</span>
        </div>
        <div class="loading-screen__steps" id="btc-loading-pips" aria-hidden="true">
          ${Array.from({ length: this._totalSteps })
            .map(() => '<span class="loading-screen__pip"></span>')
            .join('')}
        </div>
        <p id="btc-loading-msg" class="text-muted" style="margin: 0; font-size: 0.88rem;">
          Initializing club systems...
        </p>
        <div id="btc-loading-actions" hidden></div>
      </div>
    `;

    parentEl.appendChild(overlay);
    this._el = overlay;
  }

  updateProgress(completedCount, message) {
    if (!this._el) return;
    const pips = this._el.querySelectorAll('.loading-screen__pip');
    pips.forEach((pip, index) => {
      pip.classList.toggle('is-done', index < completedCount);
    });
    const msgEl = this._el.querySelector('#btc-loading-msg');
    if (msgEl && message) {
      msgEl.textContent = message;
    }
  }

  showError(message) {
    if (!this._el) return;
    const msgEl = this._el.querySelector('#btc-loading-msg');
    const actionsEl = this._el.querySelector('#btc-loading-actions');
    if (msgEl) {
      msgEl.className = 'text-danger';
      msgEl.textContent = message || 'Startup failed. Please reload the page.';
    }
    if (actionsEl) {
      actionsEl.hidden = false;
      actionsEl.innerHTML = `<button type="button" class="pixel-btn pixel-btn--gold" id="btc-loading-retry">${escapeHtml('Reload Page')}</button>`;
      actionsEl.querySelector('#btc-loading-retry')?.addEventListener('click', () => {
        window.location.reload();
      });
    }
  }

  hide() {
    if (!this._el) return;
    const target = this._el;
    this._el = null;
    target.classList.add('is-hidden');
    window.setTimeout(() => target.remove(), 240);
  }
}
