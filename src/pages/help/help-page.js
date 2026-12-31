/**
 * BIG TWO CLUB — Help & Rules Page (help-page.js)
 * Phase 2 Section 13: Getting Started, Malaysian Big Two, Controls, and FAQ.
 */

import { BIG_TWO_CONFIG } from '../../game-modes/big-two/config/big-two-config.js';
import { renderPageHeader } from '../../components/ui/ui-primitives.js';

export function renderHelpPage(ctx) {
  const { assetManager } = ctx;

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    ${renderPageHeader({
      badge: 'Official Guide · BIG TWO CLUB Default Ruleset',
      title: 'Help & Rules',
      subtitle: 'Everything you need to get started and master Malaysian Big Two (Dai Di).',
    })}

    <!-- Quick Jump Tabs -->
    <nav class="help-tabs" aria-label="Help Sections">
      <button type="button" class="help-tab is-active" data-help-tab="getting-started">A. Getting Started</button>
      <button type="button" class="help-tab" data-help-tab="big-two-rules">B. Malaysian Big Two</button>
      <button type="button" class="help-tab" data-help-tab="controls">C. Controls</button>
      <button type="button" class="help-tab" data-help-tab="faq">D. FAQ</button>
    </nav>

    <!-- Section A: Getting Started -->
    <section class="pixel-panel btc-stack" data-help-panel="getting-started">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">A. Getting Started</h2>
      <ol class="spec-list">
        <li class="spec-list__item"><span><strong>1. Open the Website</strong></span><span class="text-muted">Works directly in Chrome, Edge, Firefox, or Safari on PC, Android, and iOS — no app install needed.</span></li>
        <li class="spec-list__item"><span><strong>2. Player Identity (Phase 3)</strong></span><span class="text-muted">Enter quickly as a guest via Anonymous Auth or link an account later without complicated registration.</span></li>
        <li class="spec-list__item"><span><strong>3. Create a Private Room (Phase 4)</strong></span><span class="text-muted">Choose Malaysian Big Two and generate a unique 6-character room code.</span></li>
        <li class="spec-list__item"><span><strong>4. Share Room Code</strong></span><span class="text-muted">Copy and send the code to 3 friends so all 4 seats are filled.</span></li>
        <li class="spec-list__item"><span><strong>5. Join a Friend's Room</strong></span><span class="text-muted">Open Join Room, enter the 6-character code, mark Ready, and play!</span></li>
      </ol>
    </section>

    <!-- Section B: Malaysian Big Two -->
    <section class="pixel-panel btc-stack" data-help-panel="big-two-rules" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">B. Malaysian Big Two (Dai Di)</h2>
      <p class="text-muted" style="margin: 0;">
        <strong>Objective:</strong> Be the first of <strong>4 players</strong> to play all <strong>13 cards</strong> from a standard <strong>52-card deck</strong> (no Jokers).
      </p>

      <div>
        <h3 class="pixel-subheading">Card Ranking (Lowest → Highest)</h3>
        <div class="rank-strip" aria-label="Card ranks from 3 lowest to 2 highest">
          ${BIG_TWO_CONFIG.rankOrder
            .map(
              (rank) =>
                `<span class="rank-chip ${rank === '2' ? 'rank-chip--top' : ''}">${rank}</span>`
            )
            .join('')}
        </div>
      </div>

      <div>
        <h3 class="pixel-subheading">Suit Ranking (Lowest → Highest)</h3>
        <div class="btc-row">
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getPath('suitDiamond')}" alt="" width="14" height="14" class="pixel-art" /> Diamonds (Lowest)</span>
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getPath('suitClub')}" alt="" width="14" height="14" class="pixel-art" /> Clubs</span>
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getPath('suitHeart')}" alt="" width="14" height="14" class="pixel-art" /> Hearts</span>
          <span class="pixel-badge"><img src="${assetManager.getPath('suitSpade')}" alt="" width="14" height="14" class="pixel-art" /> Spades (Highest · 2♠ Top Card)</span>
        </div>
      </div>

      <div>
        <h3 class="pixel-subheading">Valid Combinations</h3>
        <ul class="spec-list">
          <li class="spec-list__item"><span><strong>Opening Play</strong></span><span class="text-muted">Holder of 3♦ starts and must include 3♦ (single or combination).</span></li>
          <li class="spec-list__item"><span><strong>Single (1 card)</strong></span><span class="text-muted">Compare rank first, then suit.</span></li>
          <li class="spec-list__item"><span><strong>Pair (2 equal ranks)</strong></span><span class="text-muted">Compare pair rank, then highest suit in the pair.</span></li>
          <li class="spec-list__item"><span><strong>Three of a Kind (3 equal ranks)</strong></span><span class="text-muted">Compare triple rank.</span></li>
          <li class="spec-list__item"><span><strong>Five-Card Hierarchy</strong></span><span class="text-muted">Straight &lt; Flush &lt; Full House &lt; Four of a Kind &lt; Straight Flush.</span></li>
          <li class="spec-list__item"><span><strong>Passing &amp; Trick Reset</strong></span><span class="text-muted">Pass when you cannot or choose not to beat the table. After 3 consecutive passes, the table clears and the last valid player leads.</span></li>
          <li class="spec-list__item"><span><strong>Winning Condition</strong></span><span class="text-muted">The match ends immediately when a player empties all 13 cards.</span></li>
        </ul>
      </div>
    </section>

    <!-- Section C: Controls -->
    <section class="pixel-panel btc-stack" data-help-panel="controls" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">C. Controls &amp; Table Indicators</h2>
      <ul class="spec-list">
        <li class="spec-list__item"><span><strong>Selecting Cards</strong></span><span class="text-muted">Click (desktop) or tap (mobile) cards to raise/select them; click or tap again to deselect.</span></li>
        <li class="spec-list__item"><span><strong>Playing Cards</strong></span><span class="text-muted">Once selected cards form a legal combination, press Play Cards to submit for server validation.</span></li>
        <li class="spec-list__item"><span><strong>Passing</strong></span><span class="text-muted">Press Pass during your turn (disabled on opening 3♦ play or fresh trick leads).</span></li>
        <li class="spec-list__item"><span><strong>Player Indicators</strong></span><span class="text-muted">Gold/purple borders highlight the active turn; badges display each opponent's remaining card count and connection status without revealing their private cards.</span></li>
      </ul>
    </section>

    <!-- Section D: FAQ -->
    <section class="pixel-panel btc-stack" data-help-panel="faq" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">D. Frequently Asked Questions</h2>
      <div class="btc-stack" style="gap: var(--space-3);">
        <article class="faq-item">
          <h3 class="pixel-subheading text-gold">Why do some Malaysian groups play slightly different Flush or Straight rules?</h3>
          <p class="text-muted" style="margin: 0;">
            Malaysian Big Two has popular house-rule variations (such as suit-first vs rank-first Flushes and Ace-low straights). BIG TWO CLUB uses a single clear default ruleset at launch (Flush compares suit first; 5-card hierarchy Straight &lt; Flush &lt; Full House &lt; Four of a Kind &lt; Straight Flush), and keeps comparison rules modular for future house-rule toggles.
          </p>
        </article>
        <article class="faq-item">
          <h3 class="pixel-subheading text-gold">Is there any real-money gambling or betting?</h3>
          <p class="text-muted" style="margin: 0;">
            No. BIG TWO CLUB is 100% free social entertainment with zero deposits, zero cash-out, and no real-money currency.
          </p>
        </article>
        <article class="faq-item">
          <h3 class="pixel-subheading text-gold">Can opponents ever see my cards?</h3>
          <p class="text-muted" style="margin: 0;">
            No. Private player hands are strictly isolated per authenticated player UID in Firebase security rules and managed by trusted backend validation.
          </p>
        </article>
      </div>
    </section>
  `;

  const tabs = container.querySelectorAll('[data-help-tab]');
  const panels = container.querySelectorAll('[data-help-panel]');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-help-tab');
      tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      panels.forEach((panel) => {
        panel.hidden = panel.getAttribute('data-help-panel') !== targetId;
      });
    });
  });

  return container;
}
