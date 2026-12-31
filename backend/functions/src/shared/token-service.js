/**
 * BIG TWO CLUB — Server-Issued Temporary Room Token Service (token-service.js)
 * Phase 4 Section 10: A guest sessionId alone is never proof of identity.
 * The backend issues an opaque room credential per joining session and verifies its SHA-256 hash.
 */

import crypto from 'node:crypto';

export function issueSessionToken() {
  const token = `rtok_${crypto.randomBytes(24).toString('hex')}`;
  const hash = hashSessionToken(token);
  return { token, hash };
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function verifySessionToken(candidateToken, expectedHash) {
  if (typeof candidateToken !== 'string' || typeof expectedHash !== 'string') {
    return false;
  }
  const candidateBuf = Buffer.from(hashSessionToken(candidateToken), 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}
