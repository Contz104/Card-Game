/**
 * BIG TWO CLUB — GameHeader Component (src/components/game-table/game-header.js)
 * Displays match metadata, live connection status, Settings shortcut (Phase 6 Section 13), and Leave action.
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderGameHeader({ roomCode = 'LIVE', publicState, streamConnected = true }) {
  const statusLabel = publicState?.status === 'FINISHED' ? 'FINISHED' : 'IN PROGRESS';
  const connClass = streamConnected ? 'guest-status__dot--ok' : 'guest-status__dot--warn';
  const connLabel = streamConnected ? 'Live Sync' : 'Reconnecting';

  return `
    <header class="gt-header pixel-panel pixel-panel--gold">
      <div class="gt-header__left">
        <span class="pixel-badge">Malaysian Big Two</span>
        <span class="pixel-badge pixel-badge--purple">Room ${escapeHtml(roomCode)}</span>
        <span class="pixel-badge ${publicState?.status === 'FINISHED' ? 'pixel-badge--success' : 'pixel-badge--muted'}">${escapeHtml(statusLabel)}</span>
      </div>
      <div class="gt-header__right">
        <span class="gt-header__sync" title="Real-time server synchronization">
          <span class="guest-status__dot ${connClass}" aria-hidden="true"></span>
          <span class="pixel-mono">${escapeHtml(connLabel)}</span>
        </span>
        <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-open-modal="settings">Settings</button>
        <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" id="gt-btn-leave">Leave</button>
      </div>
    </header>
  `;
}
