/**
 * BIG TWO CLUB — CurrentTrickDisplay Component (src/components/game-table/current-trick-display.js)
 * Renders the publicly played combination on the table using Phase 5 `renderCardCollection`.
 */

import { renderCardCollection } from '../cards/card-collection.js';
import { formatCombinationLabel } from '../../services/game/game-service.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderCurrentTrickDisplay({ publicState, assetManager = null }) {
  const trick = publicState?.currentTrick;
  const activeCombo = trick?.currentCombination || null;
  const lastSeat = trick?.lastPlayedBySeat || null;
  const lastPlayer = lastSeat ? publicState?.players?.find((p) => p.seatNumber === lastSeat) : null;
  const passedSeats = publicState?.passStatus?.passedSeats || [];
  const passedNames = passedSeats
    .map((s) => publicState?.players?.find((p) => p.seatNumber === s)?.playerName || `Seat ${s}`);

  if (!activeCombo) {
    const leader = publicState?.players?.find((p) => p.seatNumber === trick?.leaderSeat);
    return `
      <div class="gt-trick gt-trick--fresh" aria-label="Fresh trick area">
        <span class="pixel-badge pixel-badge--purple">Trick #${trick?.trickNumber || 1}</span>
        <p class="gt-trick__empty-title">
          ${trick?.isOpeningPlay ? 'Opening Trick — Must Include 3♦' : `New Trick — ${escapeHtml(leader?.playerName || 'Leader')} Leads`}
        </p>
        <p class="pixel-mono text-muted" style="margin: 0;">Play any valid Single, Pair, Three of a Kind, or 5-Card Combination</p>
      </div>
    `;
  }

  return `
    <div class="gt-trick" aria-label="Current trick combination">
      <div class="gt-trick__header">
        <span class="pixel-badge">Trick #${trick.trickNumber}</span>
        <span class="pixel-badge pixel-badge--purple">${escapeHtml(formatCombinationLabel(activeCombo.type))}</span>
        <span class="pixel-mono text-gold">Played by ${escapeHtml(lastPlayer?.playerName || `Seat ${lastSeat}`)}</span>
      </div>
      <div class="gt-trick__cards">
        ${renderCardCollection({
          cards: activeCombo.cardIds || activeCombo.cards || [],
          size: 'md',
          assetManager,
          emptyText: 'Table clear',
        })}
      </div>
      ${
        passedNames.length > 0
          ? `<div class="gt-trick__passes pixel-mono text-muted">Passed (${passedNames.length}/3): ${escapeHtml(passedNames.join(', '))}</div>`
          : ''
      }
    </div>
  `;
}
