/**
 * BIG TWO CLUB — Trusted Backend Entry Point (Phase 4)
 * Exports the authoritative RoomManagerBackend, HTTP/SSE handler (Cloud Functions or Node.js host),
 * and private-hands isolation boundaries.
 */

import { createRoomHandler } from './rooms/room-handler.js';
import { createPrivateHandsHandler } from './matches/private-hands-handler.js';
import { RoomManagerBackend, ROOM_STATUS, LOBBY_EVENTS, BackendRoomError } from './rooms/room-manager-backend.js';
import { createRoomHttpHandler, startRoomServer } from './server.js';

export const backendService = Object.freeze({
  identityModel: 'anonymous-guest',
  rooms: createRoomHandler(),
  privateHands: createPrivateHandsHandler(),
});

export {
  RoomManagerBackend,
  ROOM_STATUS,
  LOBBY_EVENTS,
  BackendRoomError,
  createRoomHttpHandler,
  startRoomServer,
};
