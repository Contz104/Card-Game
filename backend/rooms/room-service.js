/**
 * Authoritative Room Service (Scaffold — Phase 1)
 *
 * Phase 4 implements server-controlled room creation, unique room codes,
 * 4-seat validation, ready checks, host permissions, and presence cleanup.
 */

import { ROOM_CONSTRAINTS, ROOM_STATES } from '../../config/game-config.js';

export function createRoomService() {
  return {
    constraints: ROOM_CONSTRAINTS,
    states: ROOM_STATES,
    status: 'scaffolded-phase-1',
  };
}
