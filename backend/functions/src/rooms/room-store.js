/**
 * BIG TWO CLUB — Atomic Room Store & Optional Firebase RTDB Mirror (room-store.js)
 * Phase 4 Section 9:
 * - Atomic room code reservation (`roomCodes/{roomCode} -> roomId`) prevents race conditions.
 * - Keeps private room secrets (passcode hashes & session token hashes) completely isolated
 *   from public room snapshots (`rooms/{roomId}`).
 */

export class RoomStore {
  constructor({ rtdbMirror = null } = {}) {
    this._rooms = new Map();       // roomId -> public room record
    this._roomCodes = new Map();   // roomCode -> roomId
    this._roomSecrets = new Map(); // roomId -> { passcodeHash, tokenHashesBySession: Map }
    this._sessions = new Map();    // sessionId -> { playerName, currentRoom, connectionStatus, lastActiveAt }
    this._rtdbMirror = rtdbMirror;
  }

  hasRoomCode(roomCode) {
    return this._roomCodes.has(roomCode);
  }

  getRoomIdByCode(roomCode) {
    return this._roomCodes.get(roomCode) ?? null;
  }

  getRoom(roomId) {
    return this._rooms.get(roomId) ?? null;
  }

  getSecrets(roomId) {
    return this._roomSecrets.get(roomId) ?? null;
  }

  /**
   * Atomically reserves a room code and creates the room + isolated secret record.
   */
  createRoomAtomic({ room, secrets }) {
    if (this._roomCodes.has(room.roomCode)) {
      throw new Error('ROOM_CODE_COLLISION: Room code already reserved.');
    }
    this._roomCodes.set(room.roomCode, room.roomId);
    this._rooms.set(room.roomId, room);
    this._roomSecrets.set(room.roomId, secrets);
    this._mirrorRoom(room);
    return room;
  }

  saveRoom(room) {
    this._rooms.set(room.roomId, room);
    this._mirrorRoom(room);
    return room;
  }

  releaseRoomCode(roomCode) {
    this._roomCodes.delete(roomCode);
    this._rtdbMirror?.removeRoomCode?.(roomCode);
  }

  saveSession(sessionId, record) {
    this._sessions.set(sessionId, { ...record });
    this._rtdbMirror?.writeSession?.(sessionId, record);
  }

  getSession(sessionId) {
    return this._sessions.get(sessionId) ?? null;
  }

  listActiveRoomIds() {
    return Array.from(this._rooms.keys());
  }

  deleteRoom(roomId) {
    const room = this._rooms.get(roomId);
    if (room?.roomCode && this._roomCodes.get(room.roomCode) === roomId) {
      this._roomCodes.delete(room.roomCode);
    }
    this._rooms.delete(roomId);
    this._roomSecrets.delete(roomId);
  }

  pruneExpiredSessions(maxAgeMs, now = Date.now()) {
    let removed = 0;
    for (const [sid, rec] of this._sessions.entries()) {
      if (!rec.currentRoom && typeof rec.lastActiveAt === 'number' && now - rec.lastActiveAt >= maxAgeMs) {
        this._sessions.delete(sid);
        removed += 1;
      }
    }
    return removed;
  }

  _mirrorRoom(room) {
    if (!this._rtdbMirror) return;
    this._rtdbMirror.writeRoom?.(room.roomId, room);
    if (room.status !== 'closed') {
      this._rtdbMirror.writeRoomCode?.(room.roomCode, { roomId: room.roomId });
    }
  }
}
