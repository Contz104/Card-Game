/**
 * Help & Rules Reference Page (Phase 1)
 */

import { BIG_TWO_RULES_SPEC } from '../../game-modes/big-two/rules/big-two-rules-spec.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderHelpPage() {
  return `
    <section class="pixel-panel btc-stack">
      <span class="pixel-badge">Rules Reference</span>
      <h1 class="pixel-heading">${escapeHtml(BIG_TWO_RULES_SPEC.title)}</h1>
      <ul class="spec-list">
        <li class="spec-list__item"><span>Players</span><strong>${BIG_TWO_RULES_SPEC.playerCount} players · ${BIG_TWO_RULES_SPEC.cardsPerPlayer} cards each</strong></li>
        <li class="spec-list__item"><span>Rank Order</span><strong>${escapeHtml(BIG_TWO_RULES_SPEC.rankOrderDisplay)}</strong></li>
        <li class="spec-list__item"><span>Suit Order</span><strong>${escapeHtml(BIG_TWO_RULES_SPEC.suitOrderDisplay)}</strong></li>
        <li class="spec-list__item"><span>Opening Play</span><strong>${escapeHtml(BIG_TWO_RULES_SPEC.openingRule)}</strong></li>
      </ul>
      <div>
        <h2 class="pixel-subheading text-gold">Supported Combinations (Implemented in Phase 6)</h2>
        <ul class="spec-list">
          ${BIG_TWO_RULES_SPEC.combinations
            .map((combo) => `<li class="spec-list__item"><span>${escapeHtml(combo)}</span></li>`)
            .join('')}
        </ul>
      </div>
    </section>
  `;
}
