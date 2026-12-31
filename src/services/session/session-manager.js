/**
 * BIG TWO CLUB — Anonymous Guest Session Manager (session-manager.js)
 * Phase 3 Sections 2, 4, 5, 6:
 * - Complete Anonymous Guest lifecycle (NO registration, login, logout, or permanent accounts).
 * - Session States: INITIALIZING, GUEST_READY, ENTERING_ROOM, IN_ROOM, RECONNECTING, EXPIRED.
 * - Event Bus Events: SESSION_CREATED, SESSION_RESTORED, PLAYER_NAME_UPDATED,
 *   SESSION_EXPIRED, SESSION_CLEARED, SESSION_RECONNECTING.
 * - Prepares reconnection metadata while never trusting client sessionId as authorization.
 */

import { generateSessionId } from '../../utils/id-generator.js';
import { isValidSessionId, validatePlayerName } from '../../utils/validators.js';
import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';
import { SESSION_STORAGE_KEY, SessionStorage } from './session-storage.js';

export { SESSION_STORAGE_KEY };

export const CONNECTION_STATUS = Object.freeze({
  ONLINE: 'online',
  RECONNECTING: 'reconnecting',
  OFFLINE: 'offline',
});

export const SESSION_STATES = Object.freeze({
  INITIALIZING: 'INITIALIZING',
  GUEST_READY: 'GUEST_READY',
  ENTERING_ROOM: 'ENTERING_ROOM',
  IN_ROOM: 'IN_ROOM',
  RECONNECTING: 'RECONNECTING',
  EXPIRED: 'EXPIRED',
});

export const SESSION_EVENTS = Object.freeze({
  SESSION_CREATED: 'SESSION_CREATED',
  SESSION_RESTORED: 'SESSION_RESTORED',
  PLAYER_NAME_UPDATED: 'PLAYER_NAME_UPDATED',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  SESSION_CLEARED: 'SESSION_CLEARED',
  SESSION_RECONNECTING: 'SESSION_RECONNECTING',
});

const VALID_SESSION_STATES = new Set(Object.values(SESSION_STATES));

export class SessionManager {
  constructor({
    storage = undefined,
    ttlMs = 24 * 60 * 60 * 1000,
    nowProvider = () => Date.now(),
    eventBus = null,
    logger = null,
  } = {}) {
    this._storageLayer = new SessionStorage({ storage, key: SESSION_STORAGE_KEY, logger });
    this._ttlMs = ttlMs;
    this._now = nowProvider;
    this._eventBus = eventBus;
    this._logger = logger;
    this._session = null;
    this._state = SESSION_STATES.INITIALIZING;
    this._lastError = null;
  }

  isStorageAvailable() {
    return this._storageLayer.isAvailable();
  }

  getState() {
    return this._state;
  }

  getLastError() {
    return this._lastError;
  }

  _persist() {
    if (!this._session) {
      this._storageLayer.clear();
      return { saved: true, persistent: this._storageLayer.isAvailable() };
    }
    return this._storageLayer.save(this._session);
  }

  _isExpired(record) {
    if (!record || typeof record.lastActiveAt !== 'number') return true;
    return this._now() - record.lastActiveAt > this._ttlMs;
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

  _detectPageRefresh() {
    try {
      if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
        const nav = performance.getEntriesByType('navigation')?.[0];
        return nav?.type === 'reload';
      }
    } catch {
      // Ignore unsupported performance APIs
    }
    return false;
  }

  /**
   * Creates a new anonymous guest session and transitions to GUEST_READY.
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
    this._state = SESSION_STATES.GUEST_READY;
    this._lastError = null;
    this._session = {
      sessionId: generateSessionId(),
      playerName: cleanName,
      createdAt: now,
      lastActiveAt: now,
      currentRoom: null,
      connectionStatus: CONNECTION_STATUS.ONLINE,
      sessionStatus: SESSION_STATES.GUEST_READY,
    };

    this._persist();
    const snapshot = this.getSession();
    this._logger?.info(`Created anonymous guest session (${snapshot.sessionId.slice(0, 12)}...).`);
    this._eventBus?.emit(SESSION_EVENTS.SESSION_CREATED, snapshot);
    this._eventBus?.emit('session:created', snapshot);
    return snapshot;
  }

  /**
   * Restores a valid non-expired guest session from browser storage.
   * Emits SESSION_EXPIRED if expired, or clears corrupted data cleanly.
   */
  restoreSession() {
    const { data: parsed, corrupted } = this._storageLayer.load();
    if (corrupted) {
      this._lastError = 'Saved guest session data was corrupted and has been cleared.';
      this._logger?.warn(this._lastError);
      this._eventBus?.emit(SESSION_EVENTS.SESSION_CLEARED, { reason: 'corrupted' });
      return null;
    }

    if (!parsed) return null;

    if (!this._isStructurallyValid(parsed)) {
      this._storageLayer.clear();
      this._lastError = 'Invalid guest session structure detected and cleared.';
      this._eventBus?.emit(SESSION_EVENTS.SESSION_CLEARED, { reason: 'invalid' });
      return null;
    }

    if (this._isExpired(parsed)) {
      this._storageLayer.clear();
      this._session = null;
      this._state = SESSION_STATES.EXPIRED;
      this._logger?.info('Guest session expired; cleared local session storage.');
      this._eventBus?.emit(SESSION_EVENTS.SESSION_EXPIRED, {
        expiredSessionId: parsed.sessionId,
        expiredAt: this._now(),
      });
      this._eventBus?.emit('session:expired', { cleared: true });
      return null;
    }

    const hadRoom = Boolean(parsed.currentRoom);
    const refreshed = this._detectPageRefresh();
    const restoredStatus = hadRoom
      ? SESSION_STATES.RECONNECTING
      : SESSION_STATES.GUEST_READY;

    this._state = restoredStatus;
    this._lastError = null;
    this._session = {
      sessionId: parsed.sessionId,
      playerName: parsed.playerName,
      createdAt: parsed.createdAt,
      lastActiveAt: this._now(),
      currentRoom: parsed.currentRoom ?? null,
      connectionStatus: hadRoom ? CONNECTION_STATUS.RECONNECTING : CONNECTION_STATUS.ONLINE,
      sessionStatus: restoredStatus,
    };

    this._persist();
    const snapshot = this.getSession();
    this._logger?.info(`Restored guest session (${snapshot.sessionId.slice(0, 12)}..., refresh=${refreshed}).`);
    this._eventBus?.emit(SESSION_EVENTS.SESSION_RESTORED, { ...snapshot, pageRefreshed: refreshed });
    this._eventBus?.emit('session:restored', snapshot);

    if (restoredStatus === SESSION_STATES.RECONNECTING) {
      this._eventBus?.emit(SESSION_EVENTS.SESSION_RECONNECTING, {
        sessionId: snapshot.sessionId,
        currentRoom: snapshot.currentRoom,
        reason: refreshed ? 'page_refresh' : 'restored_with_room',
      });
    }

    return snapshot;
  }

  /**
   * Restores a valid session or creates a fresh anonymous guest session.
   */
  initializeSession() {
    this._state = SESSION_STATES.INITIALIZING;
    const restored = this.restoreSession();
    if (restored) {
      return { session: restored, restored: true, expiredPrevious: false };
    }

    const expiredPrevious = this._state === SESSION_STATES.EXPIRED;
    const created = this.createSession();
    return { session: created, restored: false, expiredPrevious };
  }

  getSession() {
    return this._session ? structuredClone(this._session) : null;
  }

  setSessionStatus(nextStatus) {
    if (!VALID_SESSION_STATES.has(nextStatus)) {
      throw new TypeError(`Invalid session status: "${nextStatus}".`);
    }
    this._state = nextStatus;
    if (!this._session) return null;

    this._session.sessionStatus = nextStatus;
    this._session.lastActiveAt = this._now();
    this._persist();

    const snapshot = this.getSession();
    if (nextStatus === SESSION_STATES.RECONNECTING) {
      this._eventBus?.emit(SESSION_EVENTS.SESSION_RECONNECTING, {
        sessionId: snapshot.sessionId,
        currentRoom: snapshot.currentRoom,
      });
    } else if (nextStatus === SESSION_STATES.EXPIRED) {
      this._eventBus?.emit(SESSION_EVENTS.SESSION_EXPIRED, {
        expiredSessionId: snapshot.sessionId,
        expiredAt: this._now(),
      });
    }
    return snapshot;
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

    const snapshot = this.getSession();
    this._eventBus?.emit(SESSION_EVENTS.PLAYER_NAME_UPDATED, {
      sessionId: snapshot.sessionId,
      playerName: snapshot.playerName,
    });
    this._eventBus?.emit('session:updated', snapshot);
    return snapshot;
  }

  updateCurrentRoom(roomId) {
    if (!this._session) return null;
    this._session.currentRoom = roomId ? String(roomId) : null;
    this._session.sessionStatus = this._session.currentRoom
      ? SESSION_STATES.IN_ROOM
      : SESSION_STATES.GUEST_READY;
    this._state = this._session.sessionStatus;
    this._session.lastActiveAt = this._now();
    this._persist();

    const snapshot = this.getSession();
    this._eventBus?.emit('session:updated', snapshot);
    return snapshot;
  }

  setConnectionStatus(status) {
    if (!this._session) return null;
    const allowed = Object.values(CONNECTION_STATUS);
    if (!allowed.includes(status)) {
      throw new TypeError(`Invalid connection status: "${status}".`);
    }

    this._session.connectionStatus = status;
    if (status === CONNECTION_STATUS.RECONNECTING) {
      this._session.sessionStatus = SESSION_STATES.RECONNECTING;
      this._state = SESSION_STATES.RECONNECTING;
    } else if (status === CONNECTION_STATUS.ONLINE && this._state === SESSION_STATES.RECONNECTING) {
      this._session.sessionStatus = this._session.currentRoom ? SESSION_STATES.IN_ROOM : SESSION_STATES.GUEST_READY;
      this._state = this._session.sessionStatus;
    }

    this._session.lastActiveAt = this._now();
    this._persist();

    const snapshot = this.getSession();
    this._eventBus?.emit('session:connection', { sessionId: snapshot.sessionId, status });
    if (status === CONNECTION_STATUS.RECONNECTING) {
      this._eventBus?.emit(SESSION_EVENTS.SESSION_RECONNECTING, {
        sessionId: snapshot.sessionId,
        currentRoom: snapshot.currentRoom,
      });
    }
    return snapshot;
  }

  touchActivity() {
    if (!this._session) return null;
    if (this._isExpired(this._session)) {
      this.expireCurrentSession();
      return null;
    }
    this._session.lastActiveAt = this._now();
    this._persist();
    return this.getSession();
  }

  expireCurrentSession() {
    const expiredId = this._session?.sessionId || null;
    this._session = null;
    this._state = SESSION_STATES.EXPIRED;
    this._storageLayer.clear();
    this._eventBus?.emit(SESSION_EVENTS.SESSION_EXPIRED, {
      expiredSessionId: expiredId,
      expiredAt: this._now(),
    });
    this._eventBus?.emit('session:expired', { cleared: true });
  }

  clearExpiredSession() {
    const { data: parsed, corrupted } = this._storageLayer.load();
    if (corrupted) {
      this._session = null;
      return true;
    }
    if (!parsed) return false;

    if (!this._isStructurallyValid(parsed) || this._isExpired(parsed)) {
      this._storageLayer.clear();
      if (this._session && this._session.sessionId === parsed.sessionId) {
        this._session = null;
      }
      this._state = SESSION_STATES.EXPIRED;
      this._eventBus?.emit(SESSION_EVENTS.SESSION_EXPIRED, {
        expiredSessionId: parsed.sessionId,
        expiredAt: this._now(),
      });
      this._eventBus?.emit('session:expired', { cleared: true });
      return true;
    }
    return false;
  }

  clearSession(reason = 'manual') {
    const clearedId = this._session?.sessionId || null;
    this._session = null;
    this._state = SESSION_STATES.INITIALIZING;
    this._storageLayer.clear();
    this._eventBus?.emit(SESSION_EVENTS.SESSION_CLEARED, { reason, sessionId: clearedId });
    this._eventBus?.emit('session:cleared', { reason });
  }

  /**
   * Prepares reconnection metadata for Phase 4 backend-validated room reconnection.
   * Local sessionId alone NEVER authorizes room access without server validation.
   */
  prepareReconnection() {
    if (!this._session) {
      return { canReconnect: false, requiresBackendValidation: true, payload: null };
    }
    this.setConnectionStatus(CONNECTION_STATUS.RECONNECTING);
    return {
      canReconnect: Boolean(this._session.currentRoom),
      requiresBackendValidation: true,
      payload: {
        sessionId: this._session.sessionId,
        playerName: this._session.playerName,
        currentRoom: this._session.currentRoom,
        lastActiveAt: this._session.lastActiveAt,
        sessionStatus: this._session.sessionStatus,
      },
    };
  }
}

export { SessionManager as GuestSessionManager };
