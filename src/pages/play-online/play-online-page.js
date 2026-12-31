/**
 * BIG TWO CLUB — Play Online / Matchmaking Screen Placeholder (play-online-page.js)
 * Honest development state — no fake online player counts or simulated queues.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderEmptyState, renderPageHeader } from '../../components/ui/ui-primitives.js';

export function renderPlayOnlinePage(ctx) {
  const { assetManager } = ctx;

  return `
    <div class="btc-stack page-enter">
      ${renderPageHeader({
        badge: 'Online Matchmaking · Planned',
        title: 'Play Online',
        subtitle: 'Public online matchmaking will be introduced after private 4-player rooms are completed.',
      })}

      <section class="pixel-panel pixel-panel--gold btc-stack">
        ${renderEmptyState({
          imageSrc: assetManager.getPath('modeBigTwo'),
          imageAlt: 'Malaysian Big Two pixel-art cards',
          title: 'Public Matchmaking Not Yet Active',
          description:
            'BIG TWO CLUB is focusing on private room play with friends first (Phase 4). No fake lobbies or simulated bots are used here.',
          actionHtml: `
            <div class="btc-row" style="justify-content: center; margin-top: 8px;">
              <button type="button" class="pixel-btn pixel-btn--gold" data-route="${APP_ROUTES.CREATE_ROOM}">Preview Create Room</button>
              <button type="button" class="pixel-btn" data-route="${APP_ROUTES.JOIN_ROOM}">Preview Join Room</button>
              <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.GAME_MODES}">View Game Modes</button>
            </div>
          `,
        })}
      </section>
    </div>
  `;
}
