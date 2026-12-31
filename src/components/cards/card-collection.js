/**
 * BIG TWO CLUB — CardCollection & AI Indicator Components (card-collection.js)
 * Renders card groups (e.g. played combination preview) and AI player / difficulty badges.
 */

import { renderPlayingCard } from './playing-card.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderCardCollection({ cards = [], faceDown = false, size = 'sm', assetManager = null, emptyText = 'No cards' }) {
  if (!cards || cards.length === 0) {
    return `<div class="card-collection card-collection--empty"><span class="pixel-mono text-muted">${escapeHtml(emptyText)}</span></div>`;
  }

  return `
    <div class="card-collection" role="group" aria-label="Card collection (${cards.length} cards)">
      ${cards
        .map((card) =>
          renderPlayingCard({
            card,
            faceDown,
            interactive: false,
            size,
            assetManager,
          })
        )
        .join('')}
    </div>
  `;
}

export function renderAIPlayerBadge({ playerName, aiDifficulty = 'NORMAL', aiPersonality = 'Shadow' }) {
  return `
    <span class="ai-indicator" title="AI Opponent (${escapeHtml(aiDifficulty)} · ${escapeHtml(aiPersonality)})">
      <span class="pixel-badge pixel-badge--purple">AI · ${escapeHtml(aiDifficulty)}</span>
      <span class="pixel-mono">${escapeHtml(playerName)}</span>
    </span>
  `;
}
