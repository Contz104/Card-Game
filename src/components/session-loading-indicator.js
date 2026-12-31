/**
 * BIG TWO CLUB — Session Loading Indicator Component (session-loading-indicator.js)
 * Phase 3 Section 8: Lightweight pixel-art inline loading indicator.
 */

import { escapeHtml } from '../utils/formatters.js';

export function renderSessionLoadingIndicator({ message = 'Checking guest session...' } = {}) {
  return `
    <div class="session-loader" role="status" aria-live="polite">
      <span class="session-loader__pips" aria-hidden="true">
        <span class="session-loader__pip"></span>
        <span class="session-loader__pip"></span>
        <span class="session-loader__pip"></span>
      </span>
      <span class="pixel-mono text-gold">${escapeHtml(message)}</span>
    </div>
  `;
}
