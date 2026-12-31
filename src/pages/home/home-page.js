/**
 * BIG TWO CLUB — Official Main Menu Page (home-page.js)
 * Phase 2 Section 5: Centered desktop hierarchy, vertical touch-friendly mobile layout.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderPlayerIdentityPanel } from '../../components/player/player-identity.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderHomePage(ctx) {
  const { config, stateManager, assetManager } = ctx;
  const state = stateManager.getState();

  return `
    <div class="btc-stack page-enter">
      <!-- Official Branded Hero & Primary Actions -->
      <section class="pixel-panel pixel-panel--gold menu-hero" aria-label="Main Menu">
        <div class="btc-stack">
          <div class="menu-brand-header">
            <img
              src="${assetManager.getPath('logoMain')}"
              alt="BIG TWO CLUB official pixel-art emblem"
              class="menu-brand-header__crest pixel-art"
              width="88"
              height="68"
            />
            <div>
              <span class="pixel-badge">Malaysian Big Two · Dai Di</span>
              <h1 class="pixel-heading" style="margin: 8px 0 4px;">${escapeHtml(config.projectName)}</h1>
              <p class="text-muted" style="margin: 0;">
                Welcome to Starless Studio's pixel-art card club. Play Malaysian Big Two online with friends on PC or mobile.
              </p>
            </div>
          </div>

          <div class="menu-primary-actions" role="group" aria-label="Primary Game Actions">
            <button type="button" class="pixel-btn pixel-btn--gold pixel-btn--lg" data-route="${APP_ROUTES.PLAY_ONLINE}">
              <span aria-hidden="true">♠</span>
              <span>Play Online</span>
            </button>
            <button type="button" class="pixel-btn pixel-btn--lg" data-route="${APP_ROUTES.CREATE_ROOM}">
              <span aria-hidden="true">+</span>
              <span>Create Room</span>
            </button>
            <button type="button" class="pixel-btn pixel-btn--lg" data-route="${APP_ROUTES.JOIN_ROOM}">
              <span aria-hidden="true">#</span>
              <span>Join Room</span>
            </button>
            <button type="button" class="pixel-btn pixel-btn--ghost pixel-btn--lg" data-route="${APP_ROUTES.GAME_MODES}">
              <span aria-hidden="true">♦</span>
              <span>Game Modes</span>
            </button>
          </div>
        </div>

        <aside class="btc-stack" aria-label="Club Overview">
          ${renderPlayerIdentityPanel({
            player: state.player,
            firebaseStatus: state.firebaseStatus,
            assetManager,
            showProfileButton: true,
          })}

          <div class="pixel-panel pixel-panel--purple" style="padding: var(--space-4);">
            <div class="btc-row" style="justify-content: space-between; margin-bottom: 8px;">
              <span class="pixel-badge pixel-badge--purple">Launch Mode</span>
              <span class="pixel-mono text-gold">4 Players</span>
            </div>
            <strong class="pixel-subheading" style="display: block;">Malaysian Big Two</strong>
            <p class="text-muted" style="margin: 0 0 12px; font-size: 0.84rem;">
              Standard 52-card deck · 3♦ leads · 2♠ highest card. Online rooms connect in Phase 4.
            </p>
            <div class="btc-row" style="gap: 8px;" aria-hidden="true">
              <img src="${assetManager.getPath('suitDiamond')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getPath('suitClub')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getPath('suitHeart')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getPath('suitSpade')}" alt="" width="20" height="20" class="pixel-art" />
            </div>
          </div>
        </aside>
      </section>

      <!-- Secondary Navigation Grid -->
      <section aria-label="Club Sections">
        <div class="menu-secondary-grid">
          <button type="button" class="menu-tile" data-route="${APP_ROUTES.HISTORY}">
            <span class="menu-tile__icon" aria-hidden="true">☰</span>
            <div>
              <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Game History</strong>
              <span class="text-muted" style="font-size: 0.82rem;">View completed match records</span>
            </div>
          </button>

          <button type="button" class="menu-tile" data-route="${APP_ROUTES.PROFILE}">
            <span class="menu-tile__icon" aria-hidden="true">◈</span>
            <div>
              <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Profile</strong>
              <span class="text-muted" style="font-size: 0.82rem;">Avatar, username &amp; stats</span>
            </div>
          </button>

          <button type="button" class="menu-tile" data-route="${APP_ROUTES.SETTINGS}">
            <span class="menu-tile__icon" aria-hidden="true">⚙</span>
            <div>
              <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Settings</strong>
              <span class="text-muted" style="font-size: 0.82rem;">Audio, display &amp; accessibility</span>
            </div>
          </button>

          <button type="button" class="menu-tile" data-route="${APP_ROUTES.HELP}">
            <span class="menu-tile__icon" aria-hidden="true">?</span>
            <div>
              <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Help &amp; Rules</strong>
              <span class="text-muted" style="font-size: 0.82rem;">Learn Malaysian Big Two</span>
            </div>
          </button>
        </div>
      </section>
    </div>
  `;
}
