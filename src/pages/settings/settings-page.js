/**
 * Settings & Accessibility Foundation Page (Phase 1)
 */

const STORAGE_KEY = 'big-two-club:a11y:v1';

function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { largerText: false, highContrast: false, reducedMotion: false };
  } catch {
    return { largerText: false, highContrast: false, reducedMotion: false };
  }
}

export function applyAccessibilityPrefs(prefs = loadPrefs()) {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.classList.toggle('a11y-large-text', Boolean(prefs.largerText));
  document.body.classList.toggle('a11y-high-contrast', Boolean(prefs.highContrast));
  document.body.classList.toggle('a11y-reduced-motion', Boolean(prefs.reducedMotion));
}

export function renderSettingsPage(ctx) {
  const prefs = loadPrefs();
  const section = document.createElement('section');
  section.className = 'pixel-panel btc-stack';

  const items = [
    { key: 'largerText', label: 'Larger Text', desc: 'Increase base body text readability' },
    { key: 'highContrast', label: 'High Contrast', desc: 'Strengthen borders and contrast ratios' },
    { key: 'reducedMotion', label: 'Reduced Motion', desc: 'Minimize interface transitions and motion' },
  ];

  section.innerHTML = `
    <div>
      <span class="pixel-badge">Accessibility Foundation</span>
      <h1 class="pixel-heading" style="margin-top: 10px;">Display &amp; Settings</h1>
      <p class="text-muted" style="margin: 0;">Preferences persist locally in your browser.</p>
    </div>
    <div>
      ${items
        .map(
          (item) => `
            <div class="setting-row">
              <div>
                <strong class="pixel-subheading" style="display: block; margin-bottom: 2px;">${item.label}</strong>
                <span class="text-muted" style="font-size: 0.85rem;">${item.desc}</span>
              </div>
              <button
                type="button"
                class="pixel-toggle"
                data-pref="${item.key}"
                aria-pressed="${prefs[item.key] ? 'true' : 'false'}"
              >
                ${prefs[item.key] ? 'ON' : 'OFF'}
              </button>
            </div>
          `
        )
        .join('')}
    </div>
  `;

  section.querySelectorAll('[data-pref]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-pref');
      prefs[key] = !prefs[key];
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      } catch {
        // Ignore private browsing quota errors
      }
      applyAccessibilityPrefs(prefs);
      btn.setAttribute('aria-pressed', prefs[key] ? 'true' : 'false');
      btn.textContent = prefs[key] ? 'ON' : 'OFF';
      ctx.toastManager.show(`Updated ${key}: ${prefs[key] ? 'ON' : 'OFF'}`);
    });
  });

  return section;
}
