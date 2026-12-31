/**
 * BIG TWO CLUB — Backend Functions Entry Point (Phase 1 Foundation)
 *
 * NOTE ON FIREBASE PLANS:
 * Firebase Cloud Functions require the Blaze (pay-as-you-go) plan.
 * Keeping handlers pure and modular here allows deployment either to
 * Firebase Functions (Blaze) OR to any free-tier Node.js host using Firebase Admin SDK.
 */

import { createRoomHandler } from './rooms/room-handler.js';
import { createMatchHandler } from './matches/match-handler.js';
import { isModeSupportedByBackend, SUPPORTED_BACKEND_MODES } from './game-engine/engine-bridge.js';

export const backendHandlers = Object.freeze({
  rooms: createRoomHandler(),
  matches: createMatchHandler(),
  supportedModes: SUPPORTED_BACKEND_MODES,
  isModeSupportedByBackend,
});
