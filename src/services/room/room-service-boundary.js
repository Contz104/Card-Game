/**
 * BIG TWO CLUB — Room Service Boundary (room-service-boundary.js)
 *
 * Phase 1 defines the service boundary only.
 * Actual room creation, room code joining, and lobby synchronization are built in later phases
 * and validated by the trusted backend (never client-trusted).
 */

import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';

export class RoomServiceBoundary {
  constructor({ databaseService, sessionManager, logger = null } = {}) {
    this._db = databaseService;
    this._sessions = sessionManager;
    this._logger = logger;
  }

  getStatus() {
    return {
      databaseReady: Boolean(this._db?.isAvailable()),
      implemented: false,
      note: 'Room creation, room code joining, and lobby synchronization are deferred to later phases.',
    };
  }

  async createRoom() {
    throw new AppError('Room creation is not implemented in Phase 1.', {
      category: ERROR_CATEGORIES.APPLICATION,
      code: 'ROOM_NOT_IMPLEMENTED',
      userMessage: 'Multiplayer room creation is scheduled for a later phase.',
    });
  }
}
