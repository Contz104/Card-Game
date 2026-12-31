/**
 * BIG TWO CLUB — Join Room Modal Component (join-room-modal.js)
 * Phase 2 Section 4: Reuses PlayerNameInput + validates Room Code; never fakes joining a room.
 */

import { createPlayerNameInput } from './player-name-input.js';
import { validateRoomCode } from '../utils/validators.js';

export class JoinRoomModal {
  constructor({ rootEl = null, sessionManager, notifications, confirmationModal } = {}) {
    this._rootEl = rootEl;
    this._sessions = sessionManager;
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
    const currentName = this._sessions.getSession()?.playerName || '';

    this._rootEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="true">
        <div class="modal-card pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-labelledby="jr-modal-title">
          <div class="modal-card__header">
            <div>
              <span class="pixel-badge">Anonymous Guest Entry</span>
              <h2 id="jr-modal-title" class="pixel-subheading text-gold" style="margin: 8px 0 0;">Join Room</h2>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-modal-close="true" aria-label="Close Join Room">✕</button>
          </div>

          <form id="join-room-modal-form" class="btc-form" novalidate>
            <div id="jr-name-slot"></div>

            <div class="btc-field">
              <label class="btc-field__label" for="jr-code-input">Room Code</label>
              <input
                id="jr-code-input"
                name="roomCode"
                type="text"
                class="btc-input btc-input--code"
                maxlength="6"
                inputmode="text"
                autocapitalize="characters"
                autocomplete="off"
                spellcheck="false"
                placeholder="BTC42A"
                aria-describedby="jr-code-hint jr-code-error"
              />
              <span id="jr-code-hint" class="btc-field__hint">6 letters or numbers shared by the room host.</span>
              <span id="jr-code-error" class="btc-field__error" role="alert" hidden></span>
            </div>

            <div class="modal-card__footer">
              <button type="button" class="pixel-btn pixel-btn--ghost" data-modal-close="true">Cancel</button>
              <button type="submit" id="jr-submit-btn" class="pixel-btn pixel-btn--gold">Join Room</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const nameField = createPlayerNameInput({ idPrefix: 'jr-player-name', initialValue: currentName, showPreview: true });
    this._rootEl.querySelector('#jr-name-slot').appendChild(nameField.element);

    const codeInput = this._rootEl.querySelector('#jr-code-input');
    const codeError = this._rootEl.querySelector('#jr-code-error');
    const submitBtn = this._rootEl.querySelector('#jr-submit-btn');

    codeInput.addEventListener('input', () => {
      const sanitized = codeInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (sanitized !== codeInput.value) codeInput.value = sanitized;
      if (sanitized.length === 0 || sanitized.length === 6) {
        codeError.hidden = true;
        codeError.textContent = '';
        codeInput.classList.remove('btc-input--invalid');
      }
    });

    this._rootEl.querySelector('[data-modal-backdrop="true"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.close();
    });
    this._rootEl.querySelectorAll('[data-modal-close="true"]').forEach((btn) => btn.addEventListener('click', () => this.close()));

    this._rootEl.querySelector('#join-room-modal-form')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const nameCheck = nameField.validate();
      if (!nameCheck.valid) {
        this._notifications.error(nameCheck.error);
        nameField.focus();
        return;
      }

      const codeCheck = validateRoomCode(codeInput.value);
      if (!codeCheck.valid) {
        codeError.textContent = codeCheck.error;
        codeError.hidden = false;
        codeInput.classList.add('btc-input--invalid');
        this._notifications.error(codeCheck.error);
        codeInput.focus();
        return;
      }

      codeInput.value = codeCheck.normalized;
      codeError.hidden = true;
      codeInput.classList.remove('btc-input--invalid');
      this._sessions.updatePlayerName(nameCheck.normalized);

      submitBtn.disabled = true;
      submitBtn.textContent = 'Checking...';
      window.setTimeout(() => {
        this.close();
        this._confirm.open({
          badge: 'Multiplayer Phase Pending',
          title: 'Online Room Lookup Coming Soon',
          message: `Guest name "${nameCheck.normalized}" and code "${codeCheck.normalized}" passed validation. Live multiplayer room lookup and joining are not implemented in Phase 2.`,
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
