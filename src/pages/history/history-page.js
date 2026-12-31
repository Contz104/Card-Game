/**
 * BIG TWO CLUB — Game History UI Page (history-page.js)
 * Phase 2 Section 11: Structured match record columns + authentic empty state (zero fake records).
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { renderEmptyState, renderPageHeader } from '../../components/ui/ui-primitives.js';

export function renderHistoryPage(ctx) {
  const { assetManager } = ctx;

  return `
    <div class="btc-stack page-enter">
      ${renderPageHeader({
        badge: 'Match Records',
        title: 'Game History',
        subtitle: 'Completed online matches, opponents, outcomes, dates, and match durations appear here.',
      })}

      <section class="pixel-panel btc-stack" aria-label="Match History Table">
        <div class="history-header-bar" aria-hidden="true">
          <span>Game Mode</span>
          <span>Opponents</span>
          <span>Result</span>
          <span>Date</span>
          <span>Duration</span>
        </div>

        ${renderEmptyState({
          imageSrc: assetManager.getPath('emptyHistory'),
          imageAlt: 'Empty pixel-art card table',
          title: 'No matches played yet.',
          description:
            'Completed Malaysian Big Two matches will be recorded here automatically once real-time multiplayer matches are active.',
          actionHtml: `
            <div class="btc-row" style="justify-content: center; margin-top: 6px;">
              <button type="button" class="pixel-btn pixel-btn--gold" data-route="${APP_ROUTES.GAME_MODES}">Explore Game Modes</button>
              <button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.HELP}">Read Rules</button>
            </div>
          `,
        })}
      </section>
    </div>
  `;
}
