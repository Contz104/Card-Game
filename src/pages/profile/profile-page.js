/**
 * Player Profile Preparation Page (Phase 1)
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderProfilePage(ctx) {
  const status = ctx.authService.getStatus();
  return `
    <section class="pixel-panel btc-stack">
      <span class="pixel-badge">Phase 3 Preparation</span>
      <h1 class="pixel-heading">Player Profile &amp; Identity</h1>
      <p class="text-muted" style="margin: 0;">
        ${escapeHtml(status.note)}
      </p>
      <ul class="spec-list">
        <li class="spec-list__item"><span>Firebase Auth Configured</span><strong>${status.ready ? 'Yes' : 'Not yet configured'}</strong></li>
        <li class="spec-list__item"><span>Planned Auth Mode</span><strong>Firebase Anonymous Auth + Optional Account Linking</strong></li>
        <li class="spec-list__item"><span>Profile Data Path</span><strong>/users/{userId}</strong></li>
      </ul>
    </section>
  `;
}
