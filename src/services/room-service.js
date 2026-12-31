/**
 * BIG TWO CLUB — Multiplayer Room Service Boundary (room-service.js)
 *
 * Phase 1 establishes the service boundary and room-code validation helper.
 * Actual 4-player online rooms are built in Phase 4 with trusted backend validation.
 */

import { AppError, ERROR_CATEGORIES } from '../core/error-handler.js';
import { validateRoomCode } from '../utils/validators.js';

export class RoomService {
  constructor({ firebaseDatabaseAdapter, logger = null } = {}) {
    this._dbAdapter = firebaseDatabaseAdapter;
    this._logger = logger;
  }

  validateCode(rawCode) {
    return validateRoomCode(rawCode);
  }

  getStatus() {
    return {
      ready: Boolean(this._dbAdapter?.isAvailable()),
      phaseImplemented: false,
      note: 'Online multiplayer room creation and joining are scheduled for Phase 4.',
    };
  }

  async createRoom() {
    throw new AppError('Room creation is not implemented in Phase 1.', {
      category: ERROR_CATEGORIES.APPLICATION,
      code: 'ROOM_PHASE_PENDING',
      userMessage: 'Private online rooms will be available in Phase 4.',
    });
  }
}
