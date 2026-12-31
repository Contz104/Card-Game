/**
 * BIG TWO CLUB — Trusted Backend Entry Point (Phase 1 Foundation)
 * Uses Anonymous Guest session token verification — NO Firebase Authentication dependency.
 */

import { createRoomHandler } from './rooms/room-handler.js';
import { createPrivateHandsHandler } from './matches/private-hands-handler.js';

export const backendService = Object.freeze({
  identityModel: 'anonymous-guest',
  rooms: createRoomHandler(),
  privateHands: createPrivateHandsHandler(),
});
