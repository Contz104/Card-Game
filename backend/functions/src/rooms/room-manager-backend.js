/**
 * BIG TWO CLUB — Authoritative Multiplayer Room Manager Backend (room-manager-backend.js)
 * Phase 4 Sections 2–13:
 * - Authoritative 4-seat Malaysian Big Two room lifecycle.
 * - Server-issued session tokens (never trusts raw client sessionId or client host flag).
 * - Atomic room code allocation, duplicate seat prevention, private scrypt passcode hashing.
 * - Ready system with automatic reset when players leave/disconnect.
 * - Host management & automatic host transfer to earliest eligible connected player.
 * - Configurable disconnect grace period + secure reconnection.
 * - Strict Start Game transition (4 players, all online, all ready, waiting -> starting -> in_game).
 */

import { generateRandomRoomCode, generateRoomId } from './room-code-generator.js';
import { RoomStore } from './room-store.js';
import { hashRoomPasscode, verifyRoomPasscode } from '../shared/password-hash.js';
import { issueSessionToken, verifySessionToken } from '../shared/token-service.js';
import {
  assertRoomHost,
  sanitizeGuestPlayerName,
  validateIncomingSessionRequest,
} from '../shared/session-validator.js';
import { AIPlayer } from '../../../../src/game-modes/big-two/ai/ai-player.js';
import { AIPersonalityManager } from '../../../../src/game-modes/big-two/ai/ai-personality-manager.js';

const aiPersonalityMgr = new AIPersonalityManager();

export const ROOM_STATUS = Object.freeze({
  WAITING: 'waiting',
  STARTING: 'starting',
  IN_GAME: 'in_game',
  CLOSED: 'closed',
});

export const LOBBY_EVENTS = Object.freeze({
  ROOM_CREATED: 'ROOM_CREATED',
  PLAYER_JOINED: 'PLAYER_JOINED',
  PLAYER_LEFT: 'PLAYER_LEFT',
  PLAYER_READY_CHANGED: 'PLAYER_READY_CHANGED',
  PLAYER_DISCONNECTED: 'PLAYER_DISCONNECTED',
  PLAYER_RECONNECTED: 'PLAYER_RECONNECTED',
  PLAYER_REMOVED_TIMEOUT: 'PLAYER_REMOVED_TIMEOUT',
  HOST_CHANGED: 'HOST_CHANGED',
  GAME_STARTING: 'GAME_STARTING',
  RETURNED_TO_LOBBY: 'RETURNED_TO_LOBBY',
  REMATCH_STARTED: 'REMATCH_STARTED',
  ROOM_CLOSED: 'ROOM_CLOSED',
});

const SUPPORTED_GAME_MODES = new Set(['big-two']);
const ALLOWED_VISIBILITIES = new Set(['public', 'private']);

export class BackendRoomError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'BackendRoomError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class RoomManagerBackend {
  constructor({
    store = new RoomStore(),
    gracePeriodMs = 30_000,
    nowProvider = () => Date.now(),
    gameService = null,
    chatService = null,
    matchHistoryService = null,
    aiThinkDelayMs = 0,
    autoScheduleAI = false,
  } = {}) {
    this._store = store;
    this._gracePeriodMs = gracePeriodMs;
    this._now = nowProvider;
    this._gameService = gameService;
    this._chatService = chatService;
    this._matchHistoryService = matchHistoryService;
    this._aiThinkDelayMs = Math.max(0, Number(aiThinkDelayMs) || 0);
    this._autoScheduleAI = Boolean(autoScheduleAI);
    this._subscribers = new Map(); // roomId -> Set<listener>
  }

  getGameService() {
    return this._gameService;
  }

  getChatService() {
    return this._chatService;
  }

  /**
   * Verifies room membership + sessionToken and returns authoritative player seat details
   * (used by RoomChatService so clients can NEVER spoof sender names or room membership).
   */
  verifyRoomMember({ roomId, sessionId, sessionToken }) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    if (room.status === ROOM_STATUS.CLOSED) {
      throw new BackendRoomError('ROOM_CLOSED', 'This room is closed.', 410);
    }
    const seatNumber = this._findSeatBySession(room, sessionId);
    if (seatNumber === null || !room.players[seatNumber]) {
      throw new BackendRoomError('SESSION_NOT_IN_ROOM', 'Player is not seated in this room.', 403);
    }
    return {
      room: this._toPublicRoom(room),
      seatNumber,
      player: { ...room.players[seatNumber] },
    };
  }

  subscribeRoom(roomId, listener) {
    if (!this._subscribers.has(roomId)) {
      this._subscribers.set(roomId, new Set());
    }
    this._subscribers.get(roomId).add(listener);
    return () => {
      const set = this._subscribers.get(roomId);
      if (!set) return;
      set.delete(listener);
      if (set.size === 0) this._subscribers.delete(roomId);
    };
  }

  _emitRoomUpdate(room, eventType, message, meta = {}) {
    const publicSnapshot = this._toPublicRoom(room);
    const eventEntry = {
      id: `evt_${this._now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: eventType,
      message,
      timestamp: this._now(),
      meta,
    };

    room.events.push(eventEntry);
    if (room.events.length > 25) {
      room.events.shift();
    }

    const payload = {
      event: eventEntry,
      room: this._toPublicRoom(room),
    };

    const listeners = this._subscribers.get(room.roomId);
    if (listeners) {
      for (const fn of Array.from(listeners)) {
        try {
          fn(payload);
        } catch {
          // Isolate subscriber errors
        }
      }
    }
    return payload;
  }

  _toPublicRoom(room) {
    const playersObj = {};
    for (const seat of [1, 2, 3, 4]) {
      const p = room.players[seat];
      playersObj[seat] = p
        ? {
            sessionId: p.sessionId,
            playerName: p.playerName,
            seatNumber: p.seatNumber,
            ready: Boolean(p.ready),
            connectionStatus: p.connectionStatus,
            joinedAt: p.joinedAt,
            disconnectedAt: p.disconnectedAt ?? null,
            isAI: Boolean(p.isAI),
            aiDifficulty: p.aiDifficulty ?? null,
            aiPersonality: p.aiPersonality ?? null,
          }
        : null;
    }

    return {
      roomId: room.roomId,
      roomCode: room.roomCode,
      gameMode: room.gameMode,
      visibility: room.visibility,
      hasPasscode: Boolean(room.hasPasscode),
      status: room.status,
      hostSessionId: room.hostSessionId,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      playerCount: room.playerCount,
      maxPlayers: room.maxPlayers,
      minPlayers: room.minPlayers,
      gracePeriodMs: this._gracePeriodMs,
      players: playersObj,
      gameState: room.gameState ? { ...room.gameState } : null,
      events: room.events.slice(-15),
    };
  }

  _recomputePlayerCount(room) {
    let count = 0;
    for (const seat of [1, 2, 3, 4]) {
      if (room.players[seat]) count += 1;
    }
    room.playerCount = count;
    room.updatedAt = this._now();
  }

  _resetAllReady(room) {
    for (const seat of [1, 2, 3, 4]) {
      if (room.players[seat]) {
        room.players[seat].ready = false;
      }
    }
  }

  _findSeatBySession(room, sessionId) {
    for (const seat of [1, 2, 3, 4]) {
      if (room.players[seat]?.sessionId === sessionId) {
        return seat;
      }
    }
    return null;
  }

  _findFirstEmptySeat(room) {
    for (const seat of [1, 2, 3, 4]) {
      if (!room.players[seat]) return seat;
    }
    return null;
  }

  _findEarliestConnectedPlayer(room, excludeSessionId = null) {
    const eligible = [1, 2, 3, 4]
      .map((seat) => room.players[seat])
      .filter((p) => p && !p.isAI && p.connectionStatus === 'online' && p.sessionId !== excludeSessionId)
      .sort((a, b) => a.joinedAt - b.joinedAt);
    return eligible[0] || null;
  }

  _requireValidRoomAndToken(roomId, sessionId, sessionToken) {
    const room = this._store.getRoom(roomId);
    if (!room) {
      throw new BackendRoomError('ROOM_NOT_FOUND', 'Room not found.', 404);
    }

    const secrets = this._store.getSecrets(roomId);
    const expectedHash = secrets?.tokenHashesBySession?.get(sessionId);
    if (!expectedHash) {
      throw new BackendRoomError('SESSION_NOT_IN_ROOM', 'Your session is not authorized for this room.', 403);
    }

    try {
      validateIncomingSessionRequest({
        sessionId,
        sessionToken,
        expectedTokenHash: expectedHash,
        tokenVerifier: verifySessionToken,
      });
    } catch {
      throw new BackendRoomError('INVALID_SESSION_TOKEN', 'Invalid or expired room credential.', 403);
    }

    return { room, secrets };
  }

  _allocateUniqueCode() {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const candidate = generateRandomRoomCode();
      if (!this._store.hasRoomCode(candidate)) {
        return candidate;
      }
    }
    throw new BackendRoomError('CODE_ALLOCATION_FAILED', 'Unable to allocate unique room code. Please retry.', 503);
  }

  /**
   * 1. CREATE ROOM
   */
  createRoom({ sessionId, playerName, gameMode = 'big-two', visibility = 'private', passcode = '' } = {}) {
    if (typeof sessionId !== 'string' || !/^sess_[a-z0-9]{16,40}$/i.test(sessionId)) {
      throw new BackendRoomError('INVALID_SESSION', 'Valid guest session ID is required.', 400);
    }

    let cleanName;
    try {
      cleanName = sanitizeGuestPlayerName(playerName);
    } catch (err) {
      throw new BackendRoomError('INVALID_PLAYER_NAME', err.message, 400);
    }

    if (!SUPPORTED_GAME_MODES.has(gameMode)) {
      throw new BackendRoomError('UNSUPPORTED_GAME_MODE', `Game mode "${gameMode}" is not available.`, 400);
    }

    const cleanVisibility = ALLOWED_VISIBILITIES.has(visibility) ? visibility : 'private';
    let passcodeHash = null;
    if (cleanVisibility === 'private' && passcode && String(passcode).trim().length > 0) {
      try {
        passcodeHash = hashRoomPasscode(String(passcode));
      } catch (err) {
        throw new BackendRoomError('INVALID_PASSCODE', err.message, 400);
      }
    }

    const now = this._now();
    const roomId = generateRoomId();
    const roomCode = this._allocateUniqueCode();
    const { token, hash } = issueSessionToken();

    const room = {
      roomId,
      roomCode,
      gameMode,
      visibility: cleanVisibility,
      hasPasscode: Boolean(passcodeHash),
      status: ROOM_STATUS.WAITING,
      hostSessionId: sessionId,
      createdAt: now,
      updatedAt: now,
      playerCount: 1,
      maxPlayers: 4,
      minPlayers: 4,
      players: {
        1: {
          sessionId,
          playerName: cleanName,
          seatNumber: 1,
          ready: false,
          connectionStatus: 'online',
          joinedAt: now,
          disconnectedAt: null,
        },
        2: null,
        3: null,
        4: null,
      },
      gameState: {
        status: 'waiting',
        startedAt: null,
      },
      events: [],
    };

    const tokenHashesBySession = new Map();
    tokenHashesBySession.set(sessionId, hash);

    this._store.createRoomAtomic({
      room,
      secrets: { passcodeHash, tokenHashesBySession },
    });

    this._store.saveSession(sessionId, {
      playerName: cleanName,
      currentRoom: roomId,
      connectionStatus: 'online',
      lastActiveAt: now,
    });
    this._matchHistoryService?.registerTrustedTokenHash?.(sessionId, hash);
    this._chatService?.addSystemMessage?.(roomId, `${cleanName} created room ${roomCode}.`, {
      event: LOBBY_EVENTS.ROOM_CREATED,
    });

    this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CREATED, `${cleanName} created room ${roomCode}.`, {
      seatNumber: 1,
    });

    return {
      room: this._toPublicRoom(room),
      seatNumber: 1,
      sessionToken: token,
    };
  }

  /**
   * 2. JOIN ROOM
   */
  joinRoom({ sessionId, playerName, roomCode, passcode = '' } = {}) {
    if (typeof sessionId !== 'string' || !/^sess_[a-z0-9]{16,40}$/i.test(sessionId)) {
      throw new BackendRoomError('INVALID_SESSION', 'Valid guest session ID is required.', 400);
    }

    let cleanName;
    try {
      cleanName = sanitizeGuestPlayerName(playerName);
    } catch (err) {
      throw new BackendRoomError('INVALID_PLAYER_NAME', err.message, 400);
    }

    const normalizedCode = String(roomCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (normalizedCode.length !== 6) {
      throw new BackendRoomError('INVALID_ROOM_CODE', 'Room code must be 6 letters or numbers.', 400);
    }

    const roomId = this._store.getRoomIdByCode(normalizedCode);
    if (!roomId) {
      throw new BackendRoomError('ROOM_NOT_FOUND', `Room "${normalizedCode}" was not found.`, 404);
    }

    const room = this._store.getRoom(roomId);
    if (!room || room.status === ROOM_STATUS.CLOSED) {
      throw new BackendRoomError('ROOM_CLOSED', 'This room has been closed.', 410);
    }

    if (room.status !== ROOM_STATUS.WAITING) {
      throw new BackendRoomError('ROOM_ALREADY_STARTED', 'This match has already started.', 409);
    }

    // Prevent duplicate seat occupancy by the same active session
    const existingSeat = this._findSeatBySession(room, sessionId);
    if (existingSeat !== null) {
      throw new BackendRoomError('DUPLICATE_SESSION', 'Your session already occupies a seat in this room.', 409);
    }

    const secrets = this._store.getSecrets(roomId);
    if (secrets?.passcodeHash) {
      if (!passcode || !verifyRoomPasscode(String(passcode), secrets.passcodeHash)) {
        throw new BackendRoomError('INVALID_PASSCODE', 'Incorrect private room passcode.', 403);
      }
    }

    const emptySeat = this._findFirstEmptySeat(room);
    if (emptySeat === null) {
      throw new BackendRoomError('ROOM_FULL', 'This room is full (4/4 players).', 409);
    }

    const now = this._now();
    const { token, hash } = issueSessionToken();
    secrets.tokenHashesBySession.set(sessionId, hash);

    room.players[emptySeat] = {
      sessionId,
      playerName: cleanName,
      seatNumber: emptySeat,
      ready: false,
      connectionStatus: 'online',
      joinedAt: now,
      disconnectedAt: null,
    };

    this._recomputePlayerCount(room);
    this._store.saveRoom(room);
    this._store.saveSession(sessionId, {
      playerName: cleanName,
      currentRoom: roomId,
      connectionStatus: 'online',
      lastActiveAt: now,
    });
    this._matchHistoryService?.registerTrustedTokenHash?.(sessionId, hash);
    this._chatService?.addSystemMessage?.(roomId, `${cleanName} joined the room (Seat ${emptySeat}).`, {
      event: LOBBY_EVENTS.PLAYER_JOINED,
    });

    this._emitRoomUpdate(room, LOBBY_EVENTS.PLAYER_JOINED, `${cleanName} joined Seat ${emptySeat}.`, {
      seatNumber: emptySeat,
    });

    return {
      room: this._toPublicRoom(room),
      seatNumber: emptySeat,
      sessionToken: token,
    };
  }

  /**
   * 3. PLAYER READY TOGGLE
   */
  setReady({ roomId, sessionId, sessionToken, ready } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    if (room.status !== ROOM_STATUS.WAITING) {
      throw new BackendRoomError('INVALID_ROOM_STATE', 'Ready status can only change while waiting in lobby.', 409);
    }

    const seat = this._findSeatBySession(room, sessionId);
    if (seat === null) {
      throw new BackendRoomError('SEAT_NOT_FOUND', 'Player seat not found in room.', 404);
    }

    const player = room.players[seat];
    if (player.connectionStatus !== 'online') {
      throw new BackendRoomError('PLAYER_OFFLINE', 'Reconnect before changing ready status.', 409);
    }

    player.ready = Boolean(ready);
    room.updatedAt = this._now();
    this._store.saveRoom(room);

    this._emitRoomUpdate(
      room,
      LOBBY_EVENTS.PLAYER_READY_CHANGED,
      `${player.playerName} is ${player.ready ? 'READY' : 'not ready'}.`,
      { seatNumber: seat, ready: player.ready }
    );

    return { room: this._toPublicRoom(room) };
  }

  /**
   * 4. LEAVE ROOM
   */
  leaveRoom({ roomId, sessionId, sessionToken } = {}) {
    const { room, secrets } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    const seat = this._findSeatBySession(room, sessionId);
    if (seat === null) {
      throw new BackendRoomError('SEAT_NOT_FOUND', 'Player is not seated in this room.', 404);
    }

    const leavingPlayer = room.players[seat];
    room.players[seat] = null;
    secrets.tokenHashesBySession.delete(sessionId);
    this._recomputePlayerCount(room);

    // Section 5: Reset ready status when a player leaves
    if (room.status === ROOM_STATUS.WAITING) {
      this._resetAllReady(room);
    }

    this._store.saveSession(sessionId, {
      playerName: leavingPlayer.playerName,
      currentRoom: null,
      connectionStatus: 'online',
      lastActiveAt: this._now(),
    });

    if (room.playerCount === 0) {
      room.status = ROOM_STATUS.CLOSED;
      this._store.releaseRoomCode(room.roomCode);
      this._store.saveRoom(room);
      this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CLOSED, `${leavingPlayer.playerName} left. Room closed.`);
      return { room: this._toPublicRoom(room), closed: true };
    }

    let hostChangedTo = null;
    if (room.hostSessionId === sessionId) {
      const nextHost = this._findEarliestConnectedPlayer(room, sessionId) ||
        [1, 2, 3, 4].map((s) => room.players[s]).find(Boolean);
      if (nextHost) {
        room.hostSessionId = nextHost.sessionId;
        hostChangedTo = nextHost;
      }
    }

    this._store.saveRoom(room);
    this._chatService?.addSystemMessage?.(roomId, `${leavingPlayer.playerName} left the room.`, {
      event: LOBBY_EVENTS.PLAYER_LEFT,
    });
    this._emitRoomUpdate(room, LOBBY_EVENTS.PLAYER_LEFT, `${leavingPlayer.playerName} left the room.`, {
      seatNumber: seat,
    });

    if (hostChangedTo) {
      this._emitRoomUpdate(
        room,
        LOBBY_EVENTS.HOST_CHANGED,
        `${hostChangedTo.playerName} is now the room host.`,
        { newHostSessionId: hostChangedTo.sessionId }
      );
    }

    return { room: this._toPublicRoom(room), closed: false };
  }

  /**
   * 5. DISCONNECT & GRACE PERIOD + HOST REASSIGNMENT
   */
  markDisconnected({ roomId, sessionId, sessionToken } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    const seat = this._findSeatBySession(room, sessionId);
    if (seat === null) {
      throw new BackendRoomError('SEAT_NOT_FOUND', 'Player seat not found.', 404);
    }

    const player = room.players[seat];
    if (player.connectionStatus === 'disconnected') {
      return { room: this._toPublicRoom(room) };
    }

    player.connectionStatus = 'disconnected';
    player.ready = false;
    player.disconnectedAt = this._now();
    room.updatedAt = this._now();

    let nextHost = null;
    if (room.hostSessionId === sessionId) {
      nextHost = this._findEarliestConnectedPlayer(room, sessionId);
      if (nextHost) {
        room.hostSessionId = nextHost.sessionId;
      }
    }

    this._store.saveRoom(room);
    this._store.saveSession(sessionId, {
      playerName: player.playerName,
      currentRoom: roomId,
      connectionStatus: 'offline',
      lastActiveAt: this._now(),
    });

    this._emitRoomUpdate(
      room,
      LOBBY_EVENTS.PLAYER_DISCONNECTED,
      `${player.playerName} disconnected (seat held during grace period).`,
      { seatNumber: seat }
    );
    this._chatService?.addSystemMessage?.(roomId, `${player.playerName} disconnected.`, {
      event: LOBBY_EVENTS.PLAYER_DISCONNECTED,
    });

    if (room.status === ROOM_STATUS.IN_GAME && room.gameState?.gameId && this._gameService) {
      try {
        this._gameService.markPlayerDisconnected({
          gameId: room.gameState.gameId,
          sessionId,
          sessionToken,
        });
      } catch {
        // Isolate secondary game sync errors
      }
    }

    if (nextHost) {
      this._emitRoomUpdate(
        room,
        LOBBY_EVENTS.HOST_CHANGED,
        `Host transferred to ${nextHost.playerName}.`,
        { newHostSessionId: nextHost.sessionId }
      );
    }

    return { room: this._toPublicRoom(room) };
  }

  /**
   * Removes disconnected seats whose reconnection grace period has elapsed.
   */
  processExpiredGracePeriods() {
    const now = this._now();
    const removed = [];

    for (const roomId of this._store.listActiveRoomIds()) {
      const room = this._store.getRoom(roomId);
      if (!room || room.status === ROOM_STATUS.CLOSED) continue;
      const secrets = this._store.getSecrets(roomId);

      let changed = false;
      for (const seat of [1, 2, 3, 4]) {
        const player = room.players[seat];
        if (
          player &&
          !player.isAI &&
          player.connectionStatus === 'disconnected' &&
          typeof player.disconnectedAt === 'number' &&
          now - player.disconnectedAt >= this._gracePeriodMs
        ) {
          // During an active match (IN_GAME), preserve the seat & authoritative game state
          // (never auto-replace a disconnected human with an AI or allow another session to steal the seat).
          if (room.status === ROOM_STATUS.IN_GAME) {
            continue;
          }
          room.players[seat] = null;
          secrets?.tokenHashesBySession?.delete(player.sessionId);
          removed.push({ roomId, seatNumber: seat, playerName: player.playerName });
          changed = true;

          if (room.status === ROOM_STATUS.WAITING) {
            this._resetAllReady(room);
          }

          this._recomputePlayerCount(room);

          if (room.playerCount === 0) {
            room.status = ROOM_STATUS.CLOSED;
            this._store.releaseRoomCode(room.roomCode);
            this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CLOSED, 'All players timed out. Room closed.');
          } else {
            if (room.hostSessionId === player.sessionId) {
              const fallbackHost = this._findEarliestConnectedPlayer(room, player.sessionId);
              if (fallbackHost) {
                room.hostSessionId = fallbackHost.sessionId;
                this._emitRoomUpdate(room, LOBBY_EVENTS.HOST_CHANGED, `${fallbackHost.playerName} is now the host.`);
              }
            }
            this._emitRoomUpdate(
              room,
              LOBBY_EVENTS.PLAYER_REMOVED_TIMEOUT,
              `${player.playerName} did not reconnect in time and Seat ${seat} was released.`,
              { seatNumber: seat }
            );
          }
        }
      }

      if (changed) {
        this._store.saveRoom(room);
      }
    }

    return removed;
  }

  /**
   * 6. SECURE RECONNECTION
   */
  reconnectRoom({ roomId, sessionId, sessionToken } = {}) {
    this.processExpiredGracePeriods();
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);

    if (room.status === ROOM_STATUS.CLOSED) {
      throw new BackendRoomError('ROOM_CLOSED', 'This room is already closed.', 410);
    }

    const seat = this._findSeatBySession(room, sessionId);
    if (seat === null) {
      throw new BackendRoomError('RECONNECT_EXPIRED', 'Your seat grace period expired.', 410);
    }

    const player = room.players[seat];
    const wasDisconnected = player.connectionStatus !== 'online';
    player.connectionStatus = 'online';
    player.disconnectedAt = null;
    room.updatedAt = this._now();

    this._store.saveRoom(room);
    this._store.saveSession(sessionId, {
      playerName: player.playerName,
      currentRoom: roomId,
      connectionStatus: 'online',
      lastActiveAt: this._now(),
    });

    if (wasDisconnected) {
      this._emitRoomUpdate(room, LOBBY_EVENTS.PLAYER_RECONNECTED, `${player.playerName} reconnected.`, {
        seatNumber: seat,
      });
      this._chatService?.addSystemMessage?.(roomId, `${player.playerName} reconnected.`, {
        event: LOBBY_EVENTS.PLAYER_RECONNECTED,
      });
    }

    if (room.status === ROOM_STATUS.IN_GAME && room.gameState?.gameId && this._gameService) {
      try {
        this._gameService.reconnectPlayer({
          gameId: room.gameState.gameId,
          sessionId,
          sessionToken,
        });
      } catch {
        // Ignore if game already closed
      }
    }

    return {
      room: this._toPublicRoom(room),
      seatNumber: seat,
    };
  }

  /**
   * 7. HOST TRANSFER
   */
  transferHost({ roomId, sessionId, sessionToken, targetSeatNumber } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can transfer host ownership.', 403);
    }

    const target = room.players[Number(targetSeatNumber)];
    if (!target || target.connectionStatus !== 'online') {
      throw new BackendRoomError('INVALID_HOST_TARGET', 'Target player must be seated and connected.', 400);
    }

    room.hostSessionId = target.sessionId;
    room.updatedAt = this._now();
    this._store.saveRoom(room);

    this._emitRoomUpdate(
      room,
      LOBBY_EVENTS.HOST_CHANGED,
      `Host ownership transferred to ${target.playerName}.`,
      { newHostSessionId: target.sessionId }
    );

    return { room: this._toPublicRoom(room) };
  }

  /**
   * 8. CLOSE ROOM (Host Only)
   */
  closeRoom({ roomId, sessionId, sessionToken } = {}) {
    const { room, secrets } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can close the room.', 403);
    }

    room.status = ROOM_STATUS.CLOSED;
    room.updatedAt = this._now();
    this._store.releaseRoomCode(room.roomCode);
    secrets.tokenHashesBySession.clear();
    this._store.saveRoom(room);

    this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CLOSED, 'The host closed this room.');
    return { room: this._toPublicRoom(room) };
  }

  /**
   * 9. START GAME TRANSITION (Strict 4-player online + ready validation)
   */
  startGame({ roomId, sessionId, sessionToken } = {}) {
    this.processExpiredGracePeriods();
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);

    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can start the game.', 403);
    }

    if (room.status !== ROOM_STATUS.WAITING) {
      throw new BackendRoomError('INVALID_ROOM_STATE', 'Game can only start from Waiting status.', 409);
    }

    const seated = [1, 2, 3, 4].map((s) => room.players[s]).filter(Boolean);
    if (seated.length !== 4) {
      throw new BackendRoomError('NOT_ENOUGH_PLAYERS', 'Exactly 4 players are required to start Malaysian Big Two.', 409);
    }

    const allConnected = seated.every((p) => p.connectionStatus === 'online');
    if (!allConnected) {
      throw new BackendRoomError('PLAYERS_DISCONNECTED', 'All 4 players must be connected to start.', 409);
    }

    const allReady = seated.every((p) => p.ready === true);
    if (!allReady) {
      throw new BackendRoomError('PLAYERS_NOT_READY', 'All 4 players must be Ready before starting.', 409);
    }

    // Transition Waiting -> Starting -> In Game and initialize authoritative Phase 5/6 engine
    const now = this._now();
    room.status = ROOM_STATUS.STARTING;
    room.updatedAt = now;
    this._emitRoomUpdate(room, LOBBY_EVENTS.GAME_STARTING, 'All 4 players ready! Starting Malaysian Big Two...');

    const secrets = this._store.getSecrets(roomId);
    let createdGame = null;
    if (this._gameService) {
      createdGame = this._gameService.createGame({
        players: seated,
        roomId: room.roomId,
        roomCode: room.roomCode,
        existingTokenHashes: secrets?.tokenHashesBySession || null,
        thinkDelayMs: this._aiThinkDelayMs,
        autoScheduleAI: this._autoScheduleAI,
      });
    }

    room.status = ROOM_STATUS.IN_GAME;
    room.updatedAt = now;
    room.gameState = {
      status: 'in_game',
      startedAt: now,
      gameMode: room.gameMode,
      gameId: createdGame?.gameId || null,
      engineReady: Boolean(createdGame),
      openerSeat: createdGame?.publicState?.currentTurnSeat || null,
      note: createdGame
        ? 'Authoritative Malaysian Big Two match active.'
        : 'Authoritative game service not attached to this room backend.',
    };
    this._store.saveRoom(room);

    this._chatService?.addSystemMessage?.(roomId, 'Game started! Good luck to all players.', {
      event: LOBBY_EVENTS.GAME_STARTING,
      gameId: room.gameState.gameId,
    });
    this._emitRoomUpdate(room, LOBBY_EVENTS.GAME_STARTING, 'Match transitioned to In Game.', {
      startedAt: now,
      gameId: room.gameState.gameId,
    });

    return {
      room: this._toPublicRoom(room),
      gameId: room.gameState.gameId,
    };
  }

  /**
   * 9B. RETURN TO LOBBY AFTER COMPLETED MATCH (Phase 7 Section 2)
   * Preserves valid human and AI seats, clears previous game state safely, resets human readiness.
   */
  returnToLobby({ roomId, sessionId, sessionToken } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    if (room.status === ROOM_STATUS.WAITING) {
      return { room: this._toPublicRoom(room) };
    }
    if (room.status !== ROOM_STATUS.IN_GAME) {
      throw new BackendRoomError('INVALID_ROOM_STATE', 'Cannot return to lobby from this room state.', 409);
    }

    // Verify existing match has finished (or cancelled) before resetting room to lobby
    const activeGameId = room.gameState?.gameId;
    if (activeGameId && this._gameService) {
      const pub = this._gameService.getPublicGameState(activeGameId);
      if (pub.status !== 'FINISHED' && pub.status !== 'CANCELLED') {
        throw new BackendRoomError('GAME_STILL_ACTIVE', 'Wait until the current match finishes before returning to lobby.', 409);
      }
    }

    const now = this._now();
    room.status = ROOM_STATUS.WAITING;
    room.updatedAt = now;
    room.gameState = {
      status: 'waiting',
      startedAt: null,
      gameMode: room.gameMode,
      gameId: null,
      engineReady: false,
    };

    for (const seat of [1, 2, 3, 4]) {
      const p = room.players[seat];
      if (p) {
        p.ready = Boolean(p.isAI);
      }
    }

    this._store.saveRoom(room);
    this._chatService?.addSystemMessage?.(roomId, 'Returned to the room lobby.', {
      event: LOBBY_EVENTS.RETURNED_TO_LOBBY,
    });
    this._emitRoomUpdate(room, LOBBY_EVENTS.RETURNED_TO_LOBBY, 'Room returned to lobby. Ready up for the next match!');

    return { room: this._toPublicRoom(room) };
  }

  /**
   * 9C. PLAY AGAIN / REMATCH (Phase 7 Section 2)
   * Safely resets completed match state, preserves valid human & AI seats, and starts a brand-new authoritative game.
   */
  rematch({ roomId, sessionId, sessionToken } = {}) {
    this.processExpiredGracePeriods();
    const { room, secrets } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);

    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can start a rematch.', 403);
    }

    if (room.status === ROOM_STATUS.IN_GAME && room.gameState?.gameId && this._gameService) {
      const prevPub = this._gameService.getPublicGameState(room.gameState.gameId);
      if (prevPub.status !== 'FINISHED' && prevPub.status !== 'CANCELLED') {
        throw new BackendRoomError('GAME_STILL_ACTIVE', 'Cannot start a rematch while a match is still in progress.', 409);
      }
    } else if (room.status !== ROOM_STATUS.WAITING) {
      throw new BackendRoomError('INVALID_ROOM_STATE', 'Room cannot start a rematch from its current state.', 409);
    }

    const seated = [1, 2, 3, 4].map((s) => room.players[s]).filter(Boolean);
    if (seated.length !== 4) {
      throw new BackendRoomError('NOT_ENOUGH_PLAYERS', 'All 4 seats must be occupied for a rematch.', 409);
    }
    if (!seated.every((p) => p.isAI || p.connectionStatus === 'online')) {
      throw new BackendRoomError('PLAYERS_DISCONNECTED', 'All 4 players must be online for a rematch.', 409);
    }

    const now = this._now();
    for (const p of seated) {
      p.ready = true;
    }

    let createdGame = null;
    if (this._gameService) {
      createdGame = this._gameService.createGame({
        players: seated,
        roomId: room.roomId,
        roomCode: room.roomCode,
        existingTokenHashes: secrets?.tokenHashesBySession || null,
        thinkDelayMs: this._aiThinkDelayMs,
        autoScheduleAI: this._autoScheduleAI,
      });
    }

    room.status = ROOM_STATUS.IN_GAME;
    room.updatedAt = now;
    room.gameState = {
      status: 'in_game',
      startedAt: now,
      gameMode: room.gameMode,
      gameId: createdGame?.gameId || null,
      engineReady: Boolean(createdGame),
      openerSeat: createdGame?.publicState?.currentTurnSeat || null,
      rematch: true,
    };
    this._store.saveRoom(room);

    this._chatService?.addSystemMessage?.(roomId, 'New rematch started! Cards dealt fresh.', {
      event: LOBBY_EVENTS.REMATCH_STARTED,
      gameId: room.gameState.gameId,
    });
    this._emitRoomUpdate(room, LOBBY_EVENTS.REMATCH_STARTED, 'New rematch started!', {
      startedAt: now,
      gameId: room.gameState.gameId,
    });

    return {
      room: this._toPublicRoom(room),
      gameId: room.gameState.gameId,
    };
  }

  /**
   * 10. ADD / REMOVE AI PLAYER SEATS (Phase 5 Section 7: Up to 3 AI seats, host-only)
   */
  addAIPlayer({ roomId, sessionId, sessionToken, difficulty = 'NORMAL', personality = null } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can add AI players.', 403);
    }

    if (room.status !== ROOM_STATUS.WAITING) {
      throw new BackendRoomError('INVALID_ROOM_STATE', 'AI players can only be added while waiting.', 409);
    }

    const currentAIs = [1, 2, 3, 4].map((s) => room.players[s]).filter((p) => p?.isAI);
    if (currentAIs.length >= 3) {
      throw new BackendRoomError('MAX_AI_REACHED', 'At most 3 AI players can occupy a 4-seat room.', 409);
    }

    const emptySeat = this._findFirstEmptySeat(room);
    if (emptySeat === null) {
      throw new BackendRoomError('ROOM_FULL', 'Room is already full (4/4 players).', 409);
    }

    const usedPersonalities = currentAIs.map((p) => p.aiPersonality).filter(Boolean);
    const chosenPersona = personality
      ? aiPersonalityMgr.getPersonality(personality).name
      : aiPersonalityMgr.pickDistinct(1, usedPersonalities)[0]?.name || 'Shadow';

    const ai = new AIPlayer({ seatNumber: emptySeat, difficulty, personality: chosenPersona });
    const now = this._now();

    room.players[emptySeat] = {
      sessionId: ai.sessionId,
      playerName: ai.playerName,
      seatNumber: emptySeat,
      ready: true,
      connectionStatus: 'online',
      joinedAt: now,
      disconnectedAt: null,
      isAI: true,
      aiDifficulty: ai.aiDifficulty,
      aiPersonality: ai.aiPersonality,
    };

    this._recomputePlayerCount(room);
    this._store.saveRoom(room);
    this._emitRoomUpdate(
      room,
      LOBBY_EVENTS.PLAYER_JOINED,
      `${ai.playerName} [${ai.aiDifficulty}] took Seat ${emptySeat}.`,
      { seatNumber: emptySeat, isAI: true }
    );

    return { room: this._toPublicRoom(room), seatNumber: emptySeat };
  }

  removeAIPlayer({ roomId, sessionId, sessionToken, seatNumber } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    try {
      assertRoomHost(room, sessionId);
    } catch {
      throw new BackendRoomError('UNAUTHORIZED_HOST', 'Only the room host can remove AI players.', 403);
    }

    const seat = Number(seatNumber);
    const target = room.players[seat];
    if (!target || !target.isAI) {
      throw new BackendRoomError('NOT_AI_SEAT', 'Selected seat does not contain an AI player.', 400);
    }

    room.players[seat] = null;
    this._recomputePlayerCount(room);
    this._store.saveRoom(room);
    this._emitRoomUpdate(room, LOBBY_EVENTS.PLAYER_LEFT, `${target.playerName} was removed from Seat ${seat}.`, {
      seatNumber: seat,
      isAI: true,
    });

    return { room: this._toPublicRoom(room) };
  }

  getPublicRoomAuthorized({ roomId, sessionId, sessionToken } = {}) {
    const { room } = this._requireValidRoomAndToken(roomId, sessionId, sessionToken);
    return this._toPublicRoom(room);
  }

  /**
   * 11. CONFIGURABLE ABANDONED ROOM & EXPIRED SESSION CLEANUP (Phase 8 Section 5)
   * Safely cleans up abandoned waiting rooms, stale closed rooms, and expired temporary sessions
   * without arbitrarily deleting active human matches.
   */
  cleanupAbandonedRooms({
    waitingTtlMs = 30 * 60 * 1000,      // 30 min idle waiting room
    idleInGameTtlMs = 60 * 60 * 1000,   // 60 min all-human-offline game
    closedRetentionMs = 5 * 60 * 1000,  // 5 min retention after room close
    sessionTtlMs = 12 * 60 * 60 * 1000, // 12 hr expired guest session record
  } = {}) {
    const now = this._now();
    const summary = { closedWaiting: 0, cancelledIdleGames: 0, purgedClosed: 0, prunedSessions: 0 };

    for (const roomId of this._store.listActiveRoomIds()) {
      const room = this._store.getRoom(roomId);
      if (!room) continue;
      const idleFor = now - (room.updatedAt || room.createdAt || now);

      if (room.status === ROOM_STATUS.CLOSED) {
        if (idleFor >= closedRetentionMs) {
          this._chatService?.clearRoom?.(roomId);
          this._store.deleteRoom(roomId);
          this._subscribers.delete(roomId);
          summary.purgedClosed += 1;
        }
        continue;
      }

      if (room.status === ROOM_STATUS.WAITING && idleFor >= waitingTtlMs) {
        room.status = ROOM_STATUS.CLOSED;
        room.updatedAt = now;
        this._store.releaseRoomCode(room.roomCode);
        this._store.getSecrets(roomId)?.tokenHashesBySession?.clear();
        this._store.saveRoom(room);
        this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CLOSED, 'Room expired due to inactivity.');
        summary.closedWaiting += 1;
        continue;
      }

      if (room.status === ROOM_STATUS.IN_GAME && idleFor >= idleInGameTtlMs) {
        const humans = [1, 2, 3, 4].map((s) => room.players[s]).filter((p) => p && !p.isAI);
        const allHumansOffline = humans.length === 0 || humans.every((p) => p.connectionStatus !== 'online');
        if (allHumansOffline) {
          if (room.gameState?.gameId) {
            this._gameService?.cancelGame?.(room.gameState.gameId, 'abandoned_timeout');
          }
          room.status = ROOM_STATUS.CLOSED;
          room.updatedAt = now;
          this._store.releaseRoomCode(room.roomCode);
          this._store.getSecrets(roomId)?.tokenHashesBySession?.clear();
          this._store.saveRoom(room);
          this._emitRoomUpdate(room, LOBBY_EVENTS.ROOM_CLOSED, 'Abandoned match closed due to inactivity.');
          summary.cancelledIdleGames += 1;
        }
      }
    }

    summary.prunedSessions = this._store.pruneExpiredSessions(sessionTtlMs, now);
    return summary;
  }
}
