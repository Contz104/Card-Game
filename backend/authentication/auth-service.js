/**
 * Backend Authentication Verification Service (Scaffold — Phase 1)
 *
 * Phase 3/4 verifies Firebase Auth ID tokens sent by clients so every
 * room and gameplay action is bound to a verified Firebase UID.
 */

export function createAuthService({ tokenVerifier = null } = {}) {
  return {
    async verifyPlayerToken(idToken) {
      if (!tokenVerifier) {
        throw new Error('Firebase Admin tokenVerifier is not configured yet (wired in Phase 3/4).');
      }
      if (!idToken || typeof idToken !== 'string') {
        throw new Error('Missing or invalid authentication token.');
      }
      return tokenVerifier.verifyIdToken(idToken);
    },
  };
}
