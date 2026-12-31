/**
 * BIG TWO CLUB — CardPlayArea Component (src/components/game-table/card-play-area.js)
 */

import { renderCurrentTrickDisplay } from './current-trick-display.js';
import { renderTurnIndicator } from './turn-indicator.js';

export function renderCardPlayArea({ publicState, localSeatNumber, assetManager = null }) {
  return `
    <section class="gt-play-area" aria-label="Central card play area">
      ${renderTurnIndicator({ publicState, localSeatNumber })}
      ${renderCurrentTrickDisplay({ publicState, assetManager })}
    </section>
  `;
}
