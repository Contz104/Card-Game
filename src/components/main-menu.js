/**
 * BIG TWO CLUB — Main Menu Component (main-menu.js)
 * Phase 3 Integration: Displays unobtrusive GuestSessionStatus bar alongside Main Menu actions.
 * Anonymous Guest System — zero login, registration, logout, or profile buttons.
 */

import { escapeHtml } from '../utils/formatters.js';
import { renderGuestSessionStatus } from './guest-session-status.js';

export function renderMainMenu({ config, assetManager, session = null, storageAvailable = true }) {
  return `
    <section class="pixel-panel pixel-panel--gold menu-center page-enter" aria-label="BIG TWO CLUB Main Menu">
      <img
        src="${assetManager.getUrl('logoMain')}"
        alt="BIG TWO CLUB official pixel-art crest"
        class="menu-crest pixel-art"
        width="124"
        height="96"
      />

      <div class="btc-stack" style="gap: 8px; align-items: center;">
        <span class="pixel-badge">Malaysian Big Two · Dai Di</span>
        <h1 class="pixel-heading" style="margin: 4px 0;">${escapeHtml(config.projectName)}</h1>
        <p class="text-muted" style="margin: 0; max-width: 520px;">
          Play classic 4-player Malaysian Big Two online with friends — instant guest rooms, no account required.
        </p>
      </div>

      <img
        src="${assetManager.getUrl('menuOrnament')}"
        alt=""
        aria-hidden="true"
        class="menu-ornament pixel-art"
        width="256"
        height="32"
      />

      <div class="menu-primary-grid" role="group" aria-label="Primary Room Actions">
        <button type="button" class="pixel-btn pixel-btn--gold pixel-btn--lg" data-open-modal="create-room">
          <span aria-hidden="true">+</span>
          <span>Create Room</span>
        </button>
        <button type="button" class="pixel-btn pixel-btn--lg" data-open-modal="join-room">
          <span aria-hidden="true">#</span>
          <span>Join Room</span>
        </button>
      </div>

      <div class="menu-secondary-grid" role="group" aria-label="Club Navigation">
        <button type="button" class="pixel-btn pixel-btn--ghost" data-route="game-modes">
          <span aria-hidden="true">♠</span>
          <span>Game Modes</span>
        </button>
        <button type="button" class="pixel-btn pixel-btn--ghost" data-route="history">
          <span aria-hidden="true">◷</span>
          <span>Match History</span>
        </button>
        <button type="button" class="pixel-btn pixel-btn--ghost" data-open-modal="settings">
          <span aria-hidden="true">⚙</span>
          <span>Settings</span>
        </button>
        <button type="button" class="pixel-btn pixel-btn--ghost" data-route="help">
          <span aria-hidden="true">?</span>
          <span>Help &amp; Rules</span>
        </button>
      </div>

      <div id="guest-session-status-slot" style="width: 100%;">
        ${renderGuestSessionStatus({ session, storageAvailable })}
      </div>

      <div class="btc-row" style="justify-content: center; gap: 10px;" aria-hidden="true">
        <img src="${assetManager.getUrl('suitDiamond')}" alt="" width="20" height="20" class="pixel-art" />
        <img src="${assetManager.getUrl('suitClub')}" alt="" width="20" height="20" class="pixel-art" />
        <img src="${assetManager.getUrl('suitHeart')}" alt="" width="20" height="20" class="pixel-art" />
        <img src="${assetManager.getUrl('suitSpade')}" alt="" width="20" height="20" class="pixel-art" />
      </div>
    </section>
  `;
}
