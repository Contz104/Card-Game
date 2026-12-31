/**
 * BIG TWO CLUB — Input & Session Validators (validators.js)
 * Phase 2 Section 3 & 4: Temporary Player Name (2–16 chars, trimmed, no control chars)
 * and 6-character uppercase Room Code validation.
 */

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const PLAYER_NAME_ALLOWED_REGEX = /^[A-Za-z0-9 _-]+$/;
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;
const SESSION_ID_REGEX = /^sess_[a-z0-9]{16,40}$/i;

export const PLAYER_NAME_MIN = 2;
export const PLAYER_NAME_MAX = 16;

export function validatePlayerName(rawName) {
  if (typeof rawName !== 'string') {
    return { valid: false, normalized: '', error: 'Player name is required.' };
  }
  if (CONTROL_CHAR_REGEX.test(rawName)) {
    return { valid: false, normalized: '', error: 'Player name cannot contain control characters.' };
  }
  const normalized = rawName.trim().replace(/\s+/g, ' ');
  if (normalized.length === 0) {
    return { valid: false, normalized, error: 'Please enter a player name.' };
  }
  if (normalized.length < PLAYER_NAME_MIN) {
    return { valid: false, normalized, error: `Player name must be at least ${PLAYER_NAME_MIN} characters.` };
  }
  if (normalized.length > PLAYER_NAME_MAX) {
    return { valid: false, normalized, error: `Player name cannot exceed ${PLAYER_NAME_MAX} characters.` };
  }
  if (!PLAYER_NAME_ALLOWED_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use only letters, numbers, spaces, hyphens, or underscores.',
    };
  }
  return { valid: true, normalized, error: null };
}

export function validateRoomCode(rawCode) {
  if (typeof rawCode !== 'string') {
    return { valid: false, normalized: '', error: 'Room code is required.' };
  }
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!ROOM_CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Room code must be exactly 6 letters or numbers (e.g. BTC42A).',
    };
  }
  return { valid: true, normalized, error: null };
}

export function validateRoomPasscode(rawCode) {
  if (typeof rawCode !== 'string' || rawCode.length === 0) {
    return { valid: true, normalized: '', error: null };
  }
  if (CONTROL_CHAR_REGEX.test(rawCode)) {
    return { valid: false, normalized: '', error: 'Room passcode cannot contain control characters.' };
  }
  const trimmed = rawCode.trim();
  if (trimmed.length < 4 || trimmed.length > 20) {
    return { valid: false, normalized: trimmed, error: 'Optional room passcode must be 4–20 characters.' };
  }
  return { valid: true, normalized: trimmed, error: null };
}

export function isValidSessionId(sessionId) {
  return typeof sessionId === 'string' && SESSION_ID_REGEX.test(sessionId);
}
