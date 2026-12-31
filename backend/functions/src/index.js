/**
 * BIG TWO CLUB — Trusted Backend Entry Point (Phase 5)
 * Exports RoomManagerBackend, HTTP/SSE server, AuthoritativeGameService, and security boundaries.
 */

import { createRoomHandler } from './rooms/room-handler.js';
import { createPrivateHandsHandler } from './matches/private-hands-handler.js';
import { RoomManagerBackend, ROOM_STATUS, LOBBY_EVENTS, BackendRoomError } from './rooms/room-manager-backend.js';
import { createRoomHttpHandler, startRoomServer } from './server.js';
import { AuthoritativeGameService, AuthoritativeGameError } from './game-engine/game-service.js';
import { RoomChatService, ChatServiceError, CHAT_MESSAGE_TYPES, QUICK_CHAT_MESSAGES, PIXEL_EMOTES } from './communication/chat-service.js';
import { MatchHistoryService, MatchHistoryError, MAX_HISTORY_PER_SESSION } from './matches/match-history-service.js';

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
  AuthoritativeGameService,
  AuthoritativeGameError,
  RoomChatService,
  ChatServiceError,
  CHAT_MESSAGE_TYPES,
  QUICK_CHAT_MESSAGES,
  PIXEL_EMOTES,
  MatchHistoryService,
  MatchHistoryError,
  MAX_HISTORY_PER_SESSION,
};
