/**
 * BIG TWO CLUB — Reusable Game Mode Card Component (game-mode-card.js)
 * Renders registered launch mode (Malaysian Big Two) and reserved Coming Soon slots.
 */

import { escapeHtml } from '../utils/formatters.js';

export function renderGameModeCard({ mode, isRegistered, assetManager }) {
  const artworkMap = {
    'big-two': 'modeBigTwo',
    'future-slot-02': 'modeSlot02',
    'future-slot-03': 'modeSlot03',
    'future-slot-04': 'modeSlot04',
    'future-slot-05': 'modeSlot05',
  };
  const artKey = artworkMap[mode.id] || 'cardBackPreview';
  const artUrl = assetManager.getUrl(artKey);

  if (isRegistered) {
    return `
      <article class="mode-card mode-card--featured" data-mode-id="${escapeHtml(mode.id)}">
        <div class="mode-card__art">
          <img src="${artUrl}" alt="${escapeHtml(mode.name)} pixel-art cards" class="pixel-art" width="192" height="128" />
        </div>
        <div class="btc-stack" style="gap: var(--space-3);">
          <div class="btc-row" style="gap: 8px;">
            <span class="pixel-badge pixel-badge--success">Launch Mode</span>
            <span class="pixel-badge pixel-badge--purple">${mode.minPlayers} Players</span>
          </div>
          <h2 class="pixel-heading" style="margin: 0;">${escapeHtml(mode.name)}</h2>
          <p class="text-muted" style="margin: 0;">${escapeHtml(mode.description)}</p>
          <div class="btc-row">
            <button type="button" class="pixel-btn pixel-btn--gold" data-open-modal="create-room">Create Room</button>
            <button type="button" class="pixel-btn pixel-btn--ghost" data-route="help">Read Rules</button>
          </div>
        </div>
      </article>
    `;
  }

  return `
    <article class="mode-card mode-card--reserved" data-mode-id="${escapeHtml(mode.id)}">
      <div class="mode-card__art">
        <img src="${artUrl}" alt="${escapeHtml(mode.name)} coming soon illustration" class="pixel-art" width="128" height="96" />
      </div>
      <div>
        <span class="pixel-badge pixel-badge--muted">Coming Soon</span>
        <h3 class="pixel-subheading" style="margin-top: 8px;">Game Mode ${escapeHtml(mode.slot || '')}</h3>
        <p class="text-muted" style="margin: 0; font-size: 0.84rem;">Reserved future card game slot.</p>
      </div>
      <div>
        <button type="button" class="pixel-btn pixel-btn--ghost" disabled aria-disabled="true">Coming Soon</button>
      </div>
    </article>
  `;
}
