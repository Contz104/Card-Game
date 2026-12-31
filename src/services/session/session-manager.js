/**
 * BIG TWO CLUB — Anonymous Guest Session Manager (session-manager.js)
 *
 * Implements the Anonymous Guest Session lifecycle (Phase 1 Section 5):
 * - No registration, no login/logout, no permanent accounts, no Firebase Auth.
 * - Creates & restores temporary local guest sessions with TTL expiration.
 * - Tracks temporary playerName (set when creating/joining a room), currentRoom,
 *   createdAt, lastActiveAt, and connectionStatus.
 * - Prepares reconnection payloads for trusted backend validation.
 *
 * SECURITY NOTE:
 * A client-generated sessionId is NOT proof of identity. Sensitive room ownership,
 * seat actions, and private hand delivery MUST be validated by the trusted backend.
 */

import { generateSessionId } from '../../utils/id-generator.js';
import { isValidSessionId, validatePlayerName } from '../../utils/validators.js';
import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';

export const SESSION_STORAGE_KEY = 'big-two-club:guest-session:v1';

export const CONNECTION_STATUS = Object.freeze({
  ONLINE: 'online',
  RECONNECTING: 'reconnecting',
  OFFLINE: 'offline',
});

export class SessionManager {
  constructor({
    storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null,
    ttlMs = 24 * 60 * 60 * 1000,
    nowProvider = () => Date.now(),
    eventBus = null,
    logger = null,
  } = {}) {
    this._storage = storage;
    this._ttlMs = ttlMs;
    this._now = nowProvider;
    this._eventBus = eventBus;
    this._logger = logger;
    this._session = null;
  }

  _persist() {
    if (!this._storage) return;
    try {
      if (!this._session) {
        this._storage.removeItem(SESSION_STORAGE_KEY);
      } else {
        this._storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this._session));
      }
    } catch {
      this._logger?.warn('Unable to persist guest session to localStorage.');
    }
  }

  _isExpired(sessionObj) {
    if (!sessionObj || typeof sessionObj.lastActiveAt !== 'number') return true;
    return this._now() - sessionObj.lastActiveAt > this._ttlMs;
  }

  _isStructurallyValid(candidate) {
    return Boolean(
      candidate &&
      typeof candidate === 'object' &&
      isValidSessionId(candidate.sessionId) &&
      typeof candidate.createdAt === 'number' &&
      typeof candidate.lastActiveAt === 'number' &&
      typeof candidate.playerName === 'string'
    );
  }

  /**
   * Creates a fresh anonymous guest session and saves it locally.
   */
  createSession({ playerName = '' } = {}) {
    let cleanName = '';
    if (playerName) {
      const check = validatePlayerName(playerName);
      if (!check.valid) {
        throw new AppError(check.error, {
          category: ERROR_CATEGORIES.VALIDATION,
          code: 'INVALID_PLAYER_NAME',
          userMessage: check.error,
        });
      }
      cleanName = check.normalized;
    }

    const now = this._now();
    this._session = {
      sessionId: generateSessionId(),
      playerName: cleanName,
      createdAt: now,
      lastActiveAt: now,
      currentRoom: null,
      connectionStatus: CONNECTION_STATUS.ONLINE,
    };

    this._persist();
    this._logger?.info(`Created anonymous guest session (${this._session.sessionId.slice(0, 12)}...).`);
    this._eventBus?.emit('session:created', this.getSession());
    return this.getSession();
  }

  /**
   * Restores a valid, non-expired local guest session.
   * Clears expired or corrupted local session data automatically.
   */
  restoreSession() {
    if (!this._storage) return null;

    let parsed = null;
    try {
      const raw = this._storage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      parsed = JSON.parse(raw);
    } catch {
      this.clearSession('corrupted');
      return null;
    }

    if (!this._isStructurallyValid(parsed) || this._isExpired(parsed)) {
      this.clearExpiredSession();
      return null;
    }

    this._session = {
      sessionId: parsed.sessionId,
      playerName: parsed.playerName,
      createdAt: parsed.createdAt,
      lastActiveAt: this._now(),
      currentRoom: parsed.currentRoom ?? null,
      connectionStatus: CONNECTION_STATUS.ONLINE,
    };

    this._persist();
    this._logger?.info(`Restored existing guest session (${this._session.sessionId.slice(0, 12)}...).`);
    this._eventBus?.emit('session:restored', this.getSession());
    return this.getSession();
  }

  /**
   * Restores a valid local session or creates a new one if missing/expired.
   */
  initializeSession() {
    const restored = this.restoreSession();
    if (restored) {
      return { session: restored, restored: true };
    }
    const created = this.createSession();
    return { session: created, restored: false };
  }

  getSession() {
    return this._session ? structuredClone(this._session) : null;
  }

  updatePlayerName(rawName) {
    if (!this._session) {
      throw new AppError('No active guest session.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'NO_ACTIVE_SESSION',
      });
    }

    const check = validatePlayerName(rawName);
    if (!check.valid) {
      throw new AppError(check.error, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'INVALID_PLAYER_NAME',
        userMessage: check.error,
      });
    }

    this._session.playerName = check.normalized;
    this._session.lastActiveAt = this._now();
    this._persist();
    this._eventBus?.emit('session:updated', this.getSession());
    return this.getSession();
  }

  updateCurrentRoom(roomId) {
    if (!this._session) return null;
    this._session.currentRoom = roomId ? String(roomId) : null;
    this._session.lastActiveAt = this._now();
    this._persist();
    this._eventBus?.emit('session:updated', this.getSession());
    return this.getSession();
  }

  setConnectionStatus(status) {
    if (!this._session) return null;
    const allowed = Object.values(CONNECTION_STATUS);
    if (!allowed.includes(status)) {
      throw new TypeError(`Invalid connection status: "${status}".`);
    }
    this._session.connectionStatus = status;
    this._session.lastActiveAt = this._now();
    this._persist();
    this._eventBus?.emit('session:connection', { sessionId: this._session.sessionId, status });
    return this.getSession();
  }

  touchActivity() {
    if (!this._session) return null;
    this._session.lastActiveAt = this._now();
    this._persist();
    return this.getSession();
  }

  /**
   * Checks local storage and removes session data if expired or malformed.
   */
  clearExpiredSession() {
    if (!this._storage) return false;
    try {
      const raw = this._storage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!this._isStructurallyValid(parsed) || this._isExpired(parsed)) {
        this._storage.removeItem(SESSION_STORAGE_KEY);
        if (this._session && this._session.sessionId === parsed?.sessionId) {
          this._session = null;
        }
        this._logger?.info('Cleared expired local guest session data.');
        this._eventBus?.emit('session:expired', { cleared: true });
        return true;
      }
      return false;
    } catch {
      this._storage.removeItem(SESSION_STORAGE_KEY);
      this._session = null;
      return true;
    }
  }

  clearSession(reason = 'manual') {
    this._session = null;
    this._persist();
    this._eventBus?.emit('session:cleared', { reason });
  }

  /**
   * Prepares reconnection metadata for backend verification when a player returns.
   */
  prepareReconnection() {
    if (!this._session) {
      return { canReconnect: false, payload: null };
    }
    this.setConnectionStatus(CONNECTION_STATUS.RECONNECTING);
    return {
      canReconnect: Boolean(this._session.currentRoom),
      payload: {
        sessionId: this._session.sessionId,
        currentRoom: this._session.currentRoom,
        playerName: this._session.playerName,
        lastActiveAt: this._session.lastActiveAt,
      },
    };
  }
}
