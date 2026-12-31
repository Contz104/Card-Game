/**
 * BIG TWO CLUB — MatchHistoryPage (src/pages/match-history-page.js)
 * Phase 7 Sections 3 & 4:
 * Temporary Anonymous Guest Session Match History with filters (All, Human, AI, Wins, Losses),
 * sorting (Most Recent, Oldest), Match Details modal, Clear History action, and empty state.
 */

import { renderMatchHistoryCard } from '../components/history/match-history-card.js';
import { escapeHtml } from '../utils/formatters.js';

const FILTERS = Object.freeze([
  { id: 'all', label: 'All Matches' },
  { id: 'human', label: 'Human Matches' },
  { id: 'ai', label: 'AI Matches' },
  { id: 'wins', label: 'Wins' },
  { id: 'losses', label: 'Losses' },
]);

export function renderMatchHistoryPage({
  historyService,
  matchDetailsModal,
  confirmationModal,
  notifications,
}) {
  let activeFilter = 'all';
  let activeSort = 'recent';

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';

  const render = () => {
    const allMatches = historyService.listMatches({ filter: 'all', sort: activeSort });
    const filtered = historyService.listMatches({ filter: activeFilter, sort: activeSort });

    container.innerHTML = `
      <header class="page-header">
        <div>
          <span class="pixel-badge">Anonymous Guest Session · Max 50 Matches</span>
          <h1 class="pixel-heading" style="margin: 6px 0 0;">Match History</h1>
        </div>
        <div class="btc-row">
          ${
            allMatches.length > 0
              ? '<button type="button" id="btn-clear-history" class="pixel-btn pixel-btn--danger">Clear History</button>'
              : ''
          }
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">Main Menu</button>
        </div>
      </header>

      <section class="pixel-panel btc-stack" aria-label="Filter and Sort Match History">
        <div class="history-controls">
          <div class="btc-row" style="gap: 6px;" role="group" aria-label="Match Filters">
            ${FILTERS.map(
              (f) => `
                <button
                  type="button"
                  class="pixel-btn ${activeFilter === f.id ? 'pixel-btn--gold' : 'pixel-btn--ghost'} seat-card__mini-btn"
                  data-history-filter="${f.id}"
                  aria-pressed="${activeFilter === f.id}"
                >
                  ${escapeHtml(f.label)}
                </button>
              `
            ).join('')}
          </div>

          <div class="btc-row" style="gap: 8px;">
            <label for="history-sort-select" class="pixel-mono text-muted">Sort</label>
            <select id="history-sort-select" class="pixel-select">
              <option value="recent" ${activeSort === 'recent' ? 'selected' : ''}>Most Recent</option>
              <option value="oldest" ${activeSort === 'oldest' ? 'selected' : ''}>Oldest</option>
            </select>
          </div>
        </div>

        <p class="pixel-mono text-muted" style="margin: 0; font-size: 0.72rem;">
          Stored locally for your temporary guest session only — clearing browser storage or expiring your session resets this list.
        </p>
      </section>

      <section class="btc-stack" aria-label="Completed Matches List">
        ${
          filtered.length === 0
            ? `<div class="pixel-panel btc-stack" style="text-align: center; align-items: center;">
                 <span class="pixel-badge pixel-badge--muted">Empty</span>
                 <h2 class="pixel-subheading" style="margin: 0;">${allMatches.length === 0 ? 'No completed matches yet' : 'No matches match this filter'}</h2>
                 <p class="text-muted" style="margin: 0; max-width: 440px;">
                   ${
                     allMatches.length === 0
                       ? 'Finish a Malaysian Big Two match against friends or AI opponents to see your completed match records here.'
                       : 'Try selecting "All Matches" to view every completed match in this guest session.'
                   }
                 </p>
                 <div class="btc-row" style="justify-content: center;">
                   <button type="button" class="pixel-btn pixel-btn--gold" data-open-modal="create-room">Create Room</button>
                   <button type="button" class="pixel-btn" data-open-modal="join-room">Join Room</button>
                 </div>
               </div>`
            : filtered.map((match) => renderMatchHistoryCard({ match })).join('')
        }
      </section>
    `;

    container.querySelectorAll('[data-history-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-history-filter');
        render();
      });
    });

    container.querySelector('#history-sort-select')?.addEventListener('change', (e) => {
      activeSort = e.target.value === 'oldest' ? 'oldest' : 'recent';
      render();
    });

    container.querySelectorAll('[data-open-match-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const matchId = btn.getAttribute('data-open-match-detail');
        const record = historyService.getMatchById(matchId);
        if (record) matchDetailsModal.open(record);
      });
    });

    container.querySelector('#btn-clear-history')?.addEventListener('click', () => {
      confirmationModal.open({
        badge: 'Guest History',
        title: 'Clear Local Match History?',
        message: 'This removes all saved completed matches for your current guest session.',
        confirmLabel: 'Clear History',
        cancelLabel: 'Cancel',
        onConfirm: async () => {
          await historyService.clearHistory();
          notifications.info('Guest match history cleared.');
          render();
        },
      });
    });
  };

  render();

  // Attempt background sync with authoritative backend if connected
  historyService.syncFromBackend().then(() => render()).catch(() => {});

  return container;
}
