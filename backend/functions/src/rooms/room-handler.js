/**
 * BIG TWO CLUB — Trusted Room Handler Boundary (Phase 1)
 * Room creation, unique room codes, seat allocation, and host authority are implemented in Phase 4.
 */

import { assertAuthenticatedContext } from '../shared/auth-guard.js';

export function createRoomHandler() {
  return {
    domain: 'rooms',
    implemented: false,
    scheduledPhase: 'Phase 4',
    validateCaller(authContext) {
      return assertAuthenticatedContext(authContext);
    },
  };
}
