/**
 * BIG TWO CLUB — MatchDetailsModal Component (src/components/history/match-details-modal.js)
 * Phase 7 Section 4: Displays detailed completed match metadata & standings without any private hands.
 */

import { escapeHtml } from '../../utils/formatters.js';
import { formatMatchDuration, buildShareableMatchSummary } from '../../services/history/match-history-service.js';
import { formatMatchDateTime } from '../results/match-summary.js';

export class MatchDetailsModal {
  constructor({ notifications = null } = {}) {
    this._notifications = notifications;
    this._mountEl = null;
    this._overlay = null;
    this._onKeyDown = (e) => {
      if (e.key === 'Escape') this.close();
    };
  }

  attach(mountEl) {
    this._mountEl = mountEl;
  }

  open(match) {
    if (!this._mountEl || !match) return;
    this.close();

    const overlay = document.createElement('div');
    overlay.className = 'modal-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Completed Match Details');

    overlay.innerHTML = `
      <div class="modal-card pixel-panel pixel-panel--gold btc-stack">
        <div class="btc-row" style="justify-content: space-between;">
          <div class="btc-row" style="gap: 8px;">
            <span class="pixel-badge">Match Details</span>
            <span class="pixel-badge pixel-badge--purple">Room ${escapeHtml(match.roomCode || 'LIVE')}</span>
          </div>
          <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-close-detail aria-label="Close details">✕</button>
        </div>

        <div>
          <h2 class="pixel-subheading text-gold" style="margin: 0;">Winner: ${escapeHtml(match.winnerName)} (${escapeHtml(match.winnerType || 'Human')})</h2>
          <p class="pixel-mono text-muted" style="margin: 4px 0 0;">
            ${escapeHtml(match.gameModeName || 'Malaysian Big Two')} · ${escapeHtml(formatMatchDateTime(match.completedAt))} · ${escapeHtml(formatMatchDuration(match.durationMs))}
          </p>
        </div>

        <ul class="spec-list">
          ${(match.standings || match.playerSummaries || [])
            .map(
              (p) => `
                <li class="spec-list__item">
                  <span>
                    #${escapeHtml(String(p.placement || '-'))} ${escapeHtml(p.playerName)}
                    <span class="pixel-mono text-muted">(${p.isAI ? `AI · ${escapeHtml(p.aiDifficulty || 'NORMAL')}` : 'Human'})</span>
                  </span>
                  <span class="pixel-mono ${p.remainingCards === 0 ? 'text-gold' : 'text-muted'}">
                    ${escapeHtml(p.finalStatus || (p.remainingCards === 0 ? 'WINNER' : `${p.remainingCards} cards left`))}
                  </span>
                </li>
              `
            )
            .join('')}
        </ul>

        <div class="spec-list">
          <div class="spec-list__item">
            <span class="text-muted">Configuration</span>
            <span class="pixel-mono">${escapeHtml(String(match.humanCount))} Human · ${escapeHtml(String(match.aiCount))} AI · ${escapeHtml(String(match.totalCardsPlayed ?? 0))} Cards Played</span>
          </div>
          <div class="spec-list__item">
            <span class="text-muted">Match ID</span>
            <span class="pixel-mono">${escapeHtml(match.matchId)}</span>
          </div>
        </div>

        <div class="btc-row" style="justify-content: flex-end;">
          <button type="button" class="pixel-btn pixel-btn--gold" data-copy-detail>Copy Summary</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-close-detail>Close</button>
        </div>
      </div>
    `;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close-detail]')) {
        this.close();
      }
    });

    overlay.querySelector('[data-copy-detail]')?.addEventListener('click', async () => {
      const text = buildShareableMatchSummary(match);
      try {
        await navigator.clipboard.writeText(text);
        this._notifications?.success('Match summary copied!');
      } catch {
        this._notifications?.info(text);
      }
    });

    this._mountEl.appendChild(overlay);
    this._overlay = overlay;
    document.addEventListener('keydown', this._onKeyDown);
  }

  close() {
    if (this._overlay) {
      this._overlay.remove();
      this._overlay = null;
    }
    document.removeEventListener('keydown', this._onKeyDown);
  }
}
