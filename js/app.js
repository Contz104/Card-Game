/**
 * BIG TWO CLUB — Main Application Bootstrapper (app.js)
 * Wires platform modules, registers modular game modes, and mounts navigation views.
 */

import { APP_META, ROUTES, THEME_PALETTE } from '../config/game-config.js';
import { isAuthoritativeServerConfigured, isFirebaseConfigured } from '../config/firebase-config.js';
import { GameModeManager } from './game-mode-manager.js';
import { SettingsManager } from './settings.js';
import { ConnectionManager, CONNECTION_STATES } from './connection-manager.js';
import { ProfileManager } from './profile.js';
import { RoomManager } from './room-manager.js';
import { MultiplayerManager } from './multiplayer-manager.js';
import { NavigationManager } from './navigation.js';
import { MALAYSIAN_BIG_TWO_MODE } from '../game-modes/big-two/big-two-engine.js';

export class BigTwoClubApp {
  constructor() {
    this.settings = new SettingsManager();
    this.connection = new ConnectionManager();
    this.profile = new ProfileManager();
    this.rooms = new RoomManager();
    this.multiplayer = new MultiplayerManager({ connectionManager: this.connection });
    this.gameModes = new GameModeManager();
    this.navigation = new NavigationManager();

    this._registerGameModes();
  }

  _registerGameModes() {
    this.gameModes.registerMode(MALAYSIAN_BIG_TWO_MODE);
  }

  init() {
    this.settings.applyToDocument();
    this.connection.init();

    this._bindHeaderElements();
    this._registerViews();

    this.navigation.mount({
      mountEl: document.getElementById('app-main'),
      desktopNavEl: document.getElementById('desktop-nav-list'),
      mobileNavEl: document.getElementById('mobile-nav-list'),
    });
  }

  _bindHeaderElements() {
    const pill = document.getElementById('connection-pill');
    const nameEl = document.getElementById('header-player-name');

    const updateConnectionPill = (state) => {
      if (!pill) return;
      pill.classList.remove('status-pill--online', 'status-pill--offline', 'status-pill--standby');
      const labelEl = pill.querySelector('.status-pill__label');
      if (state === CONNECTION_STATES.ONLINE) {
        pill.classList.add('status-pill--online');
        if (labelEl) labelEl.textContent = 'Online';
      } else if (state === CONNECTION_STATES.OFFLINE) {
        pill.classList.add('status-pill--offline');
        if (labelEl) labelEl.textContent = 'Offline';
      } else {
        pill.classList.add('status-pill--standby');
        if (labelEl) labelEl.textContent = 'Phase 1';
      }
    };

    const updateProfileChip = (profile) => {
      if (nameEl) {
        nameEl.textContent = profile.username;
      }
    };

    updateConnectionPill(this.connection.getState());
    updateProfileChip(this.profile.getProfile());

    this.connection.subscribe(updateConnectionPill);
    this.profile.subscribe(updateProfileChip);
  }

  showToast(message, { variant = 'info', durationMs = 3000 } = {}) {
    const region = document.getElementById('toast-region');
    if (!region) return;
    const toast = document.createElement('div');
    toast.className = `toast ${variant === 'error' ? 'toast--error' : ''}`;
    toast.textContent = message;
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), durationMs);
  }

  _registerViews() {
    this.navigation.registerView(ROUTES.HOME, () => this._renderHomeView());
    this.navigation.registerView(ROUTES.PLAY, () => this._renderPlayView());
    this.navigation.registerView(ROUTES.CREATE_ROOM, () => this._renderRoomActionView('create'));
    this.navigation.registerView(ROUTES.JOIN_ROOM, () => this._renderRoomActionView('join'));
    this.navigation.registerView(ROUTES.LOBBY, () => this._renderLobbyFoundationView());
    this.navigation.registerView(ROUTES.GAME_MODES, () => this._renderGameModesView());
    this.navigation.registerView(ROUTES.GAME_TABLE, () => this._renderGameTableView());
    this.navigation.registerView(ROUTES.RESULTS, () => this._renderResultsFoundationView());
    this.navigation.registerView(ROUTES.PROFILE, () => this._renderProfileFoundationView());
    this.navigation.registerView(ROUTES.HISTORY, () => this._renderHistoryFoundationView());
    this.navigation.registerView(ROUTES.SETTINGS, () => this._renderSettingsView());
    this.navigation.registerView(ROUTES.HELP, () => this._renderHelpView());
  }

  _renderHomeView() {
    const activeMode = this.gameModes.getActiveMode();
    return `
      <div class="btc-stack">
        <section class="pixel-panel pixel-panel--gold hero-banner">
          <div>
            <div class="hero-banner__suits" aria-hidden="true">
              <img src="./assets/icons/suit-diamond.svg" alt="" class="hero-banner__suit-icon pixel-art" />
              <img src="./assets/icons/suit-club.svg" alt="" class="hero-banner__suit-icon pixel-art" />
              <img src="./assets/icons/suit-heart.svg" alt="" class="hero-banner__suit-icon pixel-art" />
              <img src="./assets/icons/suit-spade.svg" alt="" class="hero-banner__suit-icon pixel-art" />
            </div>
            <span class="pixel-badge">Phase ${APP_META.phase} Foundation · v${APP_META.version}</span>
            <h1 class="pixel-heading" style="margin-top: 12px;">${APP_META.name}</h1>
            <p class="text-muted" style="margin: 0 0 20px;">
              Online 4-player pixel-art playing card club built for desktop and mobile browsers.
              Launch mode: <strong class="text-gold">${activeMode ? activeMode.name : 'Malaysian Big Two'}</strong>.
            </p>
            <div class="btc-row">
              <button type="button" class="pixel-btn pixel-btn--gold" data-route="${ROUTES.PLAY}">Play Hub</button>
              <button type="button" class="pixel-btn" data-route="${ROUTES.GAME_MODES}">Game Modes</button>
              <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.HELP}">Rules &amp; Help</button>
            </div>
          </div>

          <div class="hero-banner__showcase">
            <img
              src="./assets/cards/card-back-preview.svg"
              alt="Original BIG TWO CLUB pixel-art playing card back"
              class="pixel-art"
              width="96"
              height="136"
            />
            <span class="pixel-badge pixel-badge--purple">2D Pixel Art · Black, Gold &amp; Purple</span>
          </div>
        </section>

        <section class="btc-grid btc-grid--3">
          <article class="pixel-panel">
            <h2 class="pixel-subheading text-gold">Modular Architecture</h2>
            <p class="text-muted" style="margin: 0;">
              Platform shell, multiplayer transport, and individual game modes are isolated so future card games can plug in cleanly.
            </p>
          </article>
          <article class="pixel-panel">
            <h2 class="pixel-subheading text-gold">Firebase &amp; Security Ready</h2>
            <p class="text-muted" style="margin: 0;">
              Firebase config: <strong>${isFirebaseConfigured() ? 'Configured' : 'Template Ready'}</strong>.<br />
              Authoritative server: <strong>${isAuthoritativeServerConfigured() ? 'Configured' : 'Scaffolded'}</strong>.
            </p>
          </article>
          <article class="pixel-panel">
            <h2 class="pixel-subheading text-gold">Responsive First</h2>
            <p class="text-muted" style="margin: 0;">
              Built for Windows, macOS, Linux, Android, and iOS browsers in both portrait and landscape orientations.
            </p>
          </article>
        </section>
      </div>
    `;
  }

  _renderPlayView() {
    return `
      <div class="btc-stack">
        <section class="pixel-panel pixel-panel--gold">
          <span class="pixel-badge">Multiplayer Hub</span>
          <h1 class="pixel-heading" style="margin-top: 10px;">Play Malaysian Big Two</h1>
          <p class="text-muted" style="margin: 0 0 20px;">
            Create a private room with a shareable room code, join an existing room, or inspect the responsive game table foundation.
          </p>
          <div class="btc-row">
            <button type="button" class="pixel-btn pixel-btn--gold" data-route="${ROUTES.CREATE_ROOM}">Create Room</button>
            <button type="button" class="pixel-btn" data-route="${ROUTES.JOIN_ROOM}">Join Room</button>
            <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.GAME_MODES}">Game Modes</button>
            <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.GAME_TABLE}">Preview Table Layout</button>
          </div>
        </section>
      </div>
    `;
  }

  _renderRoomActionView(action) {
    const isCreate = action === 'create';
    const wrapper = document.createElement('section');
    wrapper.className = 'pixel-panel btc-stack';
    wrapper.innerHTML = `
      <div>
        <span class="pixel-badge">${isCreate ? 'Create Private Room' : 'Join Private Room'}</span>
        <h1 class="pixel-heading" style="margin-top: 10px;">
          ${isCreate ? 'Room Creation (Phase 4)' : 'Enter Room Code (Phase 4)'}
        </h1>
        <p class="text-muted" style="margin: 0;">
          Online 4-player rooms will synchronize via Firebase Realtime Database and the authoritative game server in Phase 4.
          ${isCreate ? 'Local-only fake rooms are intentionally not simulated per Master GDD Rule 9.' : 'You can test room code format validation below.'}
        </p>
      </div>
      ${
        isCreate
          ? `<div class="btc-row">
               <button type="button" class="pixel-btn" data-route="${ROUTES.LOBBY}">Inspect Lobby Architecture</button>
               <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.PLAY}">Back</button>
             </div>`
          : `<form id="room-code-check-form" class="btc-stack" style="max-width: 380px;">
               <div class="pixel-field">
                 <label class="pixel-field__label" for="room-code-input">6-Character Room Code</label>
                 <input id="room-code-input" class="pixel-input" maxlength="6" placeholder="e.g. BTC42A" autocomplete="off" />
               </div>
               <div class="btc-row">
                 <button type="submit" class="pixel-btn pixel-btn--gold">Validate Code Format</button>
                 <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.PLAY}">Back</button>
               </div>
             </form>`
      }
    `;

    const form = wrapper.querySelector('#room-code-check-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = wrapper.querySelector('#room-code-input');
        const result = this.rooms.validateRoomCodeFormat(input.value);
        if (!result.valid) {
          this.showToast(result.reason, { variant: 'error' });
        } else {
          input.value = result.normalized;
          this.showToast(`Code format "${result.normalized}" is valid. Online lookup activates in Phase 4.`);
        }
      });
    }

    return wrapper;
  }

  _renderLobbyFoundationView() {
    return `
      <section class="pixel-panel btc-stack">
        <span class="pixel-badge">4-Player Lobby Foundation</span>
        <h1 class="pixel-heading">Private Room Lobby</h1>
        <p class="text-muted" style="margin: 0;">
          Displays 4 player slots with avatar, username, ready toggle, and live connection state once Phase 4 Firebase sync is wired.
        </p>
        <div class="btc-grid btc-grid--2">
          ${[1, 2, 3, 4]
            .map(
              (slot) => `
                <div class="mode-card">
                  <strong class="pixel-subheading">Seat ${slot}</strong>
                  <span class="text-muted">Open Slot · Waiting for Phase 4 online sync</span>
                </div>
              `
            )
            .join('')}
        </div>
        <div class="btc-row">
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.PLAY}">Back to Play Hub</button>
        </div>
      </section>
    `;
  }

  _renderGameModesView() {
    const allModes = this.gameModes.getAllModesWithFutureSlots();
    return `
      <section class="btc-stack">
        <div class="pixel-panel pixel-panel--gold">
          <span class="pixel-badge">Modular Game Mode Registry</span>
          <h1 class="pixel-heading" style="margin-top: 10px;">Game Modes</h1>
          <p class="text-muted" style="margin: 0;">
            Malaysian Big Two is the primary launch mode. Four expansion slots are reserved in the shared registry for future updates.
          </p>
        </div>
        <div class="btc-grid btc-grid--2">
          ${allModes
            .map((mode) => {
              const isAvailable = mode.status === 'available';
              return `
                <article class="mode-card ${isAvailable ? 'mode-card--available' : 'mode-card--locked'}">
                  <div>
                    <span class="pixel-badge ${isAvailable ? '' : 'pixel-badge--locked'}">
                      ${isAvailable ? 'Available at Launch' : 'Coming Soon'}
                    </span>
                    <h2 class="pixel-subheading" style="margin-top: 10px;">${mode.name}</h2>
                    <p class="text-muted" style="margin: 0;">${mode.description}</p>
                  </div>
                  <div class="btc-row">
                    ${
                      isAvailable
                        ? `<button type="button" class="pixel-btn pixel-btn--gold" data-route="${ROUTES.PLAY}">Select Mode</button>`
                        : `<button type="button" class="pixel-btn pixel-btn--ghost" disabled>Reserved Slot ${mode.slotNumber}</button>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  _renderGameTableView() {
    const host = document.createElement('div');
    const mode = this.gameModes.getActiveMode();
    if (mode) {
      const ui = mode.createUI({
        container: host,
        onNavigate: (route) => this.navigation.navigate(route),
      });
      ui.mount();
    }
    return host;
  }

  _renderResultsFoundationView() {
    return `
      <section class="pixel-panel btc-stack">
        <span class="pixel-badge">Match Results (Phase 9)</span>
        <h1 class="pixel-heading">Match Summary</h1>
        <p class="text-muted" style="margin: 0;">
          Winner banner, remaining card counts, match duration, and 4-player rematch voting will render here in Phase 9.
        </p>
        <div class="btc-row">
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${ROUTES.HOME}">Return Home</button>
        </div>
      </section>
    `;
  }

  _renderProfileFoundationView() {
    const profile = this.profile.getProfile();
    return `
      <section class="pixel-panel btc-stack">
        <span class="pixel-badge">Player Identity (Phase 3)</span>
        <h1 class="pixel-heading">${profile.username}</h1>
        <ul class="spec-list">
          <li class="spec-list__item"><span>Account Status</span><strong>${profile.accountStatus}</strong></li>
          <li class="spec-list__item"><span>Matches Played</span><strong>${profile.stats.totalMatches}</strong></li>
          <li class="spec-list__item"><span>Wins / Losses</span><strong>${profile.stats.totalWins} / ${profile.stats.totalLosses}</strong></li>
          <li class="spec-list__item"><span>Favourite Mode</span><strong>Malaysian Big Two</strong></li>
        </ul>
        <p class="text-muted" style="margin: 0;">
          Firebase Anonymous Authentication, username editing, and pixel-art avatar selection will be wired in Phase 3.
        </p>
      </section>
    `;
  }

  _renderHistoryFoundationView() {
    return `
      <section class="pixel-panel btc-stack">
        <span class="pixel-badge">Match History (Phase 9)</span>
        <h1 class="pixel-heading">Game History</h1>
        <p class="text-muted" style="margin: 0;">
          No completed online matches yet. Completed match records and streaks will appear here once Phase 9 persistence is active.
        </p>
      </section>
    `;
  }

  _renderSettingsView() {
    const current = this.settings.getAll();
    const wrapper = document.createElement('section');
    wrapper.className = 'pixel-panel btc-stack';

    const toggleRows = [
      { key: 'soundEffects', label: 'Sound Effects', hint: 'Enable retro card and interface SFX' },
      { key: 'cardAnimation', label: 'Card Animations', hint: 'Lightweight card placement transitions' },
      { key: 'chatVisible', label: 'Show Room Chat', hint: 'Display room chat and quick messages' },
      { key: 'largerText', label: 'Larger Text (Accessibility)', hint: 'Increase base body readability' },
      { key: 'highContrast', label: 'High Contrast (Accessibility)', hint: 'Sharpen borders and contrast' },
      { key: 'reducedMotion', label: 'Reduced Motion (Accessibility)', hint: 'Disable interface animations' },
    ];

    wrapper.innerHTML = `
      <div>
        <span class="pixel-badge">Persistent Preferences</span>
        <h1 class="pixel-heading" style="margin-top: 10px;">Settings</h1>
        <p class="text-muted" style="margin: 0;">Changes are saved automatically to your browser.</p>
      </div>
      <div>
        ${toggleRows
          .map(
            (row) => `
              <div class="setting-row">
                <div>
                  <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">${row.label}</strong>
                  <span class="text-muted" style="font-size: 0.85rem;">${row.hint}</span>
                </div>
                <button
                  type="button"
                  class="pixel-toggle"
                  data-setting-key="${row.key}"
                  aria-pressed="${current[row.key] ? 'true' : 'false'}"
                >
                  ${current[row.key] ? 'ON' : 'OFF'}
                </button>
              </div>
            `
          )
          .join('')}
      </div>
      <div class="btc-row">
        <button type="button" class="pixel-btn pixel-btn--ghost" id="reset-settings-btn">Reset Defaults</button>
      </div>
    `;

    wrapper.querySelectorAll('[data-setting-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-setting-key');
        const nextVal = !this.settings.get(key);
        this.settings.set(key, nextVal);
        btn.setAttribute('aria-pressed', nextVal ? 'true' : 'false');
        btn.textContent = nextVal ? 'ON' : 'OFF';
        this.showToast(`Updated setting: ${key} = ${nextVal ? 'ON' : 'OFF'}`);
      });
    });

    wrapper.querySelector('#reset-settings-btn')?.addEventListener('click', () => {
      this.settings.reset();
      this.navigation.navigate(ROUTES.SETTINGS, { updateHash: false });
      this.showToast('Settings restored to defaults.');
    });

    return wrapper;
  }

  _renderHelpView() {
    const mode = this.gameModes.getActiveMode();
    const ruleset = mode.ruleset;
    return `
      <section class="pixel-panel btc-stack">
        <span class="pixel-badge">Quick Reference</span>
        <h1 class="pixel-heading">Malaysian Big Two Rules</h1>
        <ul class="spec-list">
          <li class="spec-list__item"><span>Players &amp; Deck</span><strong>${ruleset.players} players · 52 cards (No Jokers) · ${ruleset.cardsPerPlayer} cards each</strong></li>
          <li class="spec-list__item"><span>Rank Order (Low → High)</span><strong>${ruleset.rankOrder.join(' < ')}</strong></li>
          <li class="spec-list__item"><span>Suit Order (Low → High)</span><strong>♦ Diamonds &lt; ♣ Clubs &lt; ♥ Hearts &lt; ♠ Spades</strong></li>
          <li class="spec-list__item"><span>Opening Play</span><strong>Holder of 3♦ leads; opening play must include 3♦</strong></li>
          <li class="spec-list__item"><span>5-Card Hierarchy</span><strong>Straight &lt; Flush &lt; Full House &lt; Four of a Kind &lt; Straight Flush</strong></li>
          <li class="spec-list__item"><span>Trick Reset</span><strong>${ruleset.comparisonPolicy.passesToResetTrick} consecutive passes clear the table</strong></li>
          <li class="spec-list__item"><span>Theme Palette</span><strong>${THEME_PALETTE.black} · ${THEME_PALETTE.gold} · ${THEME_PALETTE.mysticPurple}</strong></li>
        </ul>
      </section>
    `;
  }
}

if (typeof document !== 'undefined') {
  const app = new BigTwoClubApp();
  window.__BIG_TWO_CLUB_APP__ = app;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
  } else {
    app.init();
  }
}
