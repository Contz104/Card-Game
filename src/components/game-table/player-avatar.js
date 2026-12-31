/**
 * BIG TWO CLUB — PlayerAvatar Component (src/components/game-table/player-avatar.js)
 * Renders pixel-art seat avatar without any permanent profile system.
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderPlayerAvatar({ seatNumber, isAI = false, aiDifficulty = null, assetManager = null }) {
  const iconUrl = assetManager?.getUrl?.(`seat${seatNumber}`) || '';
  return `
    <div class="gt-avatar ${isAI ? 'gt-avatar--ai' : ''}" aria-hidden="true">
      ${iconUrl ? `<img src="${iconUrl}" alt="" class="gt-avatar__img pixel-art" width="38" height="38" />` : `<span class="pixel-mono">S${seatNumber}</span>`}
      ${isAI ? `<span class="gt-avatar__ai-tag">${escapeHtml(aiDifficulty ? aiDifficulty.slice(0, 1) : 'A')}</span>` : ''}
    </div>
  `;
}
