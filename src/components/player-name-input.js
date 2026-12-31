/**
 * BIG TWO CLUB — Reusable Temporary Player Name Input Component (player-name-input.js)
 * Phase 2 Section 8: Reusable in CreateRoomModal & JoinRoomModal.
 * Temporary room display name ONLY (not a permanent account/profile).
 */

import { PLAYER_NAME_MAX, PLAYER_NAME_MIN, validatePlayerName } from '../utils/validators.js';
import { escapeHtml } from '../utils/formatters.js';

export function createPlayerNameInput({ idPrefix = 'player-name', initialValue = '', showPreview = true } = {}) {
  const inputId = `${idPrefix}-input`;
  const errorId = `${idPrefix}-error`;
  const counterId = `${idPrefix}-counter`;
  const previewId = `${idPrefix}-preview`;

  const wrapper = document.createElement('div');
  wrapper.className = 'btc-field';
  wrapper.innerHTML = `
    <div class="btc-field__header">
      <label class="btc-field__label" for="${escapeHtml(inputId)}">Player Name (Temporary Room Name)</label>
      <span id="${escapeHtml(counterId)}" class="btc-field__counter">${initialValue.trim().length}/${PLAYER_NAME_MAX}</span>
    </div>
    <input
      id="${escapeHtml(inputId)}"
      name="playerName"
      type="text"
      class="btc-input"
      maxlength="${PLAYER_NAME_MAX}"
      value="${escapeHtml(initialValue)}"
      placeholder="Enter name (${PLAYER_NAME_MIN}–${PLAYER_NAME_MAX} characters)"
      autocomplete="off"
      spellcheck="false"
      aria-describedby="${escapeHtml(errorId)}"
    />
    ${
      showPreview
        ? `<div id="${escapeHtml(previewId)}" class="name-preview" ${initialValue.trim() ? '' : 'hidden'}>
             <span aria-hidden="true">♠</span>
             <span data-preview-text="true">${escapeHtml(initialValue.trim())}</span>
           </div>`
        : ''
    }
    <span id="${escapeHtml(errorId)}" class="btc-field__error" role="alert" hidden></span>
  `;

  const input = wrapper.querySelector(`#${inputId}`);
  const counter = wrapper.querySelector(`#${counterId}`);
  const errorEl = wrapper.querySelector(`#${errorId}`);
  const previewEl = wrapper.querySelector(`#${previewId}`);
  const previewText = wrapper.querySelector('[data-preview-text="true"]');

  const syncVisuals = (showValidationError = false) => {
    const check = validatePlayerName(input.value);
    const trimmedLen = input.value.trim().length;
    if (counter) counter.textContent = `${trimmedLen}/${PLAYER_NAME_MAX}`;

    if (previewEl && previewText) {
      if (check.valid) {
        previewText.textContent = check.normalized;
        previewEl.hidden = false;
      } else {
        previewEl.hidden = true;
      }
    }

    if (showValidationError && !check.valid) {
      errorEl.textContent = check.error;
      errorEl.hidden = false;
      input.classList.add('btc-input--invalid');
    } else if (check.valid || trimmedLen === 0) {
      errorEl.textContent = '';
      errorEl.hidden = true;
      input.classList.remove('btc-input--invalid');
    }

    return check;
  };

  input.addEventListener('input', () => syncVisuals(false));
  input.addEventListener('blur', () => {
    if (input.value.length > 0) syncVisuals(true);
  });

  return {
    element: wrapper,
    input,
    validate: () => syncVisuals(true),
    getValue: () => validatePlayerName(input.value).normalized,
    focus: () => input.focus(),
  };
}
