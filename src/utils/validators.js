/**
 * BIG TWO CLUB — Input & Session Validators (validators.js)
 * Validates temporary guest player names, room code formats, and session IDs.
 */

const PLAYER_NAME_REGEX = /^[A-Za-z0-9 _-]{2,20}$/;
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;
const SESSION_ID_REGEX = /^sess_[a-z0-9]{16,40}$/i;

export function validatePlayerName(rawName) {
  if (typeof rawName !== 'string') {
    return { valid: false, normalized: '', error: 'Player name must be text.' };
  }
  const normalized = rawName.trim().replace(/\s+/g, ' ');
  if (!PLAYER_NAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Player name must be 2–20 characters (letters, numbers, spaces, hyphens, or underscores).',
    };
  }
  return { valid: true, normalized, error: null };
}

export function validateRoomCode(rawCode) {
  if (typeof rawCode !== 'string') {
    return { valid: false, normalized: '', error: 'Room code must be text.' };
  }
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!ROOM_CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Room code must be exactly 6 alphanumeric characters.',
    };
  }
  return { valid: true, normalized, error: null };
}

export function isValidSessionId(sessionId) {
  return typeof sessionId === 'string' && SESSION_ID_REGEX.test(sessionId);
}
