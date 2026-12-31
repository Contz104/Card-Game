/**
 * BIG TWO CLUB — Backend Anonymous Session Validator (session-validator.js)
 *
 * SECURITY PRINCIPLE:
 * A client-generated sessionId is NEVER proof of identity.
 * Validates server-issued session tokens, sanitizes guest display names (2–16 chars,
 * blocks HTML injection & control chars), and validates full `sessions/{sessionId}` schema.
 */

const SESSION_ID_PATTERN = /^sess_[a-z0-9]{16,40}$/i;
const PLAYER_NAME_PATTERN = /^[A-Za-z0-9 _-]{2,16}$/;
const HTML_INJECTION_PATTERN = /[<>]|javascript\s*:|on[a-z]+\s*=/i;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

const VALID_SESSION_STATUSES = new Set([
  'INITIALIZING',
  'GUEST_READY',
  'ENTERING_ROOM',
  'IN_ROOM',
  'RECONNECTING',
  'EXPIRED',
]);

const VALID_CONNECTION_STATUSES = new Set(['online', 'reconnecting', 'offline']);

export function validateIncomingSessionRequest({ sessionId, sessionToken, expectedTokenHash = null, tokenVerifier = null } = {}) {
  if (typeof sessionId !== 'string' || !SESSION_ID_PATTERN.test(sessionId)) {
    throw new Error('INVALID_SESSION_ID: Malformed anonymous session identifier.');
  }

  if (typeof sessionToken !== 'string' || sessionToken.trim().length < 24) {
    throw new Error('UNVERIFIED_SESSION: Missing server-issued session token (client sessionId alone is not trusted).');
  }

  if (typeof tokenVerifier === 'function' && expectedTokenHash) {
    const valid = tokenVerifier(sessionToken, expectedTokenHash);
    if (!valid) {
      throw new Error('FORBIDDEN_SESSION: Session token verification failed.');
    }
  }

  return { sessionId, verified: true };
}

export function assertRoomHost(roomRecord, verifiedSessionId) {
  if (!roomRecord || roomRecord.hostSessionId !== verifiedSessionId) {
    throw new Error('FORBIDDEN_HOST_ACTION: Caller is not the authoritative host of this room.');
  }
  return true;
}

export function sanitizeGuestPlayerName(rawName) {
  if (typeof rawName !== 'string') {
    throw new Error('INVALID_PLAYER_NAME: Name must be a string.');
  }
  if (CONTROL_CHAR_PATTERN.test(rawName) || HTML_INJECTION_PATTERN.test(rawName)) {
    throw new Error('INVALID_PLAYER_NAME: Unsafe characters or HTML injection detected.');
  }
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!PLAYER_NAME_PATTERN.test(trimmed)) {
    throw new Error('INVALID_PLAYER_NAME: Name must be 2–16 safe characters.');
  }
  return trimmed;
}

export function validateSessionSchemaRecord(record) {
  if (!record || typeof record !== 'object') {
    throw new Error('INVALID_SESSION_RECORD: Record must be an object.');
  }
  if (record.playerName !== '') {
    sanitizeGuestPlayerName(record.playerName);
  }
  if (!VALID_SESSION_STATUSES.has(record.sessionStatus)) {
    throw new Error(`INVALID_SESSION_STATUS: Unsupported status "${record.sessionStatus}".`);
  }
  if (!VALID_CONNECTION_STATUSES.has(record.connectionStatus)) {
    throw new Error(`INVALID_CONNECTION_STATUS: Unsupported connection "${record.connectionStatus}".`);
  }
  if (typeof record.createdAt !== 'number' || typeof record.lastActiveAt !== 'number' || record.lastActiveAt < record.createdAt) {
    throw new Error('INVALID_TIMESTAMPS: createdAt and lastActiveAt must be valid numeric timestamps.');
  }
  return true;
}
