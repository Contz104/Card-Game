/**
 * Malaysian Big Two — Game Table UI Adapter (big-two-ui.js)
 *
 * Separated cleanly from BigTwoEngine (Master GDD Section 8 & Rule 6).
 * Phase 1 mounts the responsive table layout foundation; Phases 5 & 7
 * populate full 52-card pixel rendering and interactive play/pass controls.
 */

export function createBigTwoUI({ container, onNavigate } = {}) {
  return {
    mount() {
      if (!container) return;
      container.innerHTML = `
        <section class="btc-stack" aria-label="Malaysian Big Two Table Foundation">
          <div class="btc-row" style="justify-content: space-between;">
            <div>
              <span class="pixel-badge">Malaysian Big Two</span>
              <h1 class="pixel-heading" style="margin-top: 8px;">Game Table Layout Foundation</h1>
            </div>
            <button type="button" class="pixel-btn pixel-btn--ghost" data-route="play">Back to Play Hub</button>
          </div>

          <div class="table-stage" role="region" aria-label="Four-Player Card Table Layout">
            <div class="table-seat table-seat--top">
              <span class="pixel-subheading">Seat 3 (Top)</span>
              <span class="text-muted">Waiting for player · 13 cards</span>
            </div>

            <div class="table-seat table-seat--left">
              <span class="pixel-subheading">Seat 2 (Left)</span>
              <span class="text-muted">Waiting for player · 13 cards</span>
            </div>

            <div class="table-center">
              <span class="pixel-badge pixel-badge--purple">Center Trick Zone</span>
              <p class="text-muted" style="margin: 0;">
                Opening play must contain <strong class="text-gold">3♦</strong>. Active combination and turn indicator render here in Phase 7.
              </p>
            </div>

            <div class="table-seat table-seat--right">
              <span class="pixel-subheading">Seat 4 (Right)</span>
              <span class="text-muted">Waiting for player · 13 cards</span>
            </div>

            <div class="table-bottom">
              <div class="btc-row" style="justify-content: space-between;">
                <span class="pixel-subheading" style="margin: 0;">Seat 1 (Local Player)</span>
                <span class="pixel-badge">Phase 5/7 Hand Zone</span>
              </div>
              <div class="hand-tray">
                <span class="text-muted">Your private 13-card pixel hand will render here.</span>
              </div>
              <div class="table-actions">
                <button type="button" class="pixel-btn pixel-btn--gold" disabled>Play Cards</button>
                <button type="button" class="pixel-btn pixel-btn--ghost" disabled>Pass</button>
              </div>
            </div>
          </div>
        </section>
      `;

      if (typeof onNavigate === 'function') {
        container.querySelectorAll('[data-route]').forEach((el) => {
          el.addEventListener('click', () => onNavigate(el.getAttribute('data-route')));
        });
      }
    },
    unmount() {
      if (container) {
        container.innerHTML = '';
      }
    },
  };
}
