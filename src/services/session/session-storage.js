/**
 * BIG TWO CLUB — Safe Browser Session Storage Layer (session-storage.js)
 * Phase 3 Section 4:
 * - Persists temporary guest session locally and restores after refresh.
 * - Handles unavailable/restricted browser storage gracefully (in-memory fallback).
 * - Never stores sensitive credentials or private card information.
 */

export const SESSION_STORAGE_KEY = 'big-two-club:guest-session:v1';

const ALLOWED_SESSION_FIELDS = Object.freeze([
  'sessionId',
  'playerName',
  'createdAt',
  'lastActiveAt',
  'currentRoom',
  'connectionStatus',
  'sessionStatus',
]);

const FORBIDDEN_FIELDS = Object.freeze([
  'cards',
  'privateHand',
  'hand',
  'token',
  'sessionToken',
  'password',
  'secret',
  'apiKey',
]);

export class SessionStorage {
  constructor({ storage = undefined, key = SESSION_STORAGE_KEY, logger = null } = {}) {
    this._key = key;
    this._logger = logger;
    this._memoryFallback = null;
    this._storage = this._resolveStorage(storage);
    this._available = Boolean(this._storage);
  }

  _resolveStorage(provided) {
    const candidate = provided !== undefined
      ? provided
      : typeof globalThis !== 'undefined'
        ? globalThis.localStorage
        : null;

    if (!candidate || typeof candidate.getItem !== 'function' || typeof candidate.setItem !== 'function') {
      return null;
    }

    try {
      const probeKey = `${this._key}:probe`;
      candidate.setItem(probeKey, '1');
      if (typeof candidate.removeItem === 'function') {
        candidate.removeItem(probeKey);
      }
      return candidate;
    } catch {
      this._logger?.warn('Browser localStorage is unavailable; falling back to in-memory session storage.');
      return null;
    }
  }

  isAvailable() {
    return this._available;
  }

  /**
   * Strips any non-whitelisted or forbidden keys before persisting.
   */
  sanitizeForStorage(sessionRecord) {
    if (!sessionRecord || typeof sessionRecord !== 'object') {
      throw new TypeError('Session record must be an object.');
    }

    for (const forbidden of FORBIDDEN_FIELDS) {
      if (forbidden in sessionRecord) {
        throw new Error(`SECURITY_VIOLATION: Refusing to store forbidden field "${forbidden}" in browser storage.`);
      }
    }

    const clean = {};
    for (const field of ALLOWED_SESSION_FIELDS) {
      if (field in sessionRecord) {
        clean[field] = sessionRecord[field];
      }
    }
    return clean;
  }

  save(sessionRecord) {
    const clean = this.sanitizeForStorage(sessionRecord);
    const serialized = JSON.stringify(clean);

    if (!this._storage) {
      this._memoryFallback = serialized;
      return { saved: true, persistent: false };
    }

    try {
      this._storage.setItem(this._key, serialized);
      return { saved: true, persistent: true };
    } catch {
      this._available = false;
      this._memoryFallback = serialized;
      this._logger?.warn('Failed to write guest session to localStorage; using memory fallback.');
      return { saved: true, persistent: false };
    }
  }

  load() {
    let raw = null;
    if (this._storage) {
      try {
        raw = this._storage.getItem(this._key);
      } catch {
        this._available = false;
        raw = this._memoryFallback;
      }
    } else {
      raw = this._memoryFallback;
    }

    if (!raw) return { data: null, corrupted: false };

    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        this.clear();
        return { data: null, corrupted: true };
      }
      return { data: parsed, corrupted: false };
    } catch {
      this.clear();
      return { data: null, corrupted: true };
    }
  }

  clear() {
    this._memoryFallback = null;
    if (!this._storage) return;
    try {
      if (typeof this._storage.removeItem === 'function') {
        this._storage.removeItem(this._key);
      }
    } catch {
      // Ignore storage clear errors cleanly
    }
  }
}
