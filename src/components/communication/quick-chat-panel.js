/**
 * BIG TWO CLUB — QuickChatPanel Component (src/components/communication/quick-chat-panel.js)
 */

import { QUICK_CHAT_PRESETS } from '../../services/communication/chat-service.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderQuickChatPanel({ disabled = false } = {}) {
  return `
    <div class="chat-quick-bar" role="group" aria-label="Quick Chat Messages">
      ${QUICK_CHAT_PRESETS.map(
        (q) => `
          <button
            type="button"
            class="chat-chip"
            data-quick-chat="${escapeHtml(q.id)}"
            ${disabled ? 'disabled' : ''}
          >
            ${escapeHtml(q.text)}
          </button>
        `
      ).join('')}
    </div>
  `;
}
