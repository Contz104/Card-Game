/**
 * BIG TWO CLUB — Game Mode Selection Page (game-page.js)
 * Phase 2 Section 7: Retrieves modes dynamically from GameModeRegistry.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderPageHeader } from '../../components/ui/ui-primitives.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderGamePage(ctx) {
  const { gameModeRegistry, assetManager } = ctx;
  const allModes = gameModeRegistry.listWithReservedSlots();

  return `
    <div class="btc-stack page-enter">
      ${renderPageHeader({
        badge: 'Modular Game Mode Registry',
        title: 'Game Modes',
        subtitle: 'Select a card game mode. Malaysian Big Two is our launch focus; additional slots are reserved for future updates.',
      })}

      <section class="btc-grid btc-grid--2" aria-label="Available and Upcoming Game Modes">
        ${allModes
          .map((mode) => {
            const isRegistered = gameModeRegistry.has(mode.id);
            const artPath = mode.artworkKey ? assetManager.getPath(mode.artworkKey) : assetManager.getPath('cardBackPreview');

            if (isRegistered) {
              return `
                <article class="mode-card mode-card--featured" data-mode-id="${escapeHtml(mode.id)}">
                  <div class="mode-card__art">
                    <img
                      src="${artPath}"
                      alt="${escapeHtml(mode.name)} pixel-art card illustration"
                      class="pixel-art"
                      width="192"
                      height="128"
                    />
                  </div>
                  <div class="btc-stack" style="gap: var(--space-3);">
                    <div class="btc-row" style="gap: 8px;">
                      <span class="pixel-badge pixel-badge--success">${escapeHtml(mode.previewStatusLabel || 'Available for development preview')}</span>
                      <span class="pixel-badge pixel-badge--purple">${mode.minPlayers} Players</span>
                    </div>
                    <h2 class="pixel-heading" style="margin: 0;">${escapeHtml(mode.name)}</h2>
                    <p class="text-muted" style="margin: 0;">${escapeHtml(mode.description)}</p>
                    <div class="btc-row">
                      <button type="button" class="pixel-btn pixel-btn--gold" data-route="${APP_ROUTES.CREATE_ROOM}">Play (Room Preview)</button>
                      <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.HELP}">Read Rules</button>
                    </div>
                  </div>
                </article>
              `;
            }

            return `
              <article class="mode-card mode-card--reserved" data-mode-id="${escapeHtml(mode.id)}">
                <div class="mode-card__art">
                  <img
                    src="${artPath}"
                    alt="${escapeHtml(mode.name)} coming soon illustration"
                    class="pixel-art"
                    width="128"
                    height="96"
                  />
                </div>
                <div>
                  <span class="pixel-badge pixel-badge--muted">Coming Soon</span>
                  <h2 class="pixel-subheading" style="margin-top: 8px;">${escapeHtml(mode.name)}</h2>
                  <p class="text-muted" style="margin: 0; font-size: 0.85rem;">${escapeHtml(mode.description)}</p>
                </div>
                <div>
                  <button type="button" class="pixel-btn pixel-btn--ghost" disabled aria-disabled="true">Coming Soon</button>
                </div>
              </article>
            `;
          })
          .join('')}
      </section>
    </div>
  `;
}
