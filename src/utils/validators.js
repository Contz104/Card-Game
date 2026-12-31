/**
 * BIG TWO CLUB — Input & Schema Validators (validators.js)
 */

const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;
const USERNAME_REGEX = /^[A-Za-z0-9 _-]{2,24}$/;

export function validateRoomCode(rawCode) {
  if (typeof rawCode !== 'string') {
    return { valid: false, normalized: '', error: 'Room code must be text.' };
  }
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!ROOM_CODE_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: `Room code must be exactly ${ROOM_CODE_LENGTH} alphanumeric characters.`,
    };
  }
  return { valid: true, normalized, error: null };
}

export function validateUsername(rawName) {
  if (typeof rawName !== 'string') {
    return { valid: false, normalized: '', error: 'Username must be text.' };
  }
  const normalized = rawName.trim();
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username must be 2–24 characters using letters, numbers, spaces, hyphens, or underscores.',
    };
  }
  return { valid: true, normalized, error: null };
}
