/**
 * BIG TWO CLUB — Trusted Match Handler Boundary (Phase 1)
 * Authoritative dealing, private hand writes (/privateHands/{matchId}/{playerId}),
 * turn validation, win detection, and statistics updates are implemented in Phases 6 & 8.
 */

import { assertAuthenticatedContext } from '../shared/auth-guard.js';

export function createMatchHandler() {
  return {
    domain: 'matches',
    implemented: false,
    scheduledPhase: 'Phase 8',
    validateCaller(authContext) {
      return assertAuthenticatedContext(authContext);
    },
  };
}
