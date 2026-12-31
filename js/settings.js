/**
 * BIG TWO CLUB — Persistent Settings & Accessibility Manager (settings.js)
 * Master GDD Section 19.
 */

const STORAGE_KEY = 'big-two-club:settings:v1';

export const DEFAULT_SETTINGS = Object.freeze({
  soundEffects: true,
  musicVolume: 50,
  interfaceVolume: 75,
  cardAnimation: true,
  quickMessages: true,
  chatVisible: true,
  language: 'en',
  largerText: false,
  highContrast: false,
  reducedMotion: false,
  clearSelectionIndicators: true,
});

export class SettingsManager {
  constructor(storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null) {
    this._storage = storage;
    this._listeners = new Set();
    this._settings = this._load();
  }

  _load() {
    if (!this._storage) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const raw = this._storage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  _save() {
    if (!this._storage) return;
    try {
      this._storage.setItem(STORAGE_KEY, JSON.stringify(this._settings));
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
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
    this._notify();
    return this.getAll();
  }

  reset() {
    this._settings = { ...DEFAULT_SETTINGS };
    this._save();
    this.applyToDocument();
    this._notify();
    return this.getAll();
  }

  applyToDocument(doc = typeof document !== 'undefined' ? document : null) {
    if (!doc || !doc.body) return;
    doc.body.classList.toggle('a11y-large-text', Boolean(this._settings.largerText));
    doc.body.classList.toggle('a11y-high-contrast', Boolean(this._settings.highContrast));
    doc.body.classList.toggle('a11y-reduced-motion', Boolean(this._settings.reducedMotion));
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _notify() {
    const snapshot = this.getAll();
    for (const listener of this._listeners) {
      listener(snapshot);
    }
  }
}
