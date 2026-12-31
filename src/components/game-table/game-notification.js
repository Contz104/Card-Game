/**
 * BIG TWO CLUB — GameNotification Component (src/components/game-table/game-notification.js)
 * Non-blocking inline gameplay banner inside the game table.
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderGameNotification({ notification = null }) {
  if (!notification || !notification.message) {
    return `<div class="gt-banner gt-banner--idle" role="status" aria-live="polite"><span class="pixel-mono text-muted">Malaysian Big Two · Authoritative Server Sync Active</span></div>`;
  }

  const tone = notification.type === 'error'
    ? 'gt-banner--error'
    : notification.type === 'warning'
      ? 'gt-banner--warning'
      : notification.type === 'success'
        ? 'gt-banner--success'
        : 'gt-banner--info';

  return `
    <div class="gt-banner ${tone}" role="status" aria-live="polite">
      <span class="pixel-mono">${escapeHtml(notification.message)}</span>
    </div>
  `;
}
