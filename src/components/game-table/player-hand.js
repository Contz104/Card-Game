/**
 * BIG TWO CLUB — PlayerHand Component (src/components/game-table/player-hand.js)
 * Wraps Phase 5 `createCardHand` + `CardSelection` with smart hand-diffing so real-time
 * opponent turns never wipe out the local player's currently selected cards.
 */

import { createCardHand } from '../cards/card-hand.js';
import { CardSelection } from '../cards/card-selection.js';

export function createPlayerHandPanel({
  cards = [],
  assetManager = null,
  onSelectionChange = null,
} = {}) {
  const selection = new CardSelection({ maxSelection: 5 });
  let handSignature = (cards || []).map((c) => c.id).sort().join(',');

  const handApi = createCardHand({
    cards,
    sortBy: 'rank',
    selection,
    assetManager,
    onSelectionChange,
  });

  handApi.element.classList.add('gt-player-hand');

  return {
    element: handApi.element,
    selection,
    getSelectedIds: () => selection.getSelectedIds(),
    clearSelection() {
      selection.clear();
      onSelectionChange?.([]);
    },
    syncCards(nextCards = []) {
      const nextSig = nextCards.map((c) => c.id).sort().join(',');
      if (nextSig !== handSignature) {
        handSignature = nextSig;
        handApi.setCards(nextCards);
        onSelectionChange?.(selection.getSelectedIds());
      }
    },
  };
}
