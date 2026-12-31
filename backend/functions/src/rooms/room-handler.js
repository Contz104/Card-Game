/**
 * BIG TWO CLUB — Trusted Room Handler Boundary (room-handler.js)
 * Room creation, unique room code generation, capacity validation (4 players),
 * and host ownership enforcement are wired in later phases.
 */

import { assertRoomHost, sanitizeGuestPlayerName, validateIncomingSessionRequest } from '../shared/session-validator.js';

export function createRoomHandler() {
  return Object.freeze({
    domain: 'rooms',
    implemented: false,
    validateSession: validateIncomingSessionRequest,
    assertHost: assertRoomHost,
    sanitizePlayerName: sanitizeGuestPlayerName,
  });
}
