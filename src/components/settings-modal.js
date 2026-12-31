/**
 * BIG TWO CLUB — Settings Modal Component (settings-modal.js)
 * Phase 2 Section 6: Works locally via localStorage without player accounts.
 */

export class SettingsModal {
  constructor({ rootEl = null, settingsManager, notifications, confirmationModal } = {}) {
    this._rootEl = rootEl;
    this._settings = settingsManager;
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
    this._render();
    document.addEventListener('keydown', this._onKeyDown);
  }

  _render() {
    const s = this._settings.getAll();

    this._rootEl.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop="true">
        <div class="modal-card pixel-panel pixel-panel--gold" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
          <div class="modal-card__header">
            <div>
              <span class="pixel-badge">Saved Locally · No Account Needed</span>
              <h2 id="settings-modal-title" class="pixel-subheading text-gold" style="margin: 8px 0 0;">Settings</h2>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--icon" data-modal-close="true" aria-label="Close Settings">✕</button>
          </div>

          <div class="btc-stack" style="gap: 0;">
            <div class="setting-row">
              <div>
                <label class="pixel-subheading" for="set-music" style="display: block; margin-bottom: 2px;">Music Volume</label>
                <span class="text-muted" style="font-size: 0.82rem;">Background club audio volume</span>
              </div>
              <div class="btc-slider-wrap">
                <input id="set-music" class="btc-slider" type="range" min="0" max="100" value="${s.musicVolume}" data-range="musicVolume" ${s.muteAll ? 'disabled' : ''} />
                <span class="pixel-mono text-gold" id="lbl-musicVolume">${s.muteAll ? 'MUTED' : `${s.musicVolume}%`}</span>
              </div>
            </div>

            <div class="setting-row">
              <div>
                <label class="pixel-subheading" for="set-sfx" style="display: block; margin-bottom: 2px;">Sound Effects Volume</label>
                <span class="text-muted" style="font-size: 0.82rem;">Card clicks, turns, and UI cues</span>
              </div>
              <div class="btc-slider-wrap">
                <input id="set-sfx" class="btc-slider" type="range" min="0" max="100" value="${s.sfxVolume}" data-range="sfxVolume" ${s.muteAll ? 'disabled' : ''} />
                <span class="pixel-mono text-gold" id="lbl-sfxVolume">${s.muteAll ? 'MUTED' : `${s.sfxVolume}%`}</span>
              </div>
            </div>

            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Mute All Audio</strong>
                <span class="text-muted" style="font-size: 0.82rem;">Silence music and sound effects</span>
              </div>
              <button type="button" class="pixel-toggle" data-toggle="muteAll" aria-pressed="${s.muteAll ? 'true' : 'false'}">${s.muteAll ? 'ON' : 'OFF'}</button>
            </div>

            <div class="setting-row">
              <div>
                <label class="pixel-subheading" for="set-anim" style="display: block; margin-bottom: 2px;">Animation Preference</label>
                <span class="text-muted" style="font-size: 0.82rem;">Control menu &amp; transition motion</span>
              </div>
              <select id="set-anim" class="btc-select" style="max-width: 190px;" data-select="animationPreference">
                <option value="full" ${s.animationPreference === 'full' ? 'selected' : ''}>Full</option>
                <option value="subtle" ${s.animationPreference === 'subtle' ? 'selected' : ''}>Subtle</option>
                <option value="off" ${s.animationPreference === 'off' ? 'selected' : ''}>Off</option>
              </select>
            </div>

            <div class="setting-row">
              <div>
                <label class="pixel-subheading" for="set-lang" style="display: block; margin-bottom: 2px;">Language</label>
                <span class="text-muted" style="font-size: 0.82rem;">Preferred interface language</span>
              </div>
              <select id="set-lang" class="btc-select" style="max-width: 190px;" data-select="language">
                <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
                <option value="ms" ${s.language === 'ms' ? 'selected' : ''}>Bahasa Melayu (Planned)</option>
              </select>
            </div>

            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Pixel Art Effects</strong>
                <span class="text-muted" style="font-size: 0.82rem;">Retro pixel grid &amp; stepped shadows</span>
              </div>
              <button type="button" class="pixel-toggle" data-toggle="pixelArtEffects" aria-pressed="${s.pixelArtEffects ? 'true' : 'false'}">${s.pixelArtEffects ? 'ON' : 'OFF'}</button>
            </div>

            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Compact Interface</strong>
                <span class="text-muted" style="font-size: 0.82rem;">Tighter spacing for smaller screens</span>
              </div>
              <button type="button" class="pixel-toggle" data-toggle="compactInterface" aria-pressed="${s.compactInterface ? 'true' : 'false'}">${s.compactInterface ? 'ON' : 'OFF'}</button>
            </div>

            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">High Contrast</strong>
                <span class="text-muted" style="font-size: 0.82rem;">Stronger gold borders &amp; contrast</span>
              </div>
              <button type="button" class="pixel-toggle" data-toggle="highContrast" aria-pressed="${s.highContrast ? 'true' : 'false'}">${s.highContrast ? 'ON' : 'OFF'}</button>
            </div>

            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Reduced Motion</strong>
                <span class="text-muted" style="font-size: 0.82rem;">Disable animations for accessibility</span>
              </div>
              <button type="button" class="pixel-toggle" data-toggle="reducedMotion" aria-pressed="${s.reducedMotion ? 'true' : 'false'}">${s.reducedMotion ? 'ON' : 'OFF'}</button>
            </div>
          </div>

          <div class="modal-card__footer">
            <button type="button" class="pixel-btn pixel-btn--danger" id="settings-reset-btn">Reset Defaults</button>
            <button type="button" class="pixel-btn pixel-btn--gold" data-modal-close="true">Done</button>
          </div>
        </div>
      </div>
    `;

    this._rootEl.querySelector('[data-modal-backdrop="true"]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.close();
    });
    this._rootEl.querySelectorAll('[data-modal-close="true"]').forEach((btn) => btn.addEventListener('click', () => this.close()));

    this._rootEl.querySelectorAll('[data-range]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.getAttribute('data-range');
        const val = Number(slider.value);
        this._settings.set(key, val);
        const lbl = this._rootEl.querySelector(`#lbl-${key}`);
        if (lbl) lbl.textContent = `${val}%`;
      });
    });

    this._rootEl.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-toggle');
        const next = !this._settings.get(key);
        this._settings.set(key, next);
        if (key === 'muteAll') {
          this._render();
        } else {
          btn.setAttribute('aria-pressed', next ? 'true' : 'false');
          btn.textContent = next ? 'ON' : 'OFF';
        }
        this._notifications.success(`Saved preference (${key}: ${next ? 'ON' : 'OFF'}).`);
      });
    });

    this._rootEl.querySelectorAll('[data-select]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const key = sel.getAttribute('data-select');
        this._settings.set(key, sel.value);
        this._notifications.success('Preference saved locally.');
      });
    });

    this._rootEl.querySelector('#settings-reset-btn')?.addEventListener('click', () => {
      this.close();
      this._confirm.open({
        badge: 'Confirmation',
        title: 'Reset Settings to Defaults?',
        message: 'All audio, display, and animation preferences saved in this browser will be restored to defaults.',
        confirmLabel: 'Reset Defaults',
        cancelLabel: 'Cancel',
        onConfirm: () => {
          this._settings.reset();
          this._notifications.info('Settings restored to default values.');
        },
      });
    });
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
