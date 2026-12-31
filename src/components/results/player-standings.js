/**
 * BIG TWO CLUB — PlayerStandings Component (src/components/results/player-standings.js)
 * Phase 7 Section 1: Displays honest engine-derived standings with Human/AI tags and final card status.
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderPlayerStandings({ standings = [], localSeatNumber = null, standingRuleNote = '' }) {
  return `
    <section class="pixel-panel btc-stack" aria-label="Final Player Standings">
      <div class="btc-row" style="justify-content: space-between;">
        <h2 class="pixel-subheading text-gold" style="margin: 0;">Final Standings</h2>
        <span class="pixel-mono text-muted">4 Players</span>
      </div>

      <ul class="res-standings-list">
        ${standings
          .map((s) => {
            const isLocal = localSeatNumber !== null && Number(s.seatNumber) === Number(localSeatNumber);
            const isFirst = s.isWinner || s.remainingCards === 0;
            return `
              <li class="res-standing-row ${isFirst ? 'res-standing-row--winner' : ''} ${isLocal ? 'res-standing-row--self' : ''}">
                <div class="res-standing-row__left">
                  <span class="res-rank-chip ${isFirst ? 'res-rank-chip--gold' : ''}">#${escapeHtml(String(s.placement || '-'))}</span>
                  <div>
                    <strong>${escapeHtml(s.playerName)}${isLocal ? ' (You)' : ''}</strong>
                    <div class="btc-row" style="gap: 6px; margin-top: 2px;">
                      <span class="pixel-badge ${s.isAI ? 'pixel-badge--purple' : 'pixel-badge--muted'}">
                        ${s.isAI ? `AI · ${escapeHtml(s.aiDifficulty || 'NORMAL')}` : 'Human'}
                      </span>
                      <span class="pixel-mono text-muted">Seat ${escapeHtml(String(s.seatNumber))}</span>
                    </div>
                  </div>
                </div>
                <span class="pixel-mono ${isFirst ? 'text-gold' : 'text-muted'}">
                  ${escapeHtml(s.finalStatus || (isFirst ? 'WINNER (0 cards left)' : `${s.remainingCards} cards left`))}
                </span>
              </li>
            `;
          })
          .join('')}
      </ul>

      ${
        standingRuleNote
          ? `<p class="pixel-mono text-muted" style="margin: 0; font-size: 0.72rem;">${escapeHtml(standingRuleNote)}</p>`
          : ''
      }
    </section>
  `;
}
