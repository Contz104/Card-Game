/**
 * BIG TWO CLUB — WinnerDisplay Component (src/components/results/winner-display.js)
 * Phase 7 Section 1: Clear 2D pixel-art winner presentation with Human/AI indicator & local placement.
 */

import { escapeHtml } from '../../utils/formatters.js';

function formatOrdinal(n) {
  if (!n) return '—';
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function renderWinnerDisplay({ result, localOutcome = null, localPlacement = null }) {
  const winner = result?.winner || {};
  const winnerName = winner.playerName || result?.winnerName || 'Winner';
  const isAI = Boolean(winner.isAI || result?.winnerType === 'AI');
  const winnerTypeLabel = isAI ? `AI · ${winner.aiDifficulty || 'BOT'}` : 'Human Player';
  const outcomeBadge =
    localOutcome === 'WIN'
      ? '<span class="pixel-badge pixel-badge--success">★ VICTORY</span>'
      : localOutcome === 'LOSS'
        ? '<span class="pixel-badge pixel-badge--purple">MATCH COMPLETE</span>'
        : '<span class="pixel-badge">MATCH COMPLETE</span>';

  return `
    <section class="res-winner pixel-panel pixel-panel--gold" aria-label="Match Winner">
      <div class="btc-row" style="justify-content: center; gap: 8px;">
        <span class="pixel-badge">BIG TWO CLUB</span>
        ${outcomeBadge}
      </div>

      <div class="res-trophy" aria-hidden="true">♛</div>

      <h1 class="pixel-heading text-gold" style="margin: 0;">
        ${escapeHtml(winnerName)} Wins!
      </h1>

      <div class="btc-row" style="justify-content: center; gap: 8px;">
        <span class="pixel-badge ${isAI ? 'pixel-badge--purple' : ''}">${escapeHtml(winnerTypeLabel)}</span>
        ${
          localPlacement
            ? `<span class="pixel-badge pixel-badge--muted">Your Placement: ${escapeHtml(formatOrdinal(localPlacement))}</span>`
            : ''
        }
      </div>

      <p class="text-muted" style="margin: 0;">
        ${escapeHtml(winnerName)} emptied all 13 cards first in ${escapeHtml(result?.gameModeName || 'Malaysian Big Two (Dai Di)')}.
      </p>
    </section>
  `;
}
