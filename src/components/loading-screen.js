/**
 * BIG TWO CLUB — Branded Loading Screen Component (loading-screen.js)
 * Real startup progress pips (no fake percentages) with lightweight pixel animation.
 */

export class LoadingScreen {
  constructor({ totalSteps = 5, assetManager = null } = {}) {
    this._totalSteps = totalSteps;
    this._assetManager = assetManager;
    this._el = null;
  }

  mount(parent = typeof document !== 'undefined' ? document.body : null) {
    if (!parent || typeof document === 'undefined' || this._el) return;

    const cardUrl = this._assetManager ? this._assetManager.getUrl('loadingCard') : '';
    const el = document.createElement('div');
    el.id = 'btc-loading-screen';
    el.className = 'loading-screen';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = `
      <div class="loading-screen__card">
        ${cardUrl ? `<img src="${cardUrl}" alt="BIG TWO CLUB pixel-art loading card" class="loading-screen__sprite pixel-art" width="72" height="96" />` : ''}
        <div>
          <h1 class="pixel-heading" style="margin-bottom: 4px;">BIG TWO CLUB</h1>
          <span class="pixel-mono text-muted">STARLESS STUDIO</span>
        </div>
        <div class="loading-screen__steps" aria-hidden="true">
          ${Array.from({ length: this._totalSteps }).map(() => '<span class="loading-screen__pip"></span>').join('')}
        </div>
        <p id="btc-loading-text" class="text-muted" style="margin: 0; font-size: 0.86rem;">
          Initializing BIG TWO CLUB...
        </p>
      </div>
    `;
    parent.appendChild(el);
    this._el = el;
  }

  setProgress(stepCount, message) {
    if (!this._el) return;
    this._el.querySelectorAll('.loading-screen__pip').forEach((pip, idx) => {
      pip.classList.toggle('is-done', idx < stepCount);
    });
    const text = this._el.querySelector('#btc-loading-text');
    if (text && message) text.textContent = message;
  }

  hide() {
    if (!this._el) return;
    const target = this._el;
    this._el = null;
    target.classList.add('is-hidden');
    window.setTimeout(() => target.remove(), 220);
  }
}
