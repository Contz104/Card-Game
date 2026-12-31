/**
 * BIG TWO CLUB — Room Manager Module (room-manager.js)
 *
 * Phase 1 establishes room data structures, room code format validation,
 * and state definitions. Phase 4 wires real-time Firebase RTDB + backend
 * room creation, joining, readiness, and host controls.
 */

import { ROOM_CONSTRAINTS, ROOM_STATES } from '../config/game-config.js';

export class RoomManager {
  constructor() {
    this._currentRoom = null;
  }

  getCurrentRoom() {
    return this._currentRoom ? structuredClone(this._currentRoom) : null;
  }

  /**
   * Normalizes and validates a room code against platform rules.
   */
  validateRoomCodeFormat(rawCode) {
    if (typeof rawCode !== 'string') {
      return { valid: false, normalized: '', reason: 'Room code must be text.' };
    }
    const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (normalized.length !== ROOM_CONSTRAINTS.roomCodeLength) {
      return {
        valid: false,
        normalized,
        reason: `Room code must be exactly ${ROOM_CONSTRAINTS.roomCodeLength} characters.`,
      };
    }
    return { valid: true, normalized, reason: null };
  }

  /**
   * Creates an empty canonical room record shape (server-populated in Phase 4).
   */
  createEmptyRoomModel({ roomId = null, roomCode = '', hostId = null, gameMode = 'malaysian-big-two' } = {}) {
    return {
      roomId,
      roomCode,
      hostId,
      gameMode,
      status: ROOM_STATES.WAITING,
      maxPlayers: ROOM_CONSTRAINTS.maxPlayers,
      players: [],
      settings: {
        isPrivate: true,
        hasPassword: false,
        allowSpectators: false,
        rulesetId: 'big-two-club-default',
      },
    };
  }
}
