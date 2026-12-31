/**
 * BIG TWO CLUB — Firebase Realtime Database Session Sync Service (firebase-session-sync.js)
 * Phase 3 Section 7:
 * - Structures guest session payloads for `sessions/{sessionId}` in Firebase RTDB.
 * - Uses NO Firebase Authentication (Anonymous Guest architecture).
 * - Validates incoming & outgoing session data strictly.
 * - Respects deny-by-default RTDB rules: never pretends a remote write succeeded before
 *   Phase 4 trusted backend endpoints are active.
 */

import { isValidSessionId, validatePlayerName } from '../../utils/validators.js';
import { CONNECTION_STATUS, SESSION_STATES } from './session-manager.js';

const VALID_CONNECTION_VALUES = new Set(Object.values(CONNECTION_STATUS));
const VALID_SESSION_STATUS_VALUES = new Set(Object.values(SESSION_STATES));

export function buildFirebaseSessionPayload(session) {
  if (!session || typeof session !== 'object') {
    throw new TypeError('Session object is required.');
  }

  return {
    playerName: String(session.playerName || ''),
    createdAt: Number(session.createdAt || 0),
    lastActiveAt: Number(session.lastActiveAt || 0),
    currentRoom: session.currentRoom ? String(session.currentRoom) : null,
    connectionStatus: String(session.connectionStatus || CONNECTION_STATUS.OFFLINE),
    sessionStatus: String(session.sessionStatus || SESSION_STATES.INITIALIZING),
  };
}

export function validateFirebaseSessionData(sessionId, payload) {
  const errors = [];

  if (!isValidSessionId(sessionId)) {
    errors.push('Invalid sessionId format.');
  }
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Session payload must be an object.'] };
  }
  if (payload.playerName !== '' && !validatePlayerName(payload.playerName).valid) {
    errors.push('Invalid temporary playerName.');
  }
  if (!Number.isFinite(payload.createdAt) || payload.createdAt <= 0) {
    errors.push('createdAt must be a positive timestamp.');
  }
  if (!Number.isFinite(payload.lastActiveAt) || payload.lastActiveAt < payload.createdAt) {
    errors.push('lastActiveAt must be >= createdAt.');
  }
  if (payload.currentRoom !== null && typeof payload.currentRoom !== 'string') {
    errors.push('currentRoom must be null or a room ID string.');
  }
  if (!VALID_CONNECTION_VALUES.has(payload.connectionStatus)) {
    errors.push(`Invalid connectionStatus "${payload.connectionStatus}".`);
  }
  if (!VALID_SESSION_STATUS_VALUES.has(payload.sessionStatus)) {
    errors.push(`Invalid sessionStatus "${payload.sessionStatus}".`);
  }

  return { valid: errors.length === 0, errors };
}

export class FirebaseSessionSyncService {
  constructor({ databaseService, logger = null } = {}) {
    this._dbService = databaseService;
    this._logger = logger;
  }

  getSessionPath(sessionId) {
    if (!isValidSessionId(sessionId)) {
      throw new Error('Cannot construct RTDB path for invalid sessionId.');
    }
    return `sessions/${sessionId}`;
  }

  getStatus() {
    const rtdbConfigured = Boolean(this._dbService?.isAvailable());
    return {
      rtdbConfigured,
      backendSyncActive: false,
      mode: rtdbConfigured ? 'rtdb_ready_awaiting_phase4_backend' : 'local_only_not_configured',
    };
  }

  /**
   * Validates and prepares a guest session record for backend-authorized RTDB synchronization.
   * Does not bypass deny-by-default database rules or fake a remote write.
   */
  prepareSyncEnvelope(session) {
    const payload = buildFirebaseSessionPayload(session);
    const check = validateFirebaseSessionData(session?.sessionId, payload);
    if (!check.valid) {
      throw new Error(`Invalid Firebase session payload: ${check.errors.join(' ')}`);
    }

    const path = this.getSessionPath(session.sessionId);
    const status = this.getStatus();
    this._logger?.debug(`Prepared RTDB session envelope for "${path}" (${status.mode}).`);

    return {
      path,
      payload,
      rtdbConfigured: status.rtdbConfigured,
      syncedRemotely: false,
      requiresTrustedBackend: true,
    };
  }
}
