/**
 * BIG TWO CLUB — CardFace Component (card-face.js)
 * Crisp, readable 2D pixel-art playing card face (Black & Gold + Mystic Purple accents).
 */

import { renderCardRank } from './card-rank.js';
import { renderCardSuit } from './card-suit.js';

export function renderCardFace({ card, assetManager = null }) {
  const isBigTwoTop = card.id === '2S';
  const cornerRank = renderCardRank({ rank: card.rank, color: card.color });
  const cornerSuit = renderCardSuit({ card, assetManager, size: 14 });
  const centerSuit = renderCardSuit({ card, assetManager, size: 28 });

  return `
    <span class="pcard__face ${isBigTwoTop ? 'pcard__face--crown' : ''}">
      <span class="pcard__corner pcard__corner--tl">
        ${cornerRank}
        ${cornerSuit}
      </span>
      <span class="pcard__center" aria-hidden="true">
        ${centerSuit}
      </span>
      <span class="pcard__corner pcard__corner--br" aria-hidden="true">
        ${cornerRank}
        ${cornerSuit}
      </span>
    </span>
  `;
}
