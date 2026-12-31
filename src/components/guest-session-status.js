/**
 * BIG TWO CLUB — Guest Session Status Component (guest-session-status.js)
 * Phase 3 Section 8: Displays temporary anonymous guest state (no profile/account UI).
 */

import { escapeHtml, maskSessionId } from '../utils/formatters.js';
import { CONNECTION_STATUS, SESSION_STATES } from '../services/session/session-manager.js';

const STATE_LABELS = Object.freeze({
  [SESSION_STATES.INITIALIZING]: 'Starting Guest Session',
  [SESSION_STATES.GUEST_READY]: 'Guest Ready',
  [SESSION_STATES.ENTERING_ROOM]: 'Entering Room',
  [SESSION_STATES.IN_ROOM]: 'In Room',
  [SESSION_STATES.RECONNECTING]: 'Reconnecting',
  [SESSION_STATES.EXPIRED]: 'Session Expired',
});

export function renderGuestSessionStatus({ session, storageAvailable = true }) {
  const status = session?.sessionStatus || SESSION_STATES.INITIALIZING;
  const conn = session?.connectionStatus || CONNECTION_STATUS.OFFLINE;
  const label = conn === CONNECTION_STATUS.OFFLINE ? 'Offline' : STATE_LABELS[status] || status;
  const dotClass =
    conn === CONNECTION_STATUS.OFFLINE || status === SESSION_STATES.EXPIRED
      ? 'guest-status__dot--error'
      : status === SESSION_STATES.RECONNECTING
        ? 'guest-status__dot--warn'
        : 'guest-status__dot--ok';

  const masked = maskSessionId(session?.sessionId);
  const namePart = session?.playerName
    ? `<span class="guest-status__name" title="Temporary room display name">${escapeHtml(session.playerName)}</span>`
    : `<span class="guest-status__name text-muted">No room name set yet</span>`;

  return `
    <div class="guest-status" role="status" aria-live="polite" aria-label="Anonymous guest session status">
      <div class="guest-status__group">
        <span class="guest-status__dot ${dotClass}" aria-hidden="true"></span>
        <span class="pixel-mono text-gold">${escapeHtml(label)}</span>
        <span class="text-muted" aria-hidden="true">·</span>
        ${namePart}
      </div>
      <div class="guest-status__meta">
        <span class="pixel-mono text-muted">ID: ${escapeHtml(masked)}</span>
        ${!storageAvailable ? '<span class="pixel-badge pixel-badge--muted">Memory-Only Session</span>' : ''}
      </div>
    </div>
  `;
}
