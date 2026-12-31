/**
 * BIG TWO CLUB — SystemNotification Component (src/components/communication/system-notification.js)
 * Renders trusted server-generated system notifications distinctly from player chat messages.
 */

import { escapeHtml, formatIsoTime } from '../../utils/formatters.js';

export function renderSystemNotification({ message }) {
  return `
    <li class="chat-msg chat-msg--system" data-message-id="${escapeHtml(message.messageId || '')}" role="status">
      <span class="chat-msg__sys-tag">SYS</span>
      <span class="chat-msg__text">${escapeHtml(message.messageContent)}</span>
      <time class="chat-msg__time pixel-mono">${escapeHtml(formatIsoTime(message.timestamp))}</time>
    </li>
  `;
}
