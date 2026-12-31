/**
 * BIG TWO CLUB — GameStatusPanel Component (src/components/game-table/game-status-panel.js)
 * Compact match telemetry bar (Trick #, Trick Leader, Pass Count, Turn Count) that never overlaps cards.
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderGameStatusPanel({ publicState }) {
  if (!publicState) return '';
  const trick = publicState.currentTrick || {};
  const leader = publicState.players?.find((p) => p.seatNumber === trick.leaderSeat);
  const passes = publicState.passStatus?.consecutivePasses ?? 0;

  return `
    <aside class="gt-status-panel" aria-label="Match status summary">
      <div class="gt-status-item">
        <span class="pixel-mono text-muted">TRICK</span>
        <strong class="text-gold">#${trick.trickNumber || 1}</strong>
      </div>
      <div class="gt-status-item">
        <span class="pixel-mono text-muted">LEADER</span>
        <strong>${escapeHtml(leader?.playerName || '—')}</strong>
      </div>
      <div class="gt-status-item">
        <span class="pixel-mono text-muted">PASSES</span>
        <strong>${passes} / 3</strong>
      </div>
      <div class="gt-status-item">
        <span class="pixel-mono text-muted">TURN</span>
        <strong>#${publicState.turnCount || 0}</strong>
      </div>
    </aside>
  `;
}
