/**
 * BIG TWO CLUB — Local Settings Manager (settings-manager.js)
 * Works completely without player accounts via localStorage (Phase 2 Section 6).
 */

export const SETTINGS_STORAGE_KEY = 'big-two-club:preferences:v1';

export const DEFAULT_SETTINGS = Object.freeze({
  musicVolume: 50,
  sfxVolume: 75,
  muteAll: false,
  animationPreference: 'full', // 'full' | 'subtle' | 'off'
  language: 'en', // 'en' | 'ms'
  pixelArtEffects: true,
  compactInterface: false,
  highContrast: false,
  reducedMotion: false,
});

export class SettingsManager {
  constructor({ storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null, eventBus = null } = {}) {
    this._storage = storage;
    this._eventBus = eventBus;
    this._settings = this._load();
  }

  _load() {
    if (!this._storage) return { ...DEFAULT_SETTINGS };
    try {
      const raw = this._storage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  _save() {
    if (!this._storage) return;
    try {
      this._storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this._settings));
    } catch {
      // Ignore storage restrictions
    }
  }

  getAll() {
    return { ...this._settings };
  }

  get(key) {
    return this._settings[key];
  }

  set(key, value) {
    if (!(key in DEFAULT_SETTINGS)) {
      throw new Error(`Unknown setting key: "${key}".`);
    }
    this._settings[key] = value;
    this._save();
    this.applyToDocument();
    this._eventBus?.emit('settings:changed', { key, value, settings: this.getAll() });
    return this.getAll();
  }

  reset() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._save();
    this.applyToDocument();
    this._eventBus?.emit('settings:reset', { settings: this.getAll() });
    return this.getAll();
  }

  applyToDocument(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc || !doc.body) return;
    const s = this._settings;
    doc.body.classList.toggle('ui-compact', Boolean(s.compactInterface));
    doc.body.classList.toggle('ui-no-pixel-fx', !s.pixelArtEffects);
    doc.body.classList.toggle('a11y-high-contrast', Boolean(s.highContrast));
    doc.body.classList.toggle('a11y-reduced-motion', Boolean(s.reducedMotion));
    doc.body.classList.toggle('anim-subtle', s.animationPreference === 'subtle');
    doc.body.classList.toggle('anim-off', s.animationPreference === 'off');
  }
}
