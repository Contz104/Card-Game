/**
 * BIG TWO CLUB — Application-Level ID Generator (id-generator.js)
 *
 * Uses cryptographically strong randomness when available for client-side
 * correlation IDs, notification IDs, and session tokens.
 * Authoritative room IDs, room codes, and match IDs are generated and validated
 * by the trusted backend in Phases 4 & 8.
 */

const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomBytes(length) {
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
    return `${prefix}_${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  const bytes = randomBytes(12);
  let body = '';
  for (let i = 0; i < bytes.length; i += 1) {
    body += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
  }
  return `${prefix}_${body.toLowerCase()}`;
}

export function generateCorrelationToken(length = 8) {
  const bytes = randomBytes(length);
  let token = '';
  for (let i = 0; i < length; i += 1) {
    token += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
  }
  return token;
}
