/**
 * BIG TWO CLUB — PlayingCard Component (playing-card.js)
 * Supports face-up / face-down, selection elevation, disabled state, keyboard & touch interaction.
 */

import { resolveCard } from '../../game-modes/big-two/cards/card-model.js';
import { escapeHtml } from '../../utils/formatters.js';
import { renderCardFace } from './card-face.js';
import { renderCardBack } from './card-back.js';

export function renderPlayingCard({
  card,
  faceDown = false,
  selected = false,
  disabled = false,
  interactive = true,
  size = 'md', // 'sm' | 'md' | 'lg'
  assetManager = null,
}) {
  const resolved = faceDown ? null : resolveCard(card);
  const label = faceDown ? 'Hidden card' : resolved?.displayName || 'Card';
  const classes = [
    'pcard',
    `pcard--${size}`,
    faceDown ? 'pcard--down' : 'pcard--up',
    selected ? 'is-selected' : '',
    disabled ? 'is-disabled' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const inner = faceDown || !resolved
    ? renderCardBack({ assetManager })
    : renderCardFace({ card: resolved, assetManager });

  if (!interactive || faceDown) {
    return `<div class="${classes}" role="img" aria-label="${escapeHtml(label)}" data-card-id="${escapeHtml(resolved?.id || '')}">${inner}</div>`;
  }

  return `
    <button
      type="button"
      class="${classes}"
      data-card-id="${escapeHtml(resolved.id)}"
      aria-label="${escapeHtml(label)}"
      aria-pressed="${selected ? 'true' : 'false'}"
      ${disabled ? 'disabled' : ''}
    >
      ${inner}
    </button>
  `;
}
