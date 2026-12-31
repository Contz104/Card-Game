/**
 * BIG TWO CLUB — Create Room UI Page (create-room-page.js)
 * Phase 2 Section 8: Validates room settings; never generates fake room codes.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderPageHeader } from '../../components/ui/ui-primitives.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderCreateRoomPage(ctx) {
  const { gameModeRegistry, modalManager, toastManager } = ctx;
  const registeredModes = gameModeRegistry.listAll();
  const defaultMode = registeredModes[0] || { id: 'big-two', name: 'Malaysian Big Two', maxPlayers: 4 };

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    ${renderPageHeader({
      badge: 'Private Multiplayer · Phase 4 Backend Pending',
      title: 'Create Room',
      subtitle: 'Configure your private match room settings. Online room generation unlocks in Phase 4.',
    })}

    <section class="pixel-panel pixel-panel--gold">
      <form id="create-room-form" class="btc-form" novalidate>
        <div class="btc-grid btc-grid--2">
          <div class="btc-field">
            <label class="btc-field__label" for="cr-game-mode">Game Mode</label>
            <select id="cr-game-mode" name="gameMode" class="btc-select">
              ${registeredModes
                .map(
                  (mode) =>
                    `<option value="${escapeHtml(mode.id)}">${escapeHtml(mode.name)} (${mode.minPlayers} Players)</option>`
                )
                .join('')}
            </select>
            <span class="btc-field__hint">Loaded dynamically from the Game Mode Registry.</span>
          </div>

          <div class="btc-field">
            <label class="btc-field__label" for="cr-max-players">Maximum Players</label>
            <input id="cr-max-players" class="btc-input" type="text" value="${defaultMode.maxPlayers} Players (Standard Malaysian Big Two)" readonly aria-readonly="true" />
            <span class="btc-field__hint">Exactly 4 players are required to start a Big Two match.</span>
          </div>
        </div>

        <div class="btc-field">
          <label class="btc-check-row" for="cr-private-room">
            <input id="cr-private-room" name="isPrivate" type="checkbox" checked />
            <span>
              <strong class="pixel-subheading" style="display: block; margin: 0;">Private Room (Room Code Only)</strong>
              <span class="text-muted" style="font-size: 0.84rem;">Only friends with your shareable room code can join.</span>
            </span>
          </label>
        </div>

        <div class="btc-field">
          <label class="btc-field__label" for="cr-password">Optional Room Password</label>
          <input
            id="cr-password"
            name="password"
            type="password"
            class="btc-input"
            maxlength="24"
            placeholder="Leave blank for no password (or 4–24 characters)"
            autocomplete="new-password"
          />
          <span id="cr-password-error" class="btc-field__error" role="alert" hidden></span>
        </div>

        <div class="pixel-panel pixel-panel--purple" style="padding: var(--space-3);">
          <span class="pixel-badge pixel-badge--purple">Development Notice</span>
          <p class="text-muted" style="margin: 8px 0 0; font-size: 0.86rem;">
            Online room creation and server-generated room codes are scheduled for <strong>Phase 4</strong>. No fake room codes will be generated here.
          </p>
        </div>

        <div class="btc-row">
          <button type="submit" class="pixel-btn pixel-btn--gold">Create Room</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.HOME}">Back to Menu</button>
        </div>
      </form>
    </section>
  `;

  const form = container.querySelector('#create-room-form');
  const passwordInput = container.querySelector('#cr-password');
  const passwordError = container.querySelector('#cr-password-error');

  const validatePassword = () => {
    const val = passwordInput.value;
    if (val.length > 0 && (val.length < 4 || val.length > 24)) {
      passwordError.textContent = 'Room password must be 4 to 24 characters (or left blank).';
      passwordError.hidden = false;
      passwordInput.classList.add('btc-input--invalid');
      return false;
    }
    passwordError.hidden = true;
    passwordError.textContent = '';
    passwordInput.classList.remove('btc-input--invalid');
    return true;
  };

  passwordInput?.addEventListener('input', validatePassword);

  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!validatePassword()) {
      toastManager.error('Please fix the room password field before continuing.');
      passwordInput.focus();
      return;
    }

    modalManager.openUnavailable({
      title: 'Room Creation Coming in Phase 4',
      message:
        'Your room settings passed validation, but authoritative online room creation and unique room codes are still under development and will be enabled in Phase 4.',
    });
  });

  return container;
}
