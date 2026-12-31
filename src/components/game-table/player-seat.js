/**
 * BIG TWO CLUB — PlayerSeat Component (src/components/game-table/player-seat.js)
 * Renders an opponent or local seat around the table with avatar, type badge (Human/AI),
 * connection status, remaining card counter, pass status, turn highlight, and last action.
 */

import { escapeHtml } from '../../utils/formatters.js';
import { formatCombinationLabel } from '../../services/game/game-service.js';
import { renderPlayerAvatar } from './player-avatar.js';
import { renderPlayerCardCounter } from './player-card-counter.js';
import { renderPassIndicator } from './pass-indicator.js';
import { renderOpponentHand } from './opponent-hand.js';

function formatLastAction(lastAction) {
  if (!lastAction) return 'Waiting';
  if (lastAction.type === 'pass') return 'Passed';
  if (lastAction.type === 'play') {
    return `Played ${formatCombinationLabel(lastAction.combinationType)}`;
  }
  return 'Ready';
}

export function renderPlayerSeat({
  player,
  positionClass = 'gt-seat--top',
  isCurrentTurn = false,
  hasPassed = false,
  isLeader = false,
  isLocal = false,
  assetManager = null,
}) {
  if (!player) return '';

  const isAI = Boolean(player.isAI);
  const isOnline = isAI || player.connectionStatus === 'online';
  const connDot = isOnline ? 'guest-status__dot--ok' : 'guest-status__dot--error';
  const connText = isAI ? 'AI' : isOnline ? 'Online' : 'Offline';

  return `
    <article
      class="gt-seat ${positionClass} ${isCurrentTurn ? 'gt-seat--active' : ''} ${hasPassed ? 'gt-seat--passed' : ''} ${!isOnline ? 'gt-seat--offline' : ''}"
      data-seat-number="${player.seatNumber}"
      aria-label="Seat ${player.seatNumber}: ${escapeHtml(player.playerName)}, ${player.remainingCards} cards remaining"
    >
      <div class="gt-seat__top">
        <div class="gt-seat__meta">
          <span class="pixel-badge ${isAI ? 'pixel-badge--purple' : ''}">
            ${isAI ? `AI · ${escapeHtml(player.aiDifficulty || 'NORMAL')}` : `Seat ${player.seatNumber}${isLocal ? ' · YOU' : ''}`}
          </span>
          ${isLeader ? '<span class="pixel-badge">LEAD</span>' : ''}
          ${renderPassIndicator({ passed: hasPassed })}
        </div>
        <span class="gt-seat__conn">
          <span class="guest-status__dot ${connDot}" aria-hidden="true"></span>
          <span class="pixel-mono">${escapeHtml(connText)}</span>
        </span>
      </div>

      <div class="gt-seat__body">
        ${renderPlayerAvatar({
          seatNumber: player.seatNumber,
          isAI,
          aiDifficulty: player.aiDifficulty,
          assetManager,
        })}
        <div class="gt-seat__info">
          <strong class="gt-seat__name">${escapeHtml(player.playerName)}</strong>
          <span class="gt-seat__action pixel-mono text-muted">
            ${player.isThinking ? 'Thinking...' : escapeHtml(formatLastAction(player.lastAction))}
          </span>
        </div>
        ${renderPlayerCardCounter({ count: player.remainingCards })}
      </div>

      ${!isLocal ? renderOpponentHand({ remainingCards: player.remainingCards, assetManager }) : ''}
    </article>
  `;
}
