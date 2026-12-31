/**
 * BIG TWO CLUB — ChatInput Component (src/components/communication/chat-input.js)
 */

export function renderChatInput({ maxLength = 160, disabled = false } = {}) {
  return `
    <form class="chat-form" id="chat-send-form" novalidate>
      <label class="sr-only" for="chat-text-input">Room chat message</label>
      <input
        type="text"
        id="chat-text-input"
        class="pixel-input chat-form__input"
        placeholder="Say something to the room..."
        maxlength="${maxLength}"
        autocomplete="off"
        ${disabled ? 'disabled' : ''}
      />
      <button type="submit" class="pixel-btn pixel-btn--gold chat-form__send" ${disabled ? 'disabled' : ''}>
        Send
      </button>
    </form>
  `;
}
