/**
 * BIG TWO CLUB — Create Room Modal Component (create-room-modal.js)
 * Phase 2 Section 3: Reuses PlayerNameInput; validates inputs locally without faking room creation.
 */

import { createPlayerNameInput } from './player-name-input.js';
import { validateRoomPasscode } from '../utils/validators.js';
import { escapeHtml } from '../utils/formatters.js';

export class CreateRoomModal {
  constructor({ rootEl = null, sessionManager, gameModeRegistry, notifications, confirmationModal } = {}) {
    this._rootEl = rootEl;
    this._sessions = sessionManager;
    this._registry = gameModeRegistry;
    this._notifications = notifications;
    this._confirm = confirmationModal;
    this._prevFocus = null;
    this._isOpen = false;
    this._onKeyDown = (e) => {
      if (e.key === 'Escape') this.close();
    };
  }

  attach(rootEl) {
    this._rootEl = rootEl;
  }

  isOpen() {
    return this._isOpen;
  }

  open() {
    if (!this._rootEl || typeof document === 'undefined') return;

    this._prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._isOpen = true;

    const registeredModes = this._registry.listRegistered();
    const currentName = this._sessions.getSession()?.playerName || '';

    this._rootEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="true">
        <div class="modal-card pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-labelledby="cr-modal-title">
          <div class="modal-card__header">
            <div>
              <span class="pixel-badge">Anonymous Guest Room</span>
              <h2 id="cr-modal-title" class="pixel-subheading text-gold" style="margin: 8px 0 0;">Create Room</h2>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-modal-close="true" aria-label="Close Create Room">✕</button>
          </div>

          <form id="create-room-modal-form" class="btc-form" novalidate>
            <div id="cr-name-slot"></div>

            <div class="btc-grid btc-grid--2">
              <div class="btc-field">
                <label class="btc-field__label" for="cr-mode-select">Game Mode</label>
                <select id="cr-mode-select" class="btc-select">
                  ${registeredModes
                    .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`)
                    .join('')}
                </select>
              </div>

              <div class="btc-field">
                <label class="btc-field__label" for="cr-max-players">Maximum Players</label>
                <input id="cr-max-players" class="btc-input" type="text" value="4 Players" readonly aria-readonly="true" />
              </div>
            </div>

            <div class="btc-field">
              <span class="btc-field__label">Room Visibility</span>
              <div class="btc-radio-row" role="radiogroup" aria-label="Room Visibility">
                <label class="btc-radio-option">
                  <input type="radio" name="roomVisibility" value="private" checked />
                  <span>Private (Room Code)</span>
                </label>
                <label class="btc-radio-option">
                  <input type="radio" name="roomVisibility" value="public" />
                  <span>Public</span>
                </label>
              </div>
            </div>

            <div class="btc-field" id="cr-passcode-field">
              <label class="btc-field__label" for="cr-passcode-input">Optional Room Passcode (Private Rooms)</label>
              <input
                id="cr-passcode-input"
                type="text"
                class="btc-input"
                maxlength="20"
                autocomplete="off"
                placeholder="Optional (4–20 characters)"
                aria-describedby="cr-passcode-error"
              />
              <span id="cr-passcode-error" class="btc-field__error" role="alert" hidden></span>
            </div>

            <p class="text-muted" style="margin: 0; font-size: 0.82rem;">
              Phase 2 builds and validates the interface only. Live room creation and room codes will connect in the multiplayer room phase.
            </p>

            <div class="modal-card__footer">
              <button type="button" class="pixel-btn pixel-btn--ghost" data-modal-close="true">Cancel</button>
              <button type="submit" id="cr-submit-btn" class="pixel-btn pixel-btn--gold">Create Room</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const nameField = createPlayerNameInput({ idPrefix: 'cr-player-name', initialValue: currentName, showPreview: true });
    this._rootEl.querySelector('#cr-name-slot').appendChild(nameField.element);

    const passcodeField = this._rootEl.querySelector('#cr-passcode-field');
    const passcodeInput = this._rootEl.querySelector('#cr-passcode-input');
    const passcodeError = this._rootEl.querySelector('#cr-passcode-error');
    const submitBtn = this._rootEl.querySelector('#cr-submit-btn');

    const getVisibility = () => this._rootEl.querySelector('input[name="roomVisibility"]:checked')?.value || 'private';

    this._rootEl.querySelectorAll('input[name="roomVisibility"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        const isPrivate = getVisibility() === 'private';
        passcodeField.hidden = !isPrivate;
        if (!isPrivate) {
          passcodeInput.value = '';
          passcodeError.hidden = true;
          passcodeInput.classList.remove('btc-input--invalid');
        }
      });
    });

    this._rootEl.querySelector('[data-modal-backdrop="true"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.close();
    });
    this._rootEl.querySelectorAll('[data-modal-close="true"]').forEach((btn) => btn.addEventListener('click', () => this.close()));

    this._rootEl.querySelector('#create-room-modal-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const nameCheck = nameField.validate();
      if (!nameCheck.valid) {
        this._notifications.error(nameCheck.error);
        nameField.focus();
        return;
      }

      if (getVisibility() === 'private') {
        const passCheck = validateRoomPasscode(passcodeInput.value);
        if (!passCheck.valid) {
          passcodeError.textContent = passCheck.error;
          passcodeError.hidden = false;
          passcodeInput.classList.add('btc-input--invalid');
          this._notifications.error(passCheck.error);
          passcodeInput.focus();
          return;
        }
        passcodeError.hidden = true;
        passcodeInput.classList.remove('btc-input--invalid');
      }

      // Persist temporary player name in anonymous local guest session
      this._sessions.updatePlayerName(nameCheck.normalized);

      submitBtn.disabled = true;
      submitBtn.textContent = 'Validating...';
      window.setTimeout(() => {
        this.close();
        this._confirm.open({
          badge: 'Multiplayer Phase Pending',
          title: 'Room Creation Ready for Next Phase',
          message: `Settings validated for "${nameCheck.normalized}" (${getVisibility()} Malaysian Big Two room, 4 players). Real server-backed room creation and room codes will be enabled in the multiplayer room phase.`,
          confirmLabel: 'Understood',
        });
      }, 150);
    });

    document.addEventListener('keydown', this._onKeyDown);
    nameField.focus();
  }

  close() {
    if (!this._rootEl) return;
    this._rootEl.innerHTML = '';
    this._isOpen = false;
    if (typeof document !== 'undefined') document.removeEventListener('keydown', this._onKeyDown);
    if (this._prevFocus && typeof this._prevFocus.focus === 'function') {
      this._prevFocus.focus();
      this._prevFocus = null;
    }
  }
}
