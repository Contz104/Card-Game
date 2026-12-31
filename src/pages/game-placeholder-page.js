/**
 * BIG TWO CLUB — Lobby-to-Game Transition Placeholder Screen (game-placeholder-page.js)
 * Phase 4 Section 13:
 * Shown once all 4 players are connected, ready, and the host presses START GAME.
 * Card dealing & Malaysian Big Two gameplay engine are implemented in Phase 5 & Phase 6.
 */

import { escapeHtml, formatIsoTime } from '../utils/formatters.js';

export function renderGamePlaceholderPage({ roomService, assetManager, notifications, onNavigate }) {
  const room = roomService.getCurrentRoom();
  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';

  if (!room) {
    container.innerHTML = `
      <section class="pixel-panel btc-stack" style="text-align: center; align-items: center;">
        <h1 class="pixel-heading">No Active Match</h1>
        <button type="button" class="pixel-btn pixel-btn--gold" data-route="home">Return to Main Menu</button>
      </section>
    `;
    return container;
  }

  const seated = [1, 2, 3, 4].map((s) => room.players[s]).filter(Boolean);

  container.innerHTML = `
    <section class="pixel-panel pixel-panel--gold btc-stack" style="align-items: center; text-align: center;">
      <img src="${assetManager.getUrl('modeBigTwo')}" alt="Malaysian Big Two cards" class="pixel-art" width="192" height="128" />
      <span class="pixel-badge pixel-badge--success">Match Status: IN GAME · Room ${escapeHtml(room.roomCode)}</span>
      <h1 class="pixel-heading" style="margin: 0;">Malaysian Big Two — Match Started!</h1>
      <p class="text-muted" style="margin: 0; max-width: 540px;">
        All 4 players successfully transitioned from Lobby to Game at <strong>${escapeHtml(formatIsoTime(room.gameState?.startedAt))}</strong>.
        The 52-card pixel deck, card dealing, and Malaysian Big Two rules engine will plug into this screen in <strong>Phase 5 and Phase 6</strong>.
      </p>

      <div class="btc-grid btc-grid--2" style="width: 100%; max-width: 640px; text-align: left;">
        ${seated
          .map(
            (p) => `
              <div class="spec-list__item">
                <span>Seat ${p.seatNumber}: <strong>${escapeHtml(p.playerName)}</strong></span>
                <span class="pixel-mono text-gold">${p.sessionId === room.hostSessionId ? 'HOST' : 'SEATED'}</span>
              </div>
            `
          )
          .join('')}
      </div>

      <div class="btc-row" style="justify-content: center;">
        <button type="button" class="pixel-btn pixel-btn--ghost" id="btn-exit-game">Leave Match &amp; Return to Menu</button>
      </div>
    </section>
  `;

  container.querySelector('#btn-exit-game')?.addEventListener('click', async () => {
    await roomService.leaveRoom();
    notifications.info('Left match room.');
    onNavigate('home');
  });

  return container;
}
