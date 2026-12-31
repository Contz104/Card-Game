/**
 * BIG TWO CLUB — Cryptographically Random Non-Sequential Room Code Generator
 * Phase 4 Section 2: Excludes visually confusing characters (0, O, 1, I, L).
 */

import crypto from 'node:crypto';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;

export function generateRandomRoomCode(length = ROOM_CODE_LENGTH) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function generateRoomId() {
  return `room_${crypto.randomBytes(10).toString('hex')}`;
}
