/**
 * Home Page Shell (Phase 1 — Technical Foundation Overview)
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { escapeHtml, formatModeStatus } from '../../utils/formatters.js';

export function renderHomePage(ctx) {
  const { config, stateManager, gameModeRegistry, assetManager } = ctx;
  const state = stateManager.getState();
  const modes = gameModeRegistry.listWithReservedSlots();

  return `
    <div class="btc-stack">
      <section class="pixel-panel pixel-panel--gold hero-banner">
        <div>
          <div class="hero-banner__suits" aria-hidden="true">
            <img src="${assetManager.getPath('suitDiamond')}" alt="" class="hero-banner__suit-icon pixel-art" />
            <img src="${assetManager.getPath('suitClub')}" alt="" class="hero-banner__suit-icon pixel-art" />
            <img src="${assetManager.getPath('suitHeart')}" alt="" class="hero-banner__suit-icon pixel-art" />
            <img src="${assetManager.getPath('suitSpade')}" alt="" class="hero-banner__suit-icon pixel-art" />
          </div>
          <span class="pixel-badge">Phase ${escapeHtml(config.phase)} · Technical Foundation</span>
          <h1 class="pixel-heading" style="margin-top: 12px;">${escapeHtml(config.projectName)}</h1>
          <p class="text-muted" style="margin: 0 0 18px;">
            Modular online multiplayer playing card platform by <strong class="text-gold">${escapeHtml(config.studio)}</strong>.
            Running cleanly in <strong>${escapeHtml(config.environment)}</strong> mode.
          </p>
          <div class="btc-row">
            <button type="button" class="pixel-btn pixel-btn--gold" data-route="${APP_ROUTES.LOBBY}">Room &amp; Mode Architecture</button>
            <button type="button" class="pixel-btn" data-route="${APP_ROUTES.HELP}">Rules &amp; Docs</button>
            <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.SETTINGS}">Preferences</button>
          </div>
        </div>

        <div class="hero-banner__showcase">
          <img
            src="${assetManager.getPath('cardBackPreview')}"
            alt="BIG TWO CLUB pixel-art card back preview"
            class="pixel-art"
            width="96"
            height="136"
          />
          <span class="pixel-badge pixel-badge--purple">Black · Gold · Mystic Purple</span>
        </div>
      </section>

      <section class="btc-grid btc-grid--3">
        <article class="pixel-panel">
          <h2 class="pixel-subheading text-gold">Firebase Status</h2>
          <p class="text-muted" style="margin: 0;">
            Status: <strong>${escapeHtml(state.firebaseStatus)}</strong>.<br />
            ${
              state.firebaseStatus === 'initialized'
                ? 'Firebase client SDK initialized from environment config.'
                : 'Awaiting Firebase project credentials in <code>.env.local</code>. Local foundation testing works without pretending to be online.'
            }
          </p>
        </article>

        <article class="pixel-panel">
          <h2 class="pixel-subheading text-gold">Core Modules</h2>
          <p class="text-muted" style="margin: 0;">
            Event Bus, State Manager, Error Handler, Logger, Asset Manager, and Game Mode Registry initialized.
          </p>
        </article>

        <article class="pixel-panel">
          <h2 class="pixel-subheading text-gold">Responsive Viewport</h2>
          <p class="text-muted" style="margin: 0;">
            Detected: <strong>${escapeHtml(state.device.category)}</strong> (${state.device.viewportWidth}×${state.device.viewportHeight}, ${escapeHtml(state.device.orientation)}).
          </p>
        </article>
      </section>

      <section class="pixel-panel btc-stack">
        <div>
          <span class="pixel-badge">Modular Game Mode Registry</span>
          <h2 class="pixel-subheading" style="margin-top: 8px;">Registered &amp; Reserved Game Modes</h2>
        </div>
        <div class="btc-grid btc-grid--2">
          ${modes
            .map((mode) => {
              const isPlanned = mode.status === 'planned';
              return `
                <article class="mode-card ${isPlanned ? 'mode-card--planned' : 'mode-card--reserved'}">
                  <div>
                    <span class="pixel-badge ${isPlanned ? '' : 'pixel-badge--muted'}">
                      ${escapeHtml(formatModeStatus(mode.status))}
                    </span>
                    <h3 class="pixel-subheading" style="margin-top: 8px;">${escapeHtml(mode.name)}</h3>
                    <p class="text-muted" style="margin: 0; font-size: 0.88rem;">${escapeHtml(mode.description)}</p>
                  </div>
                  <div class="pixel-mono text-muted">
                    ${mode.minPlayers ? `Players: ${mode.minPlayers}–${mode.maxPlayers} · ID: ${escapeHtml(mode.id)}` : `Reserved Slot ${escapeHtml(mode.slot)}`}
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    </div>
  `;
}
