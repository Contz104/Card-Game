/**
 * BIG TWO CLUB — Private Hands Isolation Handler Boundary (private-hands-handler.js)
 *
 * Keeps `/privateHands/{roomId}/{sessionId}/cards` completely separate from public
 * `/rooms/{roomId}` records and enforces strict per-session ownership checks so
 * other players can never read hidden cards.
 */

import { validateIncomingSessionRequest } from '../shared/session-validator.js';

export function createPrivateHandsHandler() {
  return Object.freeze({
    domain: 'privateHands',
    implemented: false,
    assertHandOwner({ request, targetSessionId }) {
      const verified = validateIncomingSessionRequest(request);
      if (verified.sessionId !== targetSessionId) {
        throw new Error('FORBIDDEN_PRIVATE_HAND: A session may only access its own hidden cards.');
      }
      return true;
    },
  });
}
