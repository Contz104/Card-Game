/**
 * BIG TWO CLUB — Session Error Message Component (session-error-message.js)
 * Phase 3 Sections 8 & 10: Friendly error banner with optional Retry action.
 */

import { escapeHtml } from '../utils/formatters.js';

export function createSessionErrorMessage({ title = 'Session Notice', message, retryLabel = null, onRetry = null } = {}) {
  const el = document.createElement('div');
  el.className = 'session-banner session-banner--error';
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="session-banner__content">
      <span class="pixel-badge" style="border-color: var(--btc-error); color: var(--btc-error);">[ERR] ${escapeHtml(title)}</span>
      <p style="margin: 6px 0 0; font-size: 0.86rem;">${escapeHtml(message)}</p>
    </div>
    ${
      retryLabel && typeof onRetry === 'function'
        ? `<button type="button" class="pixel-btn pixel-btn--ghost" data-session-retry="true">${escapeHtml(retryLabel)}</button>`
        : ''
    }
  `;

  if (typeof onRetry === 'function') {
    el.querySelector('[data-session-retry="true"]')?.addEventListener('click', () => onRetry());
  }

  return el;
}
