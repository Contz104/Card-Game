/**
 * BIG TWO CLUB — Lobby Overview Page (lobby-page.js)
 * Clean Phase 2 bridge pointing to Create Room & Join Room UIs (online sync in Phase 4).
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderPageHeader } from '../../components/ui/ui-primitives.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderLobbyPage(ctx) {
  const { roomService } = ctx;
  const status = roomService.getStatus();

  return `
    <div class="btc-stack page-enter">
      ${renderPageHeader({
        badge: '4-Player Lobby · Phase 4 Pending',
        title: 'Multiplayer Lobby',
        subtitle: 'Create or join a private 4-player room once real-time room synchronization is wired in Phase 4.',
      })}

      <section class="pixel-panel btc-stack">
        <p class="text-muted" style="margin: 0;">${escapeHtml(status.note)}</p>
        <ul class="spec-list">
          <li class="spec-list__item"><span>Firebase Realtime Database</span><strong>${status.ready ? 'SDK Initialized' : 'Awaiting .env.local'}</strong></li>
          <li class="spec-list__item"><span>Players Required (Malaysian Big Two)</span><strong>4 Players</strong></li>
          <li class="spec-list__item"><span>Private Hand Security</span><strong>Owner-only (auth.uid == $playerId)</strong></li>
        </ul>
        <div class="btc-row">
          <button type="button" class="pixel-btn pixel-btn--gold" data-route="${APP_ROUTES.CREATE_ROOM}">Create Room UI</button>
          <button type="button" class="pixel-btn" data-route="${APP_ROUTES.JOIN_ROOM}">Join Room UI</button>
        </div>
      </section>
    </div>
  `;
}
