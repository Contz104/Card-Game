/**
 * BIG TWO CLUB — Phase 1 Technical Foundation Shell (foundation-page.js)
 *
 * Strictly complies with Phase 1 Section 12 restrictions:
 * - No Main Menu design, no login/registration/profile UI, no room creation/joining UI,
 *   no lobby, no card gameplay.
 * - Displays live readiness of Firebase RTDB, Anonymous Guest Session, Game Mode Registry,
 *   Core Systems, and Responsive Viewport.
 */

import { escapeHtml, formatIsoTime, maskSessionId } from '../utils/formatters.js';

export function renderFoundationPage({ config, state, gameModes, assetManager }) {
  const session = state.session;
  const device = state.device;

  return `
    <div class="btc-stack">
      <section class="pixel-panel pixel-panel--gold btc-stack">
        <div class="btc-row" style="justify-content: space-between; align-items: flex-start;">
          <div class="btc-stack" style="gap: 8px; flex: 1; min-width: 220px;">
            <span class="pixel-badge">Phase 1 · Technical Foundation</span>
            <h1 class="pixel-heading" style="margin: 0;">${escapeHtml(config.projectName)}</h1>
            <p class="text-muted" style="margin: 0;">
              Anonymous Guest multiplayer foundation by <strong class="text-gold">${escapeHtml(config.studio)}</strong>.
              No accounts, no login, no registration — temporary player names are supplied only when creating or joining a room in later phases.
            </p>
            <div class="btc-row" style="gap: 8px;" aria-hidden="true">
              <img src="${assetManager.getUrl('suitDiamond')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getUrl('suitClub')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getUrl('suitHeart')}" alt="" width="20" height="20" class="pixel-art" />
              <img src="${assetManager.getUrl('suitSpade')}" alt="" width="20" height="20" class="pixel-art" />
            </div>
          </div>
          <img
            src="${assetManager.getUrl('cardBackPreview')}"
            alt="BIG TWO CLUB pixel-art card back sample"
            class="pixel-art"
            width="84"
            height="118"
          />
        </div>
      </section>

      <section class="btc-grid btc-grid--3" aria-label="System Diagnostics">
        <article class="pixel-panel btc-stack" style="gap: 8px;">
          <span class="pixel-badge pixel-badge--purple">Firebase Realtime Database</span>
          <h2 class="pixel-subheading" style="margin: 0;">Backend Readiness</h2>
          <ul class="spec-list">
            <li class="spec-list__item"><span>RTDB SDK</span><strong>${escapeHtml(state.firebaseStatus)}</strong></li>
            <li class="spec-list__item"><span>Firebase Auth</span><strong>Disabled (By Design)</strong></li>
            <li class="spec-list__item"><span>Security Rules</span><strong>Deny-by-Default</strong></li>
          </ul>
        </article>

        <article class="pixel-panel btc-stack" style="gap: 8px;">
          <span class="pixel-badge">Anonymous Guest Session</span>
          <h2 class="pixel-subheading" style="margin: 0;">Local Session State</h2>
          <ul class="spec-list">
            <li class="spec-list__item"><span>Session ID</span><strong>${escapeHtml(maskSessionId(session?.sessionId))}</strong></li>
            <li class="spec-list__item"><span>Status</span><strong>${escapeHtml(session?.connectionStatus || 'offline')}</strong></li>
            <li class="spec-list__item"><span>Last Active</span><strong>${escapeHtml(formatIsoTime(session?.lastActiveAt))}</strong></li>
            <li class="spec-list__item"><span>Current Room</span><strong>${escapeHtml(session?.currentRoom || 'None')}</strong></li>
          </ul>
        </article>

        <article class="pixel-panel btc-stack" style="gap: 8px;">
          <span class="pixel-badge pixel-badge--muted">Responsive Foundation</span>
          <h2 class="pixel-subheading" style="margin: 0;">Runtime &amp; Viewport</h2>
          <ul class="spec-list">
            <li class="spec-list__item"><span>Environment</span><strong>${escapeHtml(config.environment)}</strong></li>
            <li class="spec-list__item"><span>Viewport</span><strong>${device.viewportWidth}×${device.viewportHeight} (${escapeHtml(device.category)})</strong></li>
            <li class="spec-list__item"><span>Identity Model</span><strong>Anonymous Guest</strong></li>
          </ul>
        </article>
      </section>

      <section class="pixel-panel btc-stack" aria-label="Game Mode Registry">
        <div>
          <span class="pixel-badge">Modular Game Mode Registry</span>
          <h2 class="pixel-subheading" style="margin-top: 8px;">Registered Launch Mode &amp; Reserved Expansion Slots</h2>
        </div>
        <div class="btc-grid btc-grid--3">
          ${gameModes
            .map((mode) => {
              const isPrimary = mode.id === 'big-two';
              return `
                <article class="mode-slot ${isPrimary ? 'mode-slot--primary' : 'mode-slot--reserved'}">
                  <span class="pixel-badge ${isPrimary ? '' : 'pixel-badge--muted'}">${escapeHtml(mode.status)}</span>
                  <strong class="pixel-subheading" style="margin: 0;">${escapeHtml(mode.name)}</strong>
                  <span class="text-muted" style="font-size: 0.82rem;">
                    ${isPrimary ? `ID: ${escapeHtml(mode.id)} · ${mode.minPlayers} Players · Engine deferred` : `Reserved Slot ${escapeHtml(mode.slot)}`}
                  </span>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}
