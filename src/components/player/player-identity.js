/**
 * BIG TWO CLUB — Reusable Player Identity Panel (player-identity.js)
 * Displays neutral guest identity until Phase 3 Firebase Auth supplies real user data.
 */

import { APP_ROUTES } from '../../config/app-config.js';
import { escapeHtml } from '../../utils/formatters.js';

export function renderPlayerIdentityPanel({ player, firebaseStatus, assetManager, showProfileButton = true }) {
  const username = player?.username || 'Guest Player';
  const avatarKey = player?.avatarId || 'avatarGuest';
  const avatarSrc = assetManager.getPath(avatarKey);
  const statusLabel =
    player?.authenticated
      ? 'Signed In'
      : firebaseStatus === 'initialized'
        ? 'Guest Mode · Auth Ready (Phase 3)'
        : 'Guest Mode · Offline Preview';

  return `
    <div class="player-identity" role="region" aria-label="Player identity">
      <div class="player-identity__info">
        <img
          src="${avatarSrc}"
          alt="${escapeHtml(username)} pixel-art avatar"
          class="player-identity__avatar pixel-art"
          width="52"
          height="52"
        />
        <div>
          <span class="player-identity__name">${escapeHtml(username)}</span>
          <span class="player-identity__status">${escapeHtml(statusLabel)}</span>
        </div>
      </div>
      ${
        showProfileButton
          ? `<button type="button" class="pixel-btn pixel-btn--ghost" data-route="${APP_ROUTES.PROFILE}">View Profile</button>`
          : ''
      }
    </div>
  `;
}
