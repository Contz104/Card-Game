/**
 * Game Mode Architecture Boundary Page (Phase 1)
 */

import { escapeHtml, formatModeStatus } from '../../utils/formatters.js';

export function renderGamePage(ctx) {
  const { gameModeRegistry } = ctx;
  const bigTwo = gameModeRegistry.get('big-two');

  return `
    <section class="pixel-panel btc-stack">
      <div>
        <span class="pixel-badge">Game Mode Layer</span>
        <h1 class="pixel-heading" style="margin-top: 10px;">${escapeHtml(bigTwo?.name || 'Malaysian Big Two')}</h1>
        <p class="text-muted" style="margin: 0;">
          Status: <strong class="text-gold">${escapeHtml(formatModeStatus(bigTwo?.status))}</strong>.
          Per Phase 1 restrictions, Big Two card combinations, deck dealing, and gameplay table UI are deferred to later phases.
        </p>
      </div>
      <ul class="spec-list">
        <li class="spec-list__item"><span>Mode ID</span><strong>${escapeHtml(bigTwo?.id)}</strong></li>
        <li class="spec-list__item"><span>Players Required</span><strong>${bigTwo?.minPlayers} – ${bigTwo?.maxPlayers}</strong></li>
        <li class="spec-list__item"><span>Deck Size</span><strong>${bigTwo?.config.deckSize} cards (No Jokers)</strong></li>
        <li class="spec-list__item"><span>Opening Card</span><strong>${escapeHtml(bigTwo?.config.openingCard)}</strong></li>
      </ul>
    </section>
  `;
}
