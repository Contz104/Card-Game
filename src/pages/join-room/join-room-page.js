/**
 * BIG TWO CLUB — Join Room UI Page (join-room-page.js)
 * Phase 2 Section 9: Uppercase/trimmed room code validation; never fakes joining.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderPageHeader } from '../../components/ui/ui-primitives.js';
import { validateRoomCode } from '../../utils/validators.js';

export function renderJoinRoomPage(ctx) {
  const { modalManager, toastManager } = ctx;

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    ${renderPageHeader({
      badge: 'Private Room Entry · Phase 4 Backend Pending',
      title: 'Join Room',
      subtitle: 'Enter a 6-character room code shared by your room host.',
    })}

    <section class="pixel-panel pixel-panel--gold">
      <form id="join-room-form" class="btc-form" style="max-width: 460px;" novalidate>
        <div class="btc-field">
          <label class="btc-field__label" for="jr-room-code">Room Code</label>
          <input
            id="jr-room-code"
            name="roomCode"
            type="text"
            class="btc-input btc-input--code"
            maxlength="6"
            inputmode="text"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            placeholder="BTC42A"
            aria-describedby="jr-code-hint jr-code-error"
          />
          <span id="jr-code-hint" class="btc-field__hint">
            6 letters or numbers. Spaces are trimmed automatically and invalid characters are blocked.
          </span>
          <span id="jr-code-error" class="btc-field__error" role="alert" hidden></span>
        </div>

        <div class="btc-row">
          <button type="submit" class="pixel-btn pixel-btn--gold">Join Room</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.HOME}">Back to Menu</button>
        </div>
      </form>
    </section>
  `;

  const form = container.querySelector('#join-room-form');
  const input = container.querySelector('#jr-room-code');
  const errorEl = container.querySelector('#jr-code-error');

  const showError = (msg) => {
    errorEl.textContent = msg;
    errorEl.hidden = false;
    input.classList.add('btc-input--invalid');
  };

  const clearError = () => {
    errorEl.textContent = '';
    errorEl.hidden = true;
    input.classList.remove('btc-input--invalid');
  };

  input?.addEventListener('input', () => {
    const raw = input.value;
    const sanitized = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (sanitized !== raw) {
      input.value = sanitized;
    }
    if (sanitized.length === 0 || sanitized.length === 6) {
      clearError();
    }
  });

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const check = validateRoomCode(input.value);
    if (!check.valid) {
      showError(check.error);
      toastManager.error(check.error);
      input.focus();
      return;
    }

    input.value = check.normalized;
    clearError();
    modalManager.openUnavailable({
      title: 'Online Room Lookup Coming in Phase 4',
      message: `Room code "${check.normalized}" is validly formatted, but live multiplayer room lookup and joining are under development and will be connected in Phase 4.`,
    });
  });

  return container;
}
