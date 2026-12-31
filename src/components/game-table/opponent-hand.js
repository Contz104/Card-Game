/**
 * BIG TWO CLUB — OpponentHand Component (src/components/game-table/opponent-hand.js)
 * Renders ONLY face-down pixel card backs representing remaining count — never reveals opponent cards.
 */

import { renderPlayingCard } from '../cards/playing-card.js';

export function renderOpponentHand({ remainingCards = 0, assetManager = null }) {
  const count = Math.max(0, Number(remainingCards) || 0);
  const visibleBacks = Math.min(count, 6);

  if (count === 0) {
    return `<div class="gt-opp-hand gt-opp-hand--empty"><span class="pixel-mono text-gold">0 CARDS</span></div>`;
  }

  const backsHtml = Array.from({ length: visibleBacks }, () =>
    renderPlayingCard({ faceDown: true, interactive: false, size: 'sm', assetManager })
  ).join('');

  return `
    <div class="gt-opp-hand" aria-label="Opponent has ${count} hidden cards">
      <div class="gt-opp-hand__fan">${backsHtml}</div>
    </div>
  `;
}
