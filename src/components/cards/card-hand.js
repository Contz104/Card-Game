/**
 * BIG TWO CLUB — Responsive CardHand Component (card-hand.js)
 * Renders a sortable, multi-selectable horizontal hand for desktop and mobile browsers.
 */

import { sortCards } from '../../game-modes/big-two/cards/card-model.js';
import { renderPlayingCard } from './playing-card.js';
import { CardSelection } from './card-selection.js';

export function createCardHand({
  cards = [],
  sortBy = 'rank',
  selection = new CardSelection(),
  assetManager = null,
  onSelectionChange = null,
} = {}) {
  let currentSort = sortBy;
  let currentCards = sortCards(cards, currentSort);

  const root = document.createElement('div');
  root.className = 'card-hand-wrap';

  const render = () => {
    const selectedIds = new Set(selection.getSelectedIds());
    root.innerHTML = `
      <div class="card-hand__toolbar">
        <span class="pixel-mono text-muted">Hand: ${currentCards.length} cards · Selected: ${selectedIds.size}</span>
        <div class="btc-row" style="gap: 6px;">
          <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-sort="rank" aria-pressed="${currentSort === 'rank'}">Sort Rank</button>
          <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-sort="suit" aria-pressed="${currentSort === 'suit'}">Sort Suit</button>
          <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-clear-sel="true" ${selectedIds.size === 0 ? 'disabled' : ''}>Clear</button>
        </div>
      </div>
      <div class="card-hand" role="group" aria-label="Player card hand">
        ${currentCards
          .map((card) =>
            renderPlayingCard({
              card,
              selected: selectedIds.has(card.id),
              interactive: true,
              assetManager,
            })
          )
          .join('')}
      </div>
    `;

    root.querySelectorAll('[data-card-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selection.toggle(btn.getAttribute('data-card-id'));
        render();
        onSelectionChange?.(selection.getSelectedIds());
      });
    });

    root.querySelectorAll('[data-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentSort = btn.getAttribute('data-sort');
        currentCards = sortCards(currentCards, currentSort);
        render();
      });
    });

    root.querySelector('[data-clear-sel]')?.addEventListener('click', () => {
      selection.clear();
      render();
      onSelectionChange?.([]);
    });
  };

  render();

  return {
    element: root,
    selection,
    setCards(nextCards) {
      currentCards = sortCards(nextCards, currentSort);
      selection.clear();
      render();
    },
    getSelectedIds: () => selection.getSelectedIds(),
  };
}
