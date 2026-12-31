/**
 * BIG TWO CLUB — Secure Private Room Passcode Hashing (password-hash.js)
 * Phase 4 Section 11: Never stores plaintext passwords and never exposes hashes to clients.
 * Uses Node.js built-in scrypt + per-room random salt + constant-time comparison.
 */

import crypto from 'node:crypto';

const KEY_LENGTH = 32;

export function hashRoomPasscode(rawPasscode) {
  if (typeof rawPasscode !== 'string' || rawPasscode.trim().length < 4) {
    throw new Error('INVALID_PASSCODE: Passcode must be 4–20 characters.');
  }
  const normalized = rawPasscode.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyRoomPasscode(rawPasscode, storedHash) {
  if (typeof rawPasscode !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;

  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(rawPasscode.trim(), salt, KEY_LENGTH);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
