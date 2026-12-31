/**
 * BIG TWO CLUB — Persistent Frontend Settings Store (settings-store.js)
 * Phase 2 Section 12: General, Display, and Gameplay Preferences.
 * Persists locally in localStorage and exposes a clean snapshot API for Phase 3 profile sync.
 */

const STORAGE_KEY = 'big-two-club:settings:v2';

export const DEFAULT_USER_SETTINGS = Object.freeze({
  // General Settings
  soundEffects: true,
  musicVolume: 50,
  interfaceVolume: 75,
  animationLevel: 'full', // 'full' | 'subtle' | 'off'
  language: 'en', // 'en' | 'ms'

  // Display Settings
  pixelArtEffects: true,
  compactInterface: false,
  reducedMotion: false,
  highContrast: false,
  largerText: false,

  // Gameplay Preferences
  cardSelectionMode: 'single-tap', // 'single-tap' | 'double-confirm'
  quickMessages: true,
  chatVisibility: true,
});

export class SettingsStore {
  constructor({ storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null, eventBus = null } = {}) {
    this._storage = storage;
    this._eventBus = eventBus;
    this._settings = this._load();
  }

  _load() {
    if (!this._storage) return { ...DEFAULT_USER_SETTINGS };
    try {
      const raw = this._storage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_USER_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_USER_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_USER_SETTINGS };
    }
  }

  _save() {
    if (!this._storage) return;
    try {
      this._storage.setItem(STORAGE_KEY, JSON.stringify(this._settings));
    } catch {
      // Ignore private browsing / storage quota exceptions gracefully
    }
  }

  getAll() {
    return { ...this._settings };
  }

  get(key) {
    return this._settings[key];
  }

  set(key, value) {
    if (!(key in DEFAULT_USER_SETTINGS)) {
      throw new Error(`Unknown setting key: "${key}".`);
    }
    this._settings[key] = value;
    this._save();
    this.applyToDocument();
    this._eventBus?.emit('settings:changed', { key, value, settings: this.getAll() });
    return this.getAll();
  }

  reset() {
    this._settings = { ...DEFAULT_USER_SETTINGS };
    this._save();
    this.applyToDocument();
    this._eventBus?.emit('settings:reset', { settings: this.getAll() });
    return this.getAll();
  }

  applyToDocument(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc || !doc.body) return;
    const s = this._settings;
    doc.body.classList.toggle('a11y-large-text', Boolean(s.largerText));
    doc.body.classList.toggle('a11y-high-contrast', Boolean(s.highContrast));
    doc.body.classList.toggle('a11y-reduced-motion', Boolean(s.reducedMotion));
    doc.body.classList.toggle('ui-compact', Boolean(s.compactInterface));
    doc.body.classList.toggle('ui-no-pixel-fx', !s.pixelArtEffects);
    doc.body.classList.toggle('anim-subtle', s.animationLevel === 'subtle');
    doc.body.classList.toggle('anim-off', s.animationLevel === 'off');
  }
}
