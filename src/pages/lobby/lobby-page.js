/**
 * Lobby & Multiplayer Preparation Page (Phase 1 Boundary)
 * Does not simulate fake online multiplayer (Phase 1 Section 15).
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderLobbyPage(ctx) {
  const { roomService, toastManager } = ctx;
  const status = roomService.getStatus();

  const section = document.createElement('section');
  section.className = 'pixel-panel btc-stack';
  section.innerHTML = `
    <div>
      <span class="pixel-badge">Phase 4 Preparation</span>
      <h1 class="pixel-heading" style="margin-top: 10px;">Multiplayer Lobby Architecture</h1>
      <p class="text-muted" style="margin: 0;">
        ${escapeHtml(status.note)} Online room creation, joining, and synchronization require Firebase Realtime Database and trusted backend handlers.
      </p>
    </div>

    <ul class="spec-list">
      <li class="spec-list__item"><span>Firebase Realtime Database Ready</span><strong>${status.ready ? 'Configured' : 'Awaiting .env.local credentials'}</strong></li>
      <li class="spec-list__item"><span>Required Players (Malaysian Big Two)</span><strong>4 Players</strong></li>
      <li class="spec-list__item"><span>Private Hand Security</span><strong>Denied to all except owner (auth.uid == $playerId)</strong></li>
    </ul>

    <div class="btc-row">
      <button type="button" class="pixel-btn pixel-btn--ghost" id="test-room-guard-btn">Test Service Guard</button>
    </div>
  `;

  section.querySelector('#test-room-guard-btn')?.addEventListener('click', async () => {
    try {
      await roomService.createRoom();
    } catch (error) {
      toastManager.show(error.userMessage || error.message, { variant: 'info' });
    }
  });

  return section;
}
