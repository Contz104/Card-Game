/**
 * BIG TWO CLUB — Trusted Backend Auth Guard (Phase 1 Boundary)
 * Verifies Firebase Auth ID tokens before allowing any room or match mutation.
 */

export function assertAuthenticatedContext(authContext) {
  if (!authContext || typeof authContext.uid !== 'string' || !authContext.uid.trim()) {
    throw new Error('UNAUTHENTICATED: Valid Firebase Auth UID is required for backend actions.');
  }
  return authContext.uid;
}
