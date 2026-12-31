/**
 * BIG TWO CLUB — Game Mode Selection Page (game-modes-page.js)
 * Phase 2 Section 5: Retrieves launch mode + 4 Coming Soon slots dynamically from GameModeRegistry.
 */

import { renderGameModeCard } from '../components/game-mode-card.js';

export function renderGameModesPage({ gameModeRegistry, assetManager }) {
  const allModes = gameModeRegistry.listAllWithReservedSlots();

  return `
    <div class="btc-stack page-enter">
      <header class="page-header">
        <div>
          <span class="pixel-badge">Modular Card Platform</span>
          <h1 class="pixel-heading" style="margin: 8px 0 4px;">Game Modes</h1>
          <p class="text-muted" style="margin: 0;">
            Malaysian Big Two (Dai Di) is our launch mode. Four expansion slots are reserved for future card games.
          </p>
        </div>
        <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">← Main Menu</button>
      </header>

      <section class="btc-grid btc-grid--2" aria-label="Game Modes">
        ${allModes
          .map((mode) =>
            renderGameModeCard({
              mode,
              isRegistered: gameModeRegistry.has(mode.id),
              assetManager,
            })
          )
          .join('')}
      </section>
    </div>
  `;
}
