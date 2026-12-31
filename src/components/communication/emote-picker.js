/**
 * BIG TWO CLUB — EmotePicker Component (src/components/communication/emote-picker.js)
 * Original non-offensive pixel-art emotes (no custom image uploads).
 */

import { PIXEL_EMOTE_PRESETS } from '../../services/communication/chat-service.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderEmotePicker({ disabled = false } = {}) {
  return `
    <div class="chat-emote-bar" role="group" aria-label="Pixel Art Emotes">
      ${PIXEL_EMOTE_PRESETS.map(
        (em) => `
          <button
            type="button"
            class="chat-emote-btn chat-emote--${escapeHtml(em.tone)}"
            data-send-emote="${escapeHtml(em.id)}"
            title="${escapeHtml(em.label)}"
            aria-label="Send ${escapeHtml(em.label)} emote"
            ${disabled ? 'disabled' : ''}
          >
            <span aria-hidden="true">${escapeHtml(em.symbol)}</span>
            <span class="chat-emote-btn__lbl">${escapeHtml(em.label)}</span>
          </button>
        `
      ).join('')}
    </div>
  `;
}
