/**
 * BIG TWO CLUB — Reusable Temporary Player Name Input Component (player-name-input.js)
 * Phase 3 Sections 3 & 8:
 * - Backed by PlayerNameManager (2–16 chars, spaces allowed, HTML injection blocked).
 * - Preserves entered name between Create Room and Join Room during the same session.
 * - Supports placeholder, character counter, validation feedback, safe name preview,
 *   loading state, and error state.
 */

import { PLAYER_NAME_MAX, PLAYER_NAME_MIN } from '../utils/validators.js';
import { escapeHtml } from '../utils/formatters.js';

export function createPlayerNameInput({
  idPrefix = 'player-name',
  playerNameManager = null,
  initialValue = '',
  showPreview = true,
} = {}) {
  const inputId = `${idPrefix}-input`;
  const errorId = `${idPrefix}-error`;
  const counterId = `${idPrefix}-counter`;
  const previewId = `${idPrefix}-preview`;
  const loadingId = `${idPrefix}-loading`;

  const resolvedInitial = initialValue || playerNameManager?.getCurrentName() || '';

  const wrapper = document.createElement('div');
  wrapper.className = 'btc-field';
  wrapper.innerHTML = `
    <div class="btc-field__header">
      <label class="btc-field__label" for="${escapeHtml(inputId)}">Player Name (Temporary Room Name)</label>
      <span id="${escapeHtml(counterId)}" class="btc-field__counter">${resolvedInitial.trim().length}/${PLAYER_NAME_MAX}</span>
    </div>
    <input
      id="${escapeHtml(inputId)}"
      name="playerName"
      type="text"
      class="btc-input"
      maxlength="${PLAYER_NAME_MAX}"
      value="${escapeHtml(resolvedInitial)}"
      placeholder="e.g. Ah Chong (${PLAYER_NAME_MIN}–${PLAYER_NAME_MAX} chars)"
      autocomplete="off"
      spellcheck="false"
      aria-describedby="${escapeHtml(errorId)}"
    />
    <div id="${escapeHtml(loadingId)}" class="pixel-mono text-gold" hidden>Validating player name...</div>
    ${
      showPreview
        ? `<div id="${escapeHtml(previewId)}" class="name-preview" ${resolvedInitial.trim() ? '' : 'hidden'}>
             <span aria-hidden="true">♠</span>
             <span data-preview-text="true"></span>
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
  const loadingEl = wrapper.querySelector(`#${loadingId}`);

  // Always render untrusted player names via textContent (never innerHTML)
  if (previewText && resolvedInitial.trim()) {
    previewText.textContent = resolvedInitial.trim();
  }

  const runValidate = (raw) => {
    if (playerNameManager) return playerNameManager.validate(raw);
    const trimmed = String(raw || '').trim().replace(/\s+/g, ' ');
    return { valid: trimmed.length >= PLAYER_NAME_MIN && trimmed.length <= PLAYER_NAME_MAX, normalized: trimmed, error: trimmed ? null : 'Please enter a player name.' };
  };

  const setError = (message) => {
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      input.classList.add('btc-input--invalid');
      input.setAttribute('aria-invalid', 'true');
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
      input.classList.remove('btc-input--invalid');
      input.removeAttribute('aria-invalid');
    }
  };

  const setLoading = (isLoading) => {
    input.disabled = Boolean(isLoading);
    if (loadingEl) loadingEl.hidden = !isLoading;
  };

  const syncVisuals = (showValidationError = false) => {
    const check = runValidate(input.value);
    const trimmedLen = input.value.trim().length;
    if (counter) counter.textContent = `${trimmedLen}/${PLAYER_NAME_MAX}`;

    // Preserve draft across Create Room <-> Join Room navigation
    playerNameManager?.setDraftName(input.value);

    if (previewEl && previewText) {
      if (check.valid) {
        previewText.textContent = check.normalized;
        previewEl.hidden = false;
      } else {
        previewEl.hidden = true;
      }
    }

    if (showValidationError && !check.valid) {
      setError(check.error);
    } else if (check.valid || trimmedLen === 0) {
      setError(null);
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
    getValue: () => runValidate(input.value).normalized,
    setLoading,
    setError,
    focus: () => input.focus(),
  };
}
