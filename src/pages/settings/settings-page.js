/**
 * BIG TWO CLUB — Complete Settings Page (settings-page.js)
 * Phase 2 Section 12: General, Display, and Gameplay Preferences backed by SettingsStore.
 */

import { renderPageHeader, renderToggleRow } from '../../components/ui/ui-primitives.js';

export function renderSettingsPage(ctx) {
  const { settingsStore, modalManager, toastManager } = ctx;
  const s = settingsStore.getAll();

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';
  container.innerHTML = `
    ${renderPageHeader({
      badge: 'Saved Locally · Profile Sync Ready',
      title: 'Settings',
      subtitle: 'Customize audio, display effects, accessibility, and card gameplay preferences.',
    })}

    <!-- General Settings -->
    <section class="pixel-panel btc-stack" aria-label="General Settings">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">General Settings</h2>
      <div>
        ${renderToggleRow({
          key: 'soundEffects',
          label: 'Sound Effects',
          description: 'Enable lightweight retro card and button sound effects.',
          checked: s.soundEffects,
        })}

        <div class="setting-row">
          <div>
            <label class="pixel-subheading" for="set-music-vol" style="display: block; margin-bottom: 2px;">Music Volume</label>
            <span class="text-muted" style="font-size: 0.84rem;">Background club ambience volume level.</span>
          </div>
          <div class="btc-slider-wrap">
            <input id="set-music-vol" class="btc-slider" type="range" min="0" max="100" value="${s.musicVolume}" data-setting-range="musicVolume" />
            <span class="pixel-mono text-gold" id="val-musicVolume">${s.musicVolume}%</span>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <label class="pixel-subheading" for="set-ui-vol" style="display: block; margin-bottom: 2px;">Interface Volume</label>
            <span class="text-muted" style="font-size: 0.84rem;">Volume for menu clicks, turns, and notifications.</span>
          </div>
          <div class="btc-slider-wrap">
            <input id="set-ui-vol" class="btc-slider" type="range" min="0" max="100" value="${s.interfaceVolume}" data-setting-range="interfaceVolume" />
            <span class="pixel-mono text-gold" id="val-interfaceVolume">${s.interfaceVolume}%</span>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <label class="pixel-subheading" for="set-anim-level" style="display: block; margin-bottom: 2px;">Animation Settings</label>
            <span class="text-muted" style="font-size: 0.84rem;">Adjust menu transitions and card hover animations.</span>
          </div>
          <select id="set-anim-level" class="btc-select" style="max-width: 210px;" data-setting-select="animationLevel">
            <option value="full" ${s.animationLevel === 'full' ? 'selected' : ''}>Full Animations</option>
            <option value="subtle" ${s.animationLevel === 'subtle' ? 'selected' : ''}>Subtle (Fast)</option>
            <option value="off" ${s.animationLevel === 'off' ? 'selected' : ''}>Off</option>
          </select>
        </div>

        <div class="setting-row">
          <div>
            <label class="pixel-subheading" for="set-language" style="display: block; margin-bottom: 2px;">Language</label>
            <span class="text-muted" style="font-size: 0.84rem;">Preferred interface language (additional translations expand later).</span>
          </div>
          <select id="set-language" class="btc-select" style="max-width: 210px;" data-setting-select="language">
            <option value="en" ${s.language === 'en' ? 'selected' : ''}>English (Default)</option>
            <option value="ms" ${s.language === 'ms' ? 'selected' : ''}>Bahasa Melayu (Planned)</option>
          </select>
        </div>
      </div>
    </section>

    <!-- Display Settings -->
    <section class="pixel-panel btc-stack" aria-label="Display Settings">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Display &amp; Accessibility</h2>
      <div>
        ${renderToggleRow({
          key: 'pixelArtEffects',
          label: 'Pixel Art Effects',
          description: 'Show subtle pixel-grid backdrop and stepped shadows.',
          checked: s.pixelArtEffects,
        })}
        ${renderToggleRow({
          key: 'compactInterface',
          label: 'Compact Interface',
          description: 'Tighten card and panel padding for smaller displays.',
          checked: s.compactInterface,
        })}
        ${renderToggleRow({
          key: 'reducedMotion',
          label: 'Reduced Motion',
          description: 'Disable non-essential animations across the entire site.',
          checked: s.reducedMotion,
        })}
        ${renderToggleRow({
          key: 'highContrast',
          label: 'High Contrast',
          description: 'Increase border and text contrast for easier reading.',
          checked: s.highContrast,
        })}
        ${renderToggleRow({
          key: 'largerText',
          label: 'Larger Text',
          description: 'Increase base body copy font size.',
          checked: s.largerText,
        })}
      </div>
    </section>

    <!-- Gameplay Preferences -->
    <section class="pixel-panel btc-stack" aria-label="Gameplay Preferences">
      <h2 class="pixel-subheading text-gold" style="margin: 0;">Gameplay Preferences</h2>
      <div>
        <div class="setting-row">
          <div>
            <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">Card Selection Behaviour</strong>
            <span class="text-muted" style="font-size: 0.84rem;">Choose how cards respond when tapped or clicked.</span>
          </div>
          <div class="btc-radio-group" role="radiogroup" aria-label="Card Selection Behaviour">
            <label class="btc-check-row">
              <input type="radio" name="cardSelectionMode" value="single-tap" ${s.cardSelectionMode === 'single-tap' ? 'checked' : ''} />
              <span>Single Tap / Click</span>
            </label>
            <label class="btc-check-row">
              <input type="radio" name="cardSelectionMode" value="double-confirm" ${s.cardSelectionMode === 'double-confirm' ? 'checked' : ''} />
              <span>Confirm Before Play</span>
            </label>
          </div>
        </div>

        ${renderToggleRow({
          key: 'quickMessages',
          label: 'Quick Messages',
          description: 'Enable quick preset phrases during multiplayer matches.',
          checked: s.quickMessages,
        })}
        ${renderToggleRow({
          key: 'chatVisibility',
          label: 'Chat Visibility',
          description: 'Display room chat panel inside lobbies and matches.',
          checked: s.chatVisibility,
        })}
      </div>

      <div class="btc-row" style="justify-content: flex-end; padding-top: var(--space-2);">
        <button type="button" class="pixel-btn pixel-btn--danger" id="btn-reset-settings">Reset All Settings</button>
      </div>
    </section>
  `;

  // Toggle buttons
  container.querySelectorAll('[data-setting-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-setting-toggle');
      const next = !settingsStore.get(key);
      settingsStore.set(key, next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = next ? 'ON' : 'OFF';
      toastManager.success(`Saved setting (${key}: ${next ? 'ON' : 'OFF'}).`);
    });
  });

  // Volume sliders
  container.querySelectorAll('[data-setting-range]').forEach((slider) => {
    slider.addEventListener('input', () => {
      const key = slider.getAttribute('data-setting-range');
      const value = Number(slider.value);
      settingsStore.set(key, value);
      const out = container.querySelector(`#val-${key}`);
      if (out) out.textContent = `${value}%`;
    });
  });

  // Dropdowns
  container.querySelectorAll('[data-setting-select]').forEach((select) => {
    select.addEventListener('change', () => {
      const key = select.getAttribute('data-setting-select');
      settingsStore.set(key, select.value);
      toastManager.success('Setting saved locally.');
    });
  });

  // Radio buttons
  container.querySelectorAll('input[name="cardSelectionMode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      if (radio.checked) {
        settingsStore.set('cardSelectionMode', radio.value);
        toastManager.success('Gameplay preference saved.');
      }
    });
  });

  // Reset confirmation modal
  container.querySelector('#btn-reset-settings')?.addEventListener('click', () => {
    modalManager.openConfirm({
      title: 'Reset All Settings?',
      message: 'This will restore all audio, display, accessibility, and gameplay preferences back to their default values.',
      confirmLabel: 'Reset Defaults',
      cancelLabel: 'Cancel',
      onConfirm: () => {
        settingsStore.reset();
        toastManager.info('All settings restored to defaults.');
        ctx.navigation.navigate('settings', { updateHash: false });
      },
    });
  });

  return container;
}
