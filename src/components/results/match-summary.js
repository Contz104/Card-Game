/**
 * BIG TWO CLUB — MatchSummary Component (src/components/results/match-summary.js)
 * Phase 7 Section 1: Duration, cards played, match date/time, room code, game mode, human & AI counts.
 */

import { escapeHtml } from '../../utils/formatters.js';
import { formatMatchDuration } from '../../services/history/match-history-service.js';

export function formatMatchDateTime(timestamp) {
  if (!timestamp) return '—';
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(timestamp).toISOString();
  }
}

export function renderMatchSummary({ result }) {
  if (!result) return '';
  return `
    <section class="pixel-panel btc-stack" aria-label="Match Summary">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Match Summary</h2>
      <div class="res-summary-grid">
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">GAME MODE</span>
          <strong>${escapeHtml(result.gameModeName || 'Malaysian Big Two')}</strong>
        </div>
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">ROOM / REF</span>
          <strong class="text-gold">${escapeHtml(result.roomCode || 'LIVE')}</strong>
        </div>
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">DURATION</span>
          <strong>${escapeHtml(formatMatchDuration(result.durationMs))}</strong>
        </div>
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">CARDS PLAYED</span>
          <strong>${escapeHtml(String(result.totalCardsPlayed ?? 0))}</strong>
        </div>
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">HUMAN PLAYERS</span>
          <strong>${escapeHtml(String(result.humanCount ?? 0))}</strong>
        </div>
        <div class="res-summary-card">
          <span class="pixel-mono text-muted">AI PLAYERS</span>
          <strong>${escapeHtml(String(result.aiCount ?? 0))}</strong>
        </div>
        <div class="res-summary-card res-summary-card--wide">
          <span class="pixel-mono text-muted">COMPLETED AT</span>
          <strong>${escapeHtml(formatMatchDateTime(result.completedAt))}</strong>
        </div>
      </div>
    </section>
  `;
}
