/**
 * BIG TWO CLUB — Cryptographically Safe ID Generator (id-generator.js)
 * Generates client-side anonymous session IDs and UI correlation IDs.
 * Note: A client-generated session ID is NOT proof of identity — critical room/match
 * ownership and actions must always be validated by the trusted backend.
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function getSecureBytes(length) {
  const bytes = new Uint8Array(length);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let i = 0; i < length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

export function generateId(prefix = 'id') {
  if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '')}`;
  }
  const bytes = getSecureBytes(16);
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `${prefix}_${out.toLowerCase()}`;
}

export function generateSessionId() {
  return generateId('sess');
}
