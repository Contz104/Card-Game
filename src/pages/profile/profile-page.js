/**
 * BIG TWO CLUB — Player Profile UI Foundation (profile-page.js)
 * Phase 2 Section 10: Neutral empty states + interactive visual customization preview.
 * Persistent Firebase Auth & profile saving are implemented in Phase 3.
 */

import { AVATAR_CATALOG } from '../../assets/asset-manager.js';
import { renderPageHeader, renderStatCard } from '../../components/ui/ui-primitives.js';
import { escapeHtml } from '../../utils/formatters.js';
import { validateUsername } from '../../utils/validators.js';

export function renderProfilePage(ctx) {
  const { stateManager, assetManager, modalManager, toastManager } = ctx;
  const state = stateManager.getState();
  const currentAvatar = state.player?.avatarId || 'avatarGuest';
  const currentUsername = state.player?.username || 'Guest Player';

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    ${renderPageHeader({
      badge: 'Player Identity · Phase 3 Persistence Pending',
      title: 'Player Profile',
      subtitle: 'Preview your player identity card, stats structure, and pixel-art avatars.',
    })}

    <!-- Identity Summary Card -->
    <section class="pixel-panel pixel-panel--gold">
      <div class="btc-row" style="gap: var(--space-5); align-items: center;">
        <img
          id="profile-preview-avatar"
          src="${assetManager.getPath(currentAvatar)}"
          alt="Selected player pixel-art avatar"
          class="pixel-art"
          width="88"
          height="88"
          style="border: 3px solid var(--btc-gold); background: var(--btc-purple-dark);"
        />
        <div class="btc-stack" style="gap: var(--space-2); flex: 1; min-width: 220px;">
          <div class="btc-row" style="gap: 8px;">
            <h2 id="profile-preview-name" class="pixel-heading" style="margin: 0;">${escapeHtml(currentUsername)}</h2>
            <span class="pixel-badge pixel-badge--muted">Guest Preview</span>
          </div>
          <ul class="spec-list">
            <li class="spec-list__item"><span>Player ID</span><strong>Unassigned (Guest Mode)</strong></li>
            <li class="spec-list__item"><span>Registration Status</span><strong>Not Signed In · Phase 3 Auth</strong></li>
            <li class="spec-list__item"><span>Favourite Game Mode</span><strong>Malaysian Big Two</strong></li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Neutral Empty Statistics Grid -->
    <section class="pixel-panel btc-stack" aria-label="Player Statistics">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Match Statistics</h2>
      <div class="stat-grid">
        ${renderStatCard({ label: 'Total Matches', value: '0' })}
        ${renderStatCard({ label: 'Wins', value: '0' })}
        ${renderStatCard({ label: 'Losses', value: '0' })}
        ${renderStatCard({ label: 'Win Rate', value: '—' })}
      </div>
      <p class="text-muted" style="margin: 0; font-size: 0.84rem;">
        Statistics will populate automatically from completed online matches once authenticated play is enabled.
      </p>
    </section>

    <!-- Visual Customization Preview -->
    <section class="pixel-panel btc-stack" aria-label="Profile Customization Preview">
      <div>
        <span class="pixel-badge pixel-badge--purple">Visual Preview</span>
        <h2 class="pixel-subheading" style="margin-top: 8px;">Customize Identity</h2>
      </div>

      <form id="profile-customize-form" class="btc-form" novalidate>
        <div class="btc-field">
          <label class="btc-field__label" for="profile-username-input">Display Username</label>
          <input
            id="profile-username-input"
            type="text"
            class="btc-input"
            maxlength="24"
            value="${escapeHtml(currentUsername)}"
            placeholder="Enter username (2–24 characters)"
            autocomplete="username"
            aria-describedby="profile-username-error"
          />
          <span id="profile-username-error" class="btc-field__error" role="alert" hidden></span>
        </div>

        <div class="btc-field">
          <span class="btc-field__label">Select Pixel-Art Avatar (Preview)</span>
          <div class="avatar-grid" role="radiogroup" aria-label="Avatar Selection">
            ${AVATAR_CATALOG.map(
              (av) => `
                <button
                  type="button"
                  class="avatar-option ${av.id === currentAvatar ? 'is-selected' : ''}"
                  data-avatar-id="${escapeHtml(av.id)}"
                  role="radio"
                  aria-checked="${av.id === currentAvatar ? 'true' : 'false'}"
                >
                  <img src="${assetManager.getPath(av.id)}" alt="${escapeHtml(av.label)}" class="pixel-art" width="48" height="48" />
                  <span class="avatar-option__label">${escapeHtml(av.label)}</span>
                </button>
              `
            ).join('')}
          </div>
        </div>

        <div class="btc-row">
          <button type="submit" class="pixel-btn pixel-btn--gold">Save Profile</button>
        </div>
      </form>
    </section>
  `;

  let selectedAvatar = currentAvatar;
  const previewAvatarImg = container.querySelector('#profile-preview-avatar');
  const previewNameEl = container.querySelector('#profile-preview-name');
  const usernameInput = container.querySelector('#profile-username-input');
  const usernameError = container.querySelector('#profile-username-error');

  container.querySelectorAll('[data-avatar-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedAvatar = btn.getAttribute('data-avatar-id');
      container.querySelectorAll('[data-avatar-id]').forEach((other) => {
        const active = other.getAttribute('data-avatar-id') === selectedAvatar;
        other.classList.toggle('is-selected', active);
        other.setAttribute('aria-checked', active ? 'true' : 'false');
      });
      if (previewAvatarImg) {
        previewAvatarImg.src = assetManager.getPath(selectedAvatar);
      }
      toastManager.info(`Previewing avatar: ${selectedAvatar.replace(/^avatar/, '')}`);
    });
  });

  usernameInput?.addEventListener('input', () => {
    const check = validateUsername(usernameInput.value);
    if (!check.valid) {
      usernameError.textContent = check.error;
      usernameError.hidden = false;
      usernameInput.classList.add('btc-input--invalid');
    } else {
      usernameError.hidden = true;
      usernameError.textContent = '';
      usernameInput.classList.remove('btc-input--invalid');
      if (previewNameEl) previewNameEl.textContent = check.normalized;
    }
  });

  container.querySelector('#profile-customize-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const check = validateUsername(usernameInput.value);
    if (!check.valid) {
      usernameError.textContent = check.error;
      usernameError.hidden = false;
      usernameInput.classList.add('btc-input--invalid');
      toastManager.error(check.error);
      usernameInput.focus();
      return;
    }

    modalManager.openUnavailable({
      title: 'Profile Saving Unlocks in Phase 3',
      message:
        'Your username and pixel-art avatar selection look great! Persistent account profiles powered by Firebase Authentication and Realtime Database will be enabled in Phase 3.',
    });
  });

  return container;
}
