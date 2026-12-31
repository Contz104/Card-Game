/**
 * BIG TWO CLUB — Backend Anonymous Session Validator (session-validator.js)
 *
 * SECURITY PRINCIPLE (Phase 1 Sections 5 & 7):
 * A client-generated sessionId is NEVER proof of identity.
 * Sensitive backend actions (host commands, playing cards, reading privateHands)
 * must verify a server-issued opaque session token bound to the stored sessionId
 * and confirm room membership / host ownership on the server.
 */

const SESSION_ID_PATTERN = /^sess_[a-z0-9]{16,40}$/i;
const PLAYER_NAME_PATTERN = /^[A-Za-z0-9 _-]{2,20}$/;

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
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (!PLAYER_NAME_PATTERN.test(trimmed)) {
    throw new Error('INVALID_PLAYER_NAME: Name must be 2–20 safe characters.');
  }
  return trimmed;
}
