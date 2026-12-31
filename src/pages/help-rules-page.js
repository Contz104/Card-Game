/**
 * BIG TWO CLUB — Help & Rules Page (help-rules-page.js)
 * Phase 2 Section 7: Official Malaysian Big Two GDD ruleset, room joining guide,
 * multiplayer overview, and FAQ (clearly labeling Malaysian house-rule variations).
 */

import { BIG_TWO_CONFIG } from '../game-modes/big-two/config.js';

export function renderHelpRulesPage({ assetManager }) {
  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    <header class="page-header">
      <div>
        <span class="pixel-badge">Official Ruleset · GDD Standard</span>
        <h1 class="pixel-heading" style="margin: 8px 0 4px;">Help &amp; Rules</h1>
        <p class="text-muted" style="margin: 0;">
          Learn Malaysian Big Two (Dai Di), how guest rooms work, and answers to common questions.
        </p>
      </div>
      <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">← Main Menu</button>
    </header>

    <nav class="help-tabs" aria-label="Help Sections">
      <button type="button" class="help-tab is-active" data-help-tab="how-to-play">How to Play &amp; Ranks</button>
      <button type="button" class="help-tab" data-help-tab="combinations">Combinations</button>
      <button type="button" class="help-tab" data-help-tab="multiplayer">Rooms &amp; Multiplayer</button>
      <button type="button" class="help-tab" data-help-tab="faq">Common Questions</button>
    </nav>

    <!-- Tab 1: How to Play & Basic Card Ranking -->
    <section class="pixel-panel btc-stack" data-help-panel="how-to-play">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">How to Play Malaysian Big Two (Dai Di)</h2>
      <p class="text-muted" style="margin: 0;">
        <strong>4 players</strong> compete using a standard <strong>52-card deck</strong> (no Jokers), dealt <strong>13 cards</strong> each.
        The first player to play all 13 cards wins immediately.
      </p>

      <div>
        <h3 class="pixel-subheading">Card Rank Order (Lowest → Highest)</h3>
        <div class="rank-strip" aria-label="Card ranks from 3 lowest to 2 highest">
          ${BIG_TWO_CONFIG.rankOrder
            .map((r) => `<span class="rank-chip ${r === '2' ? 'rank-chip--top' : ''}">${r}</span>`)
            .join('')}
        </div>
      </div>

      <div>
        <h3 class="pixel-subheading">Suit Ranking (Lowest → Highest)</h3>
        <div class="btc-row">
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getUrl('suitDiamond')}" alt="" width="14" height="14" class="pixel-art" /> Diamonds (♦ Lowest)</span>
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getUrl('suitClub')}" alt="" width="14" height="14" class="pixel-art" /> Clubs (♣)</span>
          <span class="pixel-badge pixel-badge--muted"><img src="${assetManager.getUrl('suitHeart')}" alt="" width="14" height="14" class="pixel-art" /> Hearts (♥)</span>
          <span class="pixel-badge"><img src="${assetManager.getUrl('suitSpade')}" alt="" width="14" height="14" class="pixel-art" /> Spades (♠ Highest · 2♠ Top Card)</span>
        </div>
      </div>

      <ul class="spec-list">
        <li class="spec-list__item"><span><strong>Opening Turn</strong></span><span class="text-muted">The player holding 3♦ goes first and must include 3♦ in their opening play.</span></li>
        <li class="spec-list__item"><span><strong>Passing &amp; Trick Reset</strong></span><span class="text-muted">Pass when you do not beat the current play. After 3 consecutive passes, the table clears and the last valid player leads a new combination.</span></li>
      </ul>
    </section>

    <!-- Tab 2: Combination Overview -->
    <section class="pixel-panel btc-stack" data-help-panel="combinations" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Card Combination Overview</h2>
      <ul class="spec-list">
        <li class="spec-list__item"><span><strong>Single (1 card)</strong></span><span class="text-muted">Compare rank first, then suit (3♦ lowest → 2♠ highest).</span></li>
        <li class="spec-list__item"><span><strong>Pair (2 equal ranks)</strong></span><span class="text-muted">Compare pair rank, then the highest suit inside the pair.</span></li>
        <li class="spec-list__item"><span><strong>Three of a Kind (3 equal ranks)</strong></span><span class="text-muted">Compare the triple rank.</span></li>
        <li class="spec-list__item"><span><strong>5-Card Hierarchy</strong></span><span class="text-muted">Straight &lt; Flush &lt; Full House &lt; Four of a Kind &lt; Straight Flush.</span></li>
      </ul>
      <ul class="spec-list">
        <li class="spec-list__item"><span><strong>Straight</strong></span><span class="text-muted">5 consecutive ranks; compare highest rank, then suit of highest card.</span></li>
        <li class="spec-list__item"><span><strong>Flush</strong> <em class="text-gold">(Malaysian House-Rule Note)</em></span><span class="text-muted">5 cards of the same suit. BIG TWO CLUB default compares suit first, then ranks highest to lowest.</span></li>
        <li class="spec-list__item"><span><strong>Full House</strong></span><span class="text-muted">3 of one rank + 2 of another; compare the triple rank.</span></li>
        <li class="spec-list__item"><span><strong>Four of a Kind</strong></span><span class="text-muted">4 matching cards + 1 kicker; compare the quad rank.</span></li>
        <li class="spec-list__item"><span><strong>Straight Flush</strong></span><span class="text-muted">5 consecutive cards of the same suit; compare highest rank, then suit.</span></li>
      </ul>
    </section>

    <!-- Tab 3: Room Joining & Multiplayer Overview -->
    <section class="pixel-panel btc-stack" data-help-panel="multiplayer" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Room Joining &amp; Multiplayer Overview</h2>
      <ul class="spec-list">
        <li class="spec-list__item"><span><strong>Instant Anonymous Guest Play</strong></span><span class="text-muted">No accounts, no registration, and no passwords. Simply pick a temporary display name (2–16 characters) whenever you create or join a room.</span></li>
        <li class="spec-list__item"><span><strong>Creating a Room</strong></span><span class="text-muted">Click Create Room, enter your name, choose Private or Public visibility, and share the generated 6-character room code with 3 friends (multiplayer backend connects in the next phase).</span></li>
        <li class="spec-list__item"><span><strong>Joining a Room</strong></span><span class="text-muted">Click Join Room, enter your temporary name and the host's 6-character room code.</span></li>
        <li class="spec-list__item"><span><strong>Fair Play &amp; Privacy</strong></span><span class="text-muted">Cards are dealt by the trusted backend and private hands are stored separately so other players can never see your hidden cards.</span></li>
      </ul>
    </section>

    <!-- Tab 4: Common Questions -->
    <section class="pixel-panel btc-stack" data-help-panel="faq" hidden>
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Common Questions</h2>
      <div class="btc-stack" style="gap: var(--space-3);">
        <article class="faq-card">
          <h3 class="pixel-subheading text-gold">Do I need an account to play?</h3>
          <p class="text-muted" style="margin: 0;">
            No! BIG TWO CLUB uses an anonymous guest session stored temporarily in your browser. You only enter a display name when creating or joining a room.
          </p>
        </article>
        <article class="faq-card">
          <h3 class="pixel-subheading text-gold">Why do Malaysian groups sometimes differ on Straight or Flush rules?</h3>
          <p class="text-muted" style="margin: 0;">
            <strong>Local Malaysian House Rules:</strong> Different groups vary on suit-first vs rank-first Flushes and special Ace-2 straight sequences. BIG TWO CLUB uses the documented GDD default ruleset at launch (suit-first Flush; standard ranking) and keeps comparison policies modular for future house-rule toggles.
          </p>
        </article>
        <article class="faq-card">
          <h3 class="pixel-subheading text-gold">Is there any real-money betting or gambling?</h3>
          <p class="text-muted" style="margin: 0;">
            Never. BIG TWO CLUB is 100% free social entertainment with zero real-money currency or betting.
          </p>
        </article>
      </div>
    </section>
  `;

  const tabs = container.querySelectorAll('[data-help-tab]');
  const panels = container.querySelectorAll('[data-help-panel]');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.getAttribute('data-help-tab');
      tabs.forEach((t) => t.classList.toggle('is-active', t === tab));
      panels.forEach((p) => {
        p.hidden = p.getAttribute('data-help-panel') !== target;
      });
    });
  });

  return container;
}
