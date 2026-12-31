/**
 * BIG TWO CLUB — TurnIndicator Component (src/components/game-table/turn-indicator.js)
 */

import { escapeHtml } from '../../utils/formatters.js';
import { GAME_STATES } from '../../game-modes/big-two/engine/game-state-manager.js';

export function renderTurnIndicator({ publicState, localSeatNumber }) {
  if (!publicState) return '';

  if (publicState.status === GAME_STATES.FINISHED) {
    return `
      <div class="gt-turn-indicator gt-turn-indicator--finished" role="status">
        <span class="pixel-badge">MATCH FINISHED</span>
        <strong>${escapeHtml(publicState.winner?.playerName || 'Winner')} wins!</strong>
      </div>
    `;
  }

  const currentSeat = publicState.currentTurnSeat;
  const activePlayer = publicState.players?.find((p) => p.seatNumber === currentSeat);
  const isLocalTurn = currentSeat === localSeatNumber;
  const isOpening = Boolean(publicState.currentTrick?.isOpeningPlay);
  const isAIThinking = Boolean(activePlayer?.isAI && publicState.aiThinkingSeat === currentSeat);

  let headline = activePlayer ? `${activePlayer.playerName}'s Turn` : 'Waiting...';
  let subline = isOpening ? 'Opening play must include 3♦' : 'Beat the active combination or pass';

  if (isLocalTurn) {
    headline = '★ YOUR TURN ★';
    subline = isOpening
      ? 'You hold 3♦ — select a valid combination containing 3♦.'
      : publicState.currentTrick?.currentCombination
        ? 'Play a stronger combination or press Pass.'
        : 'You lead this trick! Play any valid combination.';
  } else if (isAIThinking) {
    const aiLabel = /\(AI\)\s*$/i.test(activePlayer.playerName)
      ? activePlayer.playerName
      : `${activePlayer.playerName} (AI)`;
    headline = `${aiLabel} is thinking...`;
    subline = `Difficulty: ${activePlayer.aiDifficulty || 'NORMAL'}`;
  } else if (activePlayer && !activePlayer.isAI && activePlayer.connectionStatus === 'disconnected') {
    headline = `${activePlayer.playerName} (Disconnected)`;
    subline = 'Waiting for player to reconnect...';
  }

  return `
    <div class="gt-turn-indicator ${isLocalTurn ? 'gt-turn-indicator--mine' : ''}" role="status" aria-live="polite">
      <strong class="gt-turn-indicator__title">${escapeHtml(headline)}</strong>
      <span class="gt-turn-indicator__sub pixel-mono">${escapeHtml(subline)}</span>
    </div>
  `;
}
