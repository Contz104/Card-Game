/**
 * BIG TWO CLUB — MatchHistoryCard Component (src/components/history/match-history-card.js)
 */

import { escapeHtml } from '../../utils/formatters.js';
import { formatMatchDuration } from '../../services/history/match-history-service.js';
import { formatMatchDateTime } from '../results/match-summary.js';

export function renderMatchHistoryCard({ match }) {
  const isWin = match.localOutcome === 'WIN';
  const outcomeBadge =
    match.localOutcome === 'WIN'
      ? '<span class="pixel-badge pixel-badge--success">WIN</span>'
      : match.localOutcome === 'LOSS'
        ? '<span class="pixel-badge pixel-badge--muted">LOSS</span>'
        : '<span class="pixel-badge">COMPLETED</span>';

  return `
    <article class="history-card pixel-panel ${isWin ? 'pixel-panel--gold' : ''}" data-match-id="${escapeHtml(match.matchId)}">
      <div class="history-card__top">
        <div class="btc-row" style="gap: 6px;">
          ${outcomeBadge}
          <span class="pixel-badge pixel-badge--purple">${escapeHtml(match.gameModeName || 'Malaysian Big Two')}</span>
          <span class="pixel-mono text-muted">Room ${escapeHtml(match.roomCode || 'LIVE')}</span>
        </div>
        <span class="pixel-mono text-muted">${escapeHtml(formatMatchDateTime(match.completedAt))}</span>
      </div>

      <div class="history-card__body">
        <div>
          <strong class="text-gold">Winner: ${escapeHtml(match.winnerName)}</strong>
          <span class="pixel-mono text-muted" style="display: block; margin-top: 2px;">
            ${escapeHtml(match.winnerType || 'Human')} · ${escapeHtml(String(match.humanCount))} Human / ${escapeHtml(String(match.aiCount))} AI · ${escapeHtml(String(match.playerCount || 4))} Players
          </span>
        </div>

        <div class="history-card__actions">
          <span class="pixel-mono text-muted">Duration: ${escapeHtml(formatMatchDuration(match.durationMs))}</span>
          <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-open-match-detail="${escapeHtml(match.matchId)}">
            Details
          </button>
        </div>
      </div>
    </article>
  `;
}
