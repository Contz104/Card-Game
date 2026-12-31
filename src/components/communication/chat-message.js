/**
 * BIG TWO CLUB — ChatMessage Component (src/components/communication/chat-message.js)
 * Safely escapes ALL user-generated text (`escapeHtml`) to prevent HTML/script injection.
 */

import { escapeHtml, formatIsoTime } from '../../utils/formatters.js';
import { getEmotePreset } from '../../services/communication/chat-service.js';
import { renderSystemNotification } from './system-notification.js';

export function renderChatMessage({ message, currentSessionId = null }) {
  if (!message) return '';
  if (message.messageType === 'system') {
    return renderSystemNotification({ message });
  }

  const isSelf = currentSessionId && message.senderSessionId === currentSessionId;
  const isAI = message.senderType === 'ai';
  const typeLabel = isAI ? 'AI' : 'Human';

  let bodyHtml = `<span class="chat-msg__text">${escapeHtml(message.messageContent)}</span>`;
  if (message.messageType === 'quick_chat') {
    bodyHtml = `<span class="chat-msg__quick">${escapeHtml(message.messageContent)}</span>`;
  } else if (message.messageType === 'emote') {
    const emote = getEmotePreset(message.emoteId);
    bodyHtml = `
      <span class="chat-msg__emote chat-emote--${escapeHtml(emote?.tone || 'gold')}">
        <span class="chat-msg__emote-sym" aria-hidden="true">${escapeHtml(emote?.symbol || '★')}</span>
        <span>${escapeHtml(emote?.label || message.messageContent)}</span>
      </span>
    `;
  }

  return `
    <li class="chat-msg ${isSelf ? 'chat-msg--self' : ''}" data-message-id="${escapeHtml(message.messageId || '')}">
      <div class="chat-msg__head">
        <span class="chat-msg__sender">
          <strong>${escapeHtml(message.senderName)}</strong>
          <span class="chat-msg__role pixel-mono">${escapeHtml(typeLabel)}</span>
        </span>
        <div class="chat-msg__meta">
          <time class="chat-msg__time pixel-mono">${escapeHtml(formatIsoTime(message.timestamp))}</time>
          ${
            !isSelf
              ? `<button type="button" class="chat-msg__mini-act" data-mute-sender="${escapeHtml(message.senderSessionId)}" title="Mute this player locally">Mute</button>
                 <button type="button" class="chat-msg__mini-act" data-report-msg="${escapeHtml(message.messageId)}" title="Report message">Flag</button>`
              : ''
          }
        </div>
      </div>
      <div class="chat-msg__body">${bodyHtml}</div>
    </li>
  `;
}
