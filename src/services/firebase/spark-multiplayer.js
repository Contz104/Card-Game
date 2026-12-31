/**
 * BIG TWO CLUB — Firebase Spark Free-Tier 4-Player Multiplayer Engine (spark-multiplayer.js)
 *
 * 100% Zero-Cost GitHub Pages + Firebase Spark Realtime Database Architecture:
 * - No Node.js server required on GitHub Pages!
 * - Rooms (`rooms/{roomCode}`): Create, Join (atomic transaction), Ready, Add/Remove 1–3 AI,
 *   Host Transfer, Leave, Close, Return to Lobby, Rematch, onDisconnect presence.
 * - Matches (`matches/{matchId}` + isolated `privateHands/{matchId}/{uid}`):
 *   Host runs the exact Phase 5 `BigTwoEngine` + `AITurnController` to deal cards, validate
 *   immutable `turnActions/a{seq}` submissions, execute AI turns, update `publicState`,
 *   and build authoritative `matchResult`.
 * - Room Chat (`roomMessages/{roomCode}`): Text, Quick Chat, Pixel Emotes, and Host System Messages.
 */

import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from 'firebase/database';
import { DB_PATHS } from '../../config/firebase-config.js';
import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';
import { generateId } from '../../utils/id-generator.js';
import { validatePlayerName, validateRoomCode } from '../../utils/validators.js';
import { BigTwoEngine, GAME_EVENTS } from '../../game-modes/big-two/engine/big-two-engine.js';
import { AITurnController } from '../../game-modes/big-two/ai/ai-turn-controller.js';
import { GAME_STATES } from '../../game-modes/big-two/engine/game-state-manager.js';
import { AIPlayer } from '../../game-modes/big-two/ai/ai-player.js';
import { AIPersonalityManager } from '../../game-modes/big-two/ai/ai-personality-manager.js';
import { PIXEL_EMOTE_PRESETS, QUICK_CHAT_PRESETS } from '../communication/chat-service.js';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 3 * 60 * 60 * 1000;
const aiPersonalityMgr = new AIPersonalityManager();

function randomIntBrowser(max) {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

function generateSparkRoomCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[randomIntBrowser(CODE_ALPHABET.length)];
  }
  return code;
}

function normalizePlayersMap(rawPlayers = {}) {
  const out = { 1: null, 2: null, 3: null, 4: null };
  for (const seat of [1, 2, 3, 4]) {
    const p = rawPlayers?.[seat] || rawPlayers?.[String(seat)] || null;
    if (p && p.playerName) {
      out[seat] = {
        sessionId: p.uid || p.sessionId,
        uid: p.uid || p.sessionId,
        playerName: p.playerName,
        seatNumber: seat,
        ready: Boolean(p.ready),
        connectionStatus: p.isAI ? 'online' : (p.connectionStatus || 'online'),
        joinedAt: p.joinedAt || Date.now(),
        disconnectedAt: p.disconnectedAt ?? null,
        isAI: Boolean(p.isAI),
        aiDifficulty: p.aiDifficulty || null,
        aiPersonality: p.aiPersonality || null,
      };
    }
  }
  return out;
}

function normalizeRoomSnapshot(raw) {
  if (!raw) return null;
  const players = normalizePlayersMap(raw.players);
  const playerCount = [1, 2, 3, 4].filter((s) => Boolean(players[s])).length;
  const eventsRaw = raw.events ? (Array.isArray(raw.events) ? raw.events : Object.values(raw.events)) : [];

  return {
    roomId: raw.roomCode || raw.roomId,
    roomCode: raw.roomCode || raw.roomId,
    gameMode: raw.gameMode || 'big-two',
    visibility: raw.visibility || 'private',
    hasPasscode: false,
    status: raw.status || 'waiting',
    hostSessionId: raw.hostUid || raw.hostSessionId,
    hostUid: raw.hostUid || raw.hostSessionId,
    createdAt: raw.createdAt || Date.now(),
    updatedAt: raw.updatedAt || Date.now(),
    expiresAt: raw.expiresAt || (Date.now() + ROOM_TTL_MS),
    playerCount,
    maxPlayers: 4,
    minPlayers: 4,
    players,
    gameState: raw.gameState ? { ...raw.gameState } : { status: 'waiting', startedAt: null, gameId: null },
    events: eventsRaw.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0)).slice(-15),
  };
}

function stripUndefinedDeep(value) {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripUndefinedDeep(item));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) {
      out[k] = stripUndefinedDeep(v);
    }
  }
  return out;
}

function mapFirebaseError(err, fallbackMsg) {
  const code = String(err?.code || err?.message || '').toLowerCase();
  if (code.includes('auth/operation-not-allowed') || code.includes('auth/admin-restricted-operation')) {
    return new AppError('Firebase Anonymous Auth is not enabled yet.', {
      category: ERROR_CATEGORIES.FIREBASE,
      code: 'ANON_AUTH_DISABLED',
      userMessage: 'Please enable Anonymous Sign-In in Firebase Console → Authentication → Sign-in method.',
      cause: err,
    });
  }
  if (code.includes('permission_denied') || code.includes('permission denied')) {
    return new AppError('Firebase Realtime Database permission denied.', {
      category: ERROR_CATEGORIES.FIREBASE,
      code: 'PERMISSION_DENIED',
      userMessage: 'Database permission denied. Make sure the latest database.rules.json is published in Firebase Console.',
      cause: err,
    });
  }
  return new AppError(err?.message || fallbackMsg, {
    category: ERROR_CATEGORIES.FIREBASE,
    code: 'SPARK_ERROR',
    userMessage: err?.userMessage || fallbackMsg,
    cause: err,
  });
}

export class SparkMultiplayerAdapter {
  constructor({ sparkConnection, logger = null } = {}) {
    this._spark = sparkConnection;
    this._logger = logger;

    // Host-side active Big Two engine state (runs ONLY on the Room Host's browser tab)
    this._hostEngine = null;
    this._hostAiController = null;
    this._hostGameId = null;
    this._hostRoomCode = null;
    this._hostSeatUids = null;
    this._hostActionSeq = 0;
    this._hostLastActionBySeat = {};
    this._hostAiThinkingSeat = null;
    this._hostMatchResult = null;
    this._hostRecentEvents = [];
    this._hostUnsubActions = null;
    this._hostAiTimer = null;
    this._hostProcessingSeq = -1;
    this._chatRateTimestamps = [];
  }

  isAvailable() {
    return Boolean(this._spark?.isAvailable?.());
  }

  getUid() {
    return this._spark?.getUid?.() || null;
  }

  async ensureUid() {
    try {
      return await this._spark.ensureAnonymousAuth();
    } catch (err) {
      throw mapFirebaseError(err, 'Unable to initialize anonymous guest connection.');
    }
  }

  _db() {
    const db = this._spark.getDatabase();
    if (!db) {
      throw new AppError('Firebase Realtime Database unavailable.', {
        category: ERROR_CATEGORIES.FIREBASE,
        code: 'NO_DB',
        userMessage: 'Firebase Realtime Database is not connected.',
      });
    }
    return db;
  }

  async _appendRoomEvent(roomCode, type, message) {
    const db = this._db();
    const id = generateId('evt');
    await set(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/events/${id}`), {
      id,
      type,
      message,
      timestamp: this._spark.getServerNow(),
    });
  }

  async _appendSystemChat(roomCode, content) {
    const db = this._db();
    const uid = await this.ensureUid();
    const messageId = generateId('msg');
    try {
      await set(ref(db, `${DB_PATHS.ROOM_MESSAGES}/${roomCode}/${messageId}`), {
        messageId,
        roomId: roomCode,
        senderUid: uid,
        senderSessionId: 'system',
        senderSeat: null,
        senderName: 'SYSTEM',
        senderType: 'system',
        messageType: 'system',
        messageContent: String(content).slice(0, 160),
        emoteId: null,
        quickChatId: null,
        timestamp: this._spark.getServerNow(),
      });
    } catch {
      // Non-critical if system chat write fails
    }
  }

  _attachSeatDisconnect(roomCode, seatNumber) {
    const db = this._db();
    const connRef = ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seatNumber}/connectionStatus`);
    try {
      onDisconnect(connRef).set('disconnected');
    } catch {
      // Ignore if offline
    }
  }

  // ===========================================================================
  // 1. ROOM OPERATIONS (rooms/{roomCode})
  // ===========================================================================

  async createRoom({ playerName, gameMode = 'big-two', visibility = 'private' } = {}) {
    const uid = await this.ensureUid();
    const nameCheck = validatePlayerName(playerName);
    if (!nameCheck.valid) {
      throw new AppError(nameCheck.error, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'INVALID_PLAYER_NAME',
        userMessage: nameCheck.error,
      });
    }

    const db = this._db();
    let roomCode = null;
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const candidate = generateSparkRoomCode(6);
      const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${candidate}`));
      if (!snap.exists()) {
        roomCode = candidate;
        break;
      }
    }
    if (!roomCode) {
      throw new AppError('Unable to allocate unique room code.', {
        category: ERROR_CATEGORIES.NETWORK,
        code: 'CODE_ALLOCATION_FAILED',
        userMessage: 'Could not generate a unique room code. Please try again.',
      });
    }

    const now = this._spark.getServerNow();
    const roomRecord = {
      roomId: roomCode,
      roomCode,
      gameMode,
      visibility: visibility === 'public' ? 'public' : 'private',
      hasPasscode: false,
      status: 'waiting',
      hostUid: uid,
      hostSessionId: uid,
      createdAt: now,
      updatedAt: now,
      expiresAt: now + ROOM_TTL_MS,
      maxPlayers: 4,
      minPlayers: 4,
      players: {
        1: {
          uid,
          sessionId: uid,
          playerName: nameCheck.normalized,
          seatNumber: 1,
          ready: false,
          connectionStatus: 'online',
          joinedAt: now,
          isAI: false,
        },
      },
      gameState: {
        status: 'waiting',
        startedAt: null,
        gameId: null,
        engineReady: false,
      },
    };

    try {
      await set(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), stripUndefinedDeep(roomRecord));
      this._attachSeatDisconnect(roomCode, 1);
      await this._appendRoomEvent(roomCode, 'ROOM_CREATED', `${nameCheck.normalized} created room ${roomCode}.`);
      await this._appendSystemChat(roomCode, `${nameCheck.normalized} created room ${roomCode}.`);
    } catch (err) {
      throw mapFirebaseError(err, 'Failed to create multiplayer room.');
    }

    return {
      room: normalizeRoomSnapshot(roomRecord),
      seatNumber: 1,
      sessionToken: uid,
    };
  }

  async joinRoom({ playerName, roomCode } = {}) {
    const uid = await this.ensureUid();
    const nameCheck = validatePlayerName(playerName);
    if (!nameCheck.valid) {
      throw new AppError(nameCheck.error, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'INVALID_PLAYER_NAME',
        userMessage: nameCheck.error,
      });
    }

    const codeCheck = validateRoomCode(roomCode);
    if (!codeCheck.valid) {
      throw new AppError(codeCheck.error, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'INVALID_ROOM_CODE',
        userMessage: codeCheck.error,
      });
    }

    const code = codeCheck.normalized;
    const db = this._db();
    let snap;
    try {
      snap = await get(ref(db, `${DB_PATHS.ROOMS}/${code}`));
    } catch (err) {
      throw mapFirebaseError(err, 'Unable to look up room.');
    }

    if (!snap.exists()) {
      throw new AppError('Room not found.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'ROOM_NOT_FOUND',
        userMessage: `Room "${code}" was not found. Double-check the 6-character code.`,
      });
    }

    const room = normalizeRoomSnapshot(snap.val());
    if (room.status === 'closed') {
      throw new AppError('Room closed.', { category: ERROR_CATEGORIES.VALIDATION, code: 'ROOM_CLOSED', userMessage: 'This room has been closed.' });
    }
    if (room.status !== 'waiting') {
      // Allow re-entering if this UID is already seated in the active match!
      const ownSeat = [1, 2, 3, 4].find((s) => room.players[s]?.uid === uid);
      if (ownSeat) {
        await set(ref(db, `${DB_PATHS.ROOMS}/${code}/players/${ownSeat}/connectionStatus`), 'online');
        this._attachSeatDisconnect(code, ownSeat);
        return { room, seatNumber: ownSeat, sessionToken: uid };
      }
      throw new AppError('Match already started.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'ROOM_ALREADY_STARTED',
        userMessage: 'This match has already started.',
      });
    }

    const alreadySeated = [1, 2, 3, 4].find((s) => room.players[s]?.uid === uid);
    if (alreadySeated) {
      await set(ref(db, `${DB_PATHS.ROOMS}/${code}/players/${alreadySeated}/connectionStatus`), 'online');
      this._attachSeatDisconnect(code, alreadySeated);
      return { room, seatNumber: alreadySeated, sessionToken: uid };
    }

    const now = this._spark.getServerNow();
    let claimedSeat = null;

    for (const seat of [2, 3, 4]) {
      if (room.players[seat]) continue;
      const seatRef = ref(db, `${DB_PATHS.ROOMS}/${code}/players/${seat}`);
      try {
        const tx = await runTransaction(seatRef, (current) => {
          if (current !== null) return undefined; // Abort: seat taken concurrently!
          return {
            uid,
            sessionId: uid,
            playerName: nameCheck.normalized,
            seatNumber: seat,
            ready: false,
            connectionStatus: 'online',
            joinedAt: now,
            isAI: false,
          };
        });
        if (tx.committed) {
          claimedSeat = seat;
          break;
        }
      } catch (err) {
        const errCode = String(err?.code || err?.message || '');
        if (errCode.includes('PERMISSION_DENIED')) {
          continue; // Try next open seat or map to ROOM_FULL
        }
        throw mapFirebaseError(err, 'Failed joining room.');
      }
    }

    if (!claimedSeat) {
      throw new AppError('Room is full.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'ROOM_FULL',
        userMessage: 'This room is already full (4/4 players).',
      });
    }

    this._attachSeatDisconnect(code, claimedSeat);
    await this._appendRoomEvent(code, 'PLAYER_JOINED', `${nameCheck.normalized} joined Seat ${claimedSeat}.`);
    await this._appendSystemChat(code, `${nameCheck.normalized} joined the room (Seat ${claimedSeat}).`);

    const freshSnap = await get(ref(db, `${DB_PATHS.ROOMS}/${code}`));
    return {
      room: normalizeRoomSnapshot(freshSnap.val()),
      seatNumber: claimedSeat,
      sessionToken: uid,
    };
  }

  subscribeRoom(roomCode, onRoomUpdate) {
    const db = this._db();
    return onValue(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), (snap) => {
      if (!snap.exists()) {
        onRoomUpdate({ roomId: roomCode, roomCode, status: 'closed', players: {} });
        return;
      }
      onRoomUpdate(normalizeRoomSnapshot(snap.val()));
    });
  }

  async setReady(roomCode, seatNumber, ready) {
    await this.ensureUid();
    const db = this._db();
    await set(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seatNumber}/ready`), Boolean(ready));
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return normalizeRoomSnapshot(snap.val());
  }

  async addAIPlayer(roomCode, { difficulty = 'NORMAL', personality = null } = {}) {
    const uid = await this.ensureUid();
    const db = this._db();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room || room.hostUid !== uid) {
      throw new AppError('Only the room host can add AI players.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'UNAUTHORIZED_HOST',
        userMessage: 'Only the room host can add AI players.',
      });
    }

    const currentAIs = [1, 2, 3, 4].map((s) => room.players[s]).filter((p) => p?.isAI);
    if (currentAIs.length >= 3) {
      throw new AppError('Maximum 3 AI opponents.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'MAX_AI_REACHED',
        userMessage: 'At most 3 AI opponents can occupy a 4-seat room.',
      });
    }

    const emptySeat = [1, 2, 3, 4].find((s) => !room.players[s]);
    if (!emptySeat) {
      throw new AppError('Room is full.', { category: ERROR_CATEGORIES.VALIDATION, code: 'ROOM_FULL', userMessage: 'Room is already full (4/4).' });
    }

    const usedPersonas = currentAIs.map((p) => p.aiPersonality).filter(Boolean);
    const chosenPersona = personality
      ? aiPersonalityMgr.getPersonality(personality).name
      : aiPersonalityMgr.pickDistinct(1, usedPersonas)[0]?.name || 'Shadow';
    const ai = new AIPlayer({ seatNumber: emptySeat, difficulty, personality: chosenPersona });

    await set(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${emptySeat}`), {
      uid: ai.sessionId,
      sessionId: ai.sessionId,
      playerName: ai.playerName,
      seatNumber: emptySeat,
      ready: true,
      connectionStatus: 'online',
      joinedAt: this._spark.getServerNow(),
      isAI: true,
      aiDifficulty: ai.aiDifficulty,
      aiPersonality: ai.aiPersonality,
    });

    await this._appendRoomEvent(roomCode, 'PLAYER_JOINED', `${ai.playerName} [${ai.aiDifficulty}] took Seat ${emptySeat}.`);
    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return { room: normalizeRoomSnapshot(fresh.val()), seatNumber: emptySeat };
  }

  async removeAIPlayer(roomCode, seatNumber) {
    const uid = await this.ensureUid();
    const db = this._db();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room || room.hostUid !== uid) {
      throw new AppError('Only host can remove AI.', { category: ERROR_CATEGORIES.VALIDATION, code: 'UNAUTHORIZED_HOST', userMessage: 'Only the host can remove AI players.' });
    }
    const target = room.players[seatNumber];
    if (!target?.isAI) {
      throw new AppError('Not an AI seat.', { category: ERROR_CATEGORIES.VALIDATION, code: 'NOT_AI_SEAT', userMessage: 'Selected seat is not an AI player.' });
    }
    await remove(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seatNumber}`));
    await this._appendRoomEvent(roomCode, 'PLAYER_LEFT', `${target.playerName} removed from Seat ${seatNumber}.`);
    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return normalizeRoomSnapshot(fresh.val());
  }

  async transferHost(roomCode, targetSeatNumber) {
    const uid = await this.ensureUid();
    const db = this._db();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room || room.hostUid !== uid) {
      throw new AppError('Only host can transfer host.', { category: ERROR_CATEGORIES.VALIDATION, code: 'UNAUTHORIZED_HOST', userMessage: 'Only the host can transfer ownership.' });
    }
    const target = room.players[targetSeatNumber];
    if (!target || target.isAI || target.connectionStatus !== 'online') {
      throw new AppError('Invalid host target.', { category: ERROR_CATEGORIES.VALIDATION, code: 'INVALID_HOST_TARGET', userMessage: 'Target must be an online human player.' });
    }
    await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), {
      hostUid: target.uid,
      hostSessionId: target.uid,
      updatedAt: this._spark.getServerNow(),
    });
    await this._appendRoomEvent(roomCode, 'HOST_CHANGED', `${target.playerName} is now the room host.`);
    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return normalizeRoomSnapshot(fresh.val());
  }

  async leaveRoom(roomCode, seatNumber) {
    const uid = await this.ensureUid();
    const db = this._db();
    this.stopHostEngine();

    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    if (!snap.exists()) return;
    const room = normalizeRoomSnapshot(snap.val());
    const leavingName = room.players[seatNumber]?.playerName || 'Player';

    if (room.hostUid === uid) {
      // Find next online human to transfer host, or close room if none remain
      const nextHuman = [1, 2, 3, 4]
        .map((s) => room.players[s])
        .filter((p) => p && !p.isAI && p.uid !== uid && p.connectionStatus === 'online')
        .sort((a, b) => a.joinedAt - b.joinedAt)[0];

      await remove(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seatNumber}`));
      if (nextHuman) {
        await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), {
          hostUid: nextHuman.uid,
          hostSessionId: nextHuman.uid,
          updatedAt: this._spark.getServerNow(),
        });
        await this._appendSystemChat(roomCode, `${leavingName} left. ${nextHuman.playerName} is now Host.`);
      } else {
        await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), {
          status: 'closed',
          updatedAt: this._spark.getServerNow(),
        });
      }
    } else {
      await remove(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seatNumber}`));
      await this._appendSystemChat(roomCode, `${leavingName} left the room.`);
    }
  }

  async closeRoom(roomCode) {
    const uid = await this.ensureUid();
    const db = this._db();
    this.stopHostEngine();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room || room.hostUid !== uid) {
      throw new AppError('Only host can close room.', { category: ERROR_CATEGORIES.VALIDATION, code: 'UNAUTHORIZED_HOST', userMessage: 'Only the host can close the room.' });
    }
    await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), {
      status: 'closed',
      updatedAt: this._spark.getServerNow(),
    });
    return { ...room, status: 'closed' };
  }

  async reconnectRoom(roomCode) {
    const uid = await this.ensureUid();
    const db = this._db();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    if (!snap.exists()) return { reconnected: false, room: null };
    const room = normalizeRoomSnapshot(snap.val());
    if (room.status === 'closed') return { reconnected: false, room: null };
    const seat = [1, 2, 3, 4].find((s) => room.players[s]?.uid === uid);
    if (!seat) return { reconnected: false, room: null };

    await set(ref(db, `${DB_PATHS.ROOMS}/${roomCode}/players/${seat}/connectionStatus`), 'online');
    this._attachSeatDisconnect(roomCode, seat);
    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return { reconnected: true, room: normalizeRoomSnapshot(fresh.val()), seatNumber: seat };
  }

  async returnToLobby(roomCode) {
    await this.ensureUid();
    const db = this._db();
    this.stopHostEngine();

    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room) throw new AppError('Room not found.', { category: ERROR_CATEGORIES.VALIDATION, code: 'ROOM_NOT_FOUND', userMessage: 'Room not found.' });

    const updates = {
      status: 'waiting',
      updatedAt: this._spark.getServerNow(),
      gameState: { status: 'waiting', startedAt: null, gameId: null, engineReady: false },
    };
    for (const s of [1, 2, 3, 4]) {
      if (room.players[s]) {
        updates[`players/${s}/ready`] = Boolean(room.players[s].isAI);
      }
    }
    await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), updates);
    await this._appendRoomEvent(roomCode, 'RETURNED_TO_LOBBY', 'Returned to the room lobby.');
    await this._appendSystemChat(roomCode, 'Returned to the room lobby.');
    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return normalizeRoomSnapshot(fresh.val());
  }

  // ===========================================================================
  // 2. HOST-AUTHORITATIVE BIG TWO ENGINE OVER SPARK RTDB (matches/{matchId})
  // ===========================================================================

  async startGame(roomCode, { isRematch = false } = {}) {
    const uid = await this.ensureUid();
    const db = this._db();
    const snap = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    const room = normalizeRoomSnapshot(snap.val());
    if (!room || room.hostUid !== uid) {
      throw new AppError('Only the room host can start the game.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'UNAUTHORIZED_HOST',
        userMessage: 'Only the room host can start the game.',
      });
    }

    const seated = [1, 2, 3, 4].map((s) => room.players[s]).filter(Boolean);
    if (seated.length !== 4) {
      throw new AppError('Need 4 players.', { category: ERROR_CATEGORIES.VALIDATION, code: 'NOT_ENOUGH_PLAYERS', userMessage: 'Exactly 4 players are required to start Malaysian Big Two.' });
    }
    if (!isRematch && !seated.every((p) => p.ready)) {
      throw new AppError('Not all ready.', { category: ERROR_CATEGORIES.VALIDATION, code: 'PLAYERS_NOT_READY', userMessage: 'All 4 players must be Ready before starting.' });
    }
    if (!seated.every((p) => p.isAI || p.connectionStatus === 'online')) {
      throw new AppError('Player offline.', { category: ERROR_CATEGORIES.VALIDATION, code: 'PLAYERS_DISCONNECTED', userMessage: 'All 4 players must be online to start.' });
    }

    this.stopHostEngine();

    const engine = new BigTwoEngine({ randomInt: randomIntBrowser });
    const aiController = new AITurnController({ engine, thinkDelayMs: 550 });
    this._hostEngine = engine;
    this._hostAiController = aiController;
    this._hostRoomCode = roomCode;
    this._hostActionSeq = 0;
    this._hostProcessingSeq = -1;
    this._hostLastActionBySeat = { 1: null, 2: null, 3: null, 4: null };
    this._hostAiThinkingSeat = null;
    this._hostMatchResult = null;
    this._hostRecentEvents = [];

    const seatUids = {};
    for (const p of seated) {
      seatUids[p.seatNumber] = p.isAI ? `ai_seat_${p.seatNumber}` : p.uid;
    }
    this._hostSeatUids = seatUids;

    // Attach engine event listener for live UI notifications + match result builder
    engine.onEvent((envelope) => {
      if (envelope.event === GAME_EVENTS.PLAYER_PLAYED) {
        const p = envelope.payload;
        this._hostLastActionBySeat[p.seatNumber] = {
          type: 'play',
          combinationType: p.combinationType,
          cardCount: p.cardIds?.length || 0,
          timestamp: envelope.timestamp,
        };
      } else if (envelope.event === GAME_EVENTS.PLAYER_PASSED) {
        const p = envelope.payload;
        this._hostLastActionBySeat[p.seatNumber] = {
          type: 'pass',
          combinationType: null,
          cardCount: 0,
          timestamp: envelope.timestamp,
        };
      } else if (envelope.event === GAME_EVENTS.TRICK_COMPLETED) {
        for (const s of [1, 2, 3, 4]) {
          if (this._hostLastActionBySeat[s]?.type === 'pass') this._hostLastActionBySeat[s] = null;
        }
      } else if (envelope.event === GAME_EVENTS.AI_MOVE_STARTED) {
        this._hostAiThinkingSeat = envelope.payload.seatNumber;
      } else if (envelope.event === GAME_EVENTS.AI_MOVE_COMPLETED) {
        this._hostAiThinkingSeat = null;
      } else if (envelope.event === GAME_EVENTS.GAME_FINISHED) {
        this._hostAiThinkingSeat = null;
        this._hostMatchResult = this._buildHostMatchResult();
      }

      this._hostRecentEvents.push({
        id: generateId('gevt'),
        event: envelope.event,
        timestamp: envelope.timestamp,
        payload: envelope.payload,
      });
      if (this._hostRecentEvents.length > 20) this._hostRecentEvents.shift();
    });

    const initPub = engine.initializeGame(
      seated.map((p) => ({
        seatNumber: p.seatNumber,
        sessionId: p.uid,
        playerName: p.playerName,
        isAI: p.isAI,
        aiDifficulty: p.aiDifficulty,
        aiPersonality: p.aiPersonality,
      })),
      { autoDeal: true }
    );
    const matchId = initPub.gameId;
    this._hostGameId = matchId;

    const now = this._spark.getServerNow();
    const enrichedPub = this._buildHostPublicState();

    // 1. Write public match node
    await set(
      ref(db, `${DB_PATHS.MATCHES}/${matchId}`),
      stripUndefinedDeep({
        gameId: matchId,
        roomCode,
        hostUid: uid,
        status: enrichedPub.status,
        actionSeq: 0,
        seatUids,
        publicState: enrichedPub,
        updatedAt: now,
      })
    );

    // 2. Write each human seat's private hand ONLY to `privateHands/{matchId}/{seatUid}`
    for (const p of seated) {
      if (!p.isAI) {
        const hand = engine.getPlayerHand(p.seatNumber);
        await set(ref(db, `${DB_PATHS.PRIVATE_HANDS}/${matchId}/${p.uid}`), stripUndefinedDeep(hand));
      }
    }

    // 3. Transition room to `in_game` so all connected players enter `#game` immediately
    await update(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`), {
      status: 'in_game',
      updatedAt: now,
      gameState: {
        status: 'in_game',
        startedAt: now,
        gameMode: 'big-two',
        gameId: matchId,
        engineReady: true,
        openerSeat: enrichedPub.currentTurnSeat,
        rematch: Boolean(isRematch),
      },
    });

    await this._appendSystemChat(
      roomCode,
      isRematch ? 'New rematch started! Cards dealt fresh.' : 'Game started! Good luck to all players.'
    );

    // 4. Listen for incoming remote human turnActions & kick off AI if opener is AI
    this._subscribeHostTurnActions(matchId);
    this._scheduleHostAITurns();

    const fresh = await get(ref(db, `${DB_PATHS.ROOMS}/${roomCode}`));
    return { room: normalizeRoomSnapshot(fresh.val()), gameId: matchId };
  }

  _buildHostPublicState() {
    const base = this._hostEngine.getPublicGameState();
    return {
      ...base,
      roomId: this._hostRoomCode,
      roomCode: this._hostRoomCode,
      players: base.players.map((p) => ({
        ...p,
        connectionStatus: 'online',
        lastAction: this._hostLastActionBySeat[p.seatNumber] || null,
        isThinking: this._hostAiThinkingSeat === p.seatNumber,
      })),
      aiThinkingSeat: this._hostAiThinkingSeat,
      matchResult: this._hostMatchResult ? structuredClone(this._hostMatchResult) : null,
      recentEvents: this._hostRecentEvents.slice(-12),
    };
  }

  _buildHostMatchResult() {
    const base = this._hostEngine.getPublicGameState();
    const history = this._hostEngine.getPublicHistory();
    const totalCardsPlayed = history
      .filter((h) => h.action === 'play')
      .reduce((sum, h) => sum + (h.cardIds?.length || 0), 0);

    const startedAt = base.startedAt || Date.now();
    const completedAt = base.endedAt || Date.now();
    const rawStandings = base.standings || [];
    const standings = [];
    let currentPlacement = 1;
    for (let i = 0; i < rawStandings.length; i += 1) {
      const entry = rawStandings[i];
      if (i > 0 && entry.remainingCards > rawStandings[i - 1].remainingCards) {
        currentPlacement = i + 1;
      }
      const fullPlayer = base.players.find((p) => p.seatNumber === entry.seatNumber);
      const isWinner = entry.remainingCards === 0;
      standings.push({
        seatNumber: entry.seatNumber,
        playerName: entry.playerName,
        isAI: Boolean(entry.isAI),
        aiDifficulty: fullPlayer?.aiDifficulty || null,
        remainingCards: entry.remainingCards,
        placement: isWinner ? 1 : currentPlacement,
        isWinner,
        finalStatus: isWinner
          ? 'WINNER (0 cards left)'
          : `${entry.remainingCards} ${entry.remainingCards === 1 ? 'card' : 'cards'} remaining`,
      });
    }

    const winnerStanding = standings[0] || null;
    return {
      matchId: this._hostGameId,
      roomId: this._hostRoomCode,
      roomCode: this._hostRoomCode,
      gameMode: 'big-two',
      gameModeName: 'Malaysian Big Two (Dai Di)',
      resultStatus: 'COMPLETED',
      startedAt,
      completedAt,
      durationMs: Math.max(0, completedAt - startedAt),
      totalCardsPlayed,
      totalTurns: base.turnCount || 0,
      playerCount: base.players.length,
      humanCount: base.players.filter((p) => !p.isAI).length,
      aiCount: base.players.filter((p) => p.isAI).length,
      standingRuleNote: '1st place emptied all 13 cards; remaining seats ordered by fewest cards left (ties share rank).',
      winner: winnerStanding
        ? {
            seatNumber: winnerStanding.seatNumber,
            playerName: winnerStanding.playerName,
            isAI: winnerStanding.isAI,
            aiDifficulty: winnerStanding.aiDifficulty,
            winnerType: winnerStanding.isAI ? 'AI' : 'Human',
          }
        : null,
      standings,
      playerSummaries: standings,
    };
  }

  async _syncHostStateToDb({ updatedSeat = null } = {}) {
    if (!this._hostEngine || !this._hostGameId) return;
    const db = this._db();
    const pub = this._buildHostPublicState();
    const matchId = this._hostGameId;

    if (updatedSeat !== null) {
      const seatUid = this._hostSeatUids?.[updatedSeat];
      if (seatUid && !seatUid.startsWith('ai_seat_')) {
        const hand = this._hostEngine.getPlayerHand(updatedSeat);
        await set(ref(db, `${DB_PATHS.PRIVATE_HANDS}/${matchId}/${seatUid}`), stripUndefinedDeep(hand));
      }
    }

    await update(
      ref(db, `${DB_PATHS.MATCHES}/${matchId}`),
      stripUndefinedDeep({
        status: pub.status,
        actionSeq: this._hostActionSeq,
        publicState: pub,
        updatedAt: this._spark.getServerNow(),
      })
    );

    if (pub.status === GAME_STATES.FINISHED && this._hostMatchResult?.winner) {
      await this._appendSystemChat(
        this._hostRoomCode,
        `Game finished! ${this._hostMatchResult.winner.playerName} (${this._hostMatchResult.winner.winnerType}) won the match!`
      );
    }
  }

  _subscribeHostTurnActions(matchId) {
    this._hostUnsubActions?.();
    const db = this._db();
    this._hostUnsubActions = onValue(ref(db, `${DB_PATHS.MATCHES}/${matchId}/turnActions`), async (snap) => {
      if (!this._hostEngine || this._hostGameId !== matchId) return;
      const actions = snap.val();
      if (!actions) return;

      const seqKey = `a${this._hostActionSeq}`;
      const action = actions[seqKey];
      if (!action || this._hostProcessingSeq === this._hostActionSeq) return;

      this._hostProcessingSeq = this._hostActionSeq;
      const currentSeat = this._hostEngine.turnManager.getCurrentSeat();
      const expectedUid = this._hostSeatUids?.[currentSeat];

      if (!expectedUid || action.uid !== expectedUid) {
        await set(ref(db, `${DB_PATHS.MATCHES}/${matchId}/actionErrors/${seqKey}`), {
          uid: action.uid || '',
          message: 'It is not your turn.',
          timestamp: this._spark.getServerNow(),
        });
        this._hostProcessingSeq = -1;
        return;
      }

      const result =
        action.type === 'pass'
          ? this._hostEngine.submitPass(currentSeat)
          : this._hostEngine.submitMove(currentSeat, action.cardIds || []);

      if (!result.accepted) {
        await set(ref(db, `${DB_PATHS.MATCHES}/${matchId}/actionErrors/${seqKey}`), {
          uid: action.uid,
          message: result.error || 'Invalid move.',
          timestamp: this._spark.getServerNow(),
        });
        // Remove invalid action so the active player can try another move on the same seqKey
        await remove(ref(db, `${DB_PATHS.MATCHES}/${matchId}/turnActions/${seqKey}`));
        this._hostProcessingSeq = -1;
        return;
      }

      this._hostActionSeq += 1;
      await this._syncHostStateToDb({ updatedSeat: currentSeat });
      this._scheduleHostAITurns();
    });
  }

  _scheduleHostAITurns() {
    if (!this._hostEngine || !this._hostAiController) return;
    if (this._hostAiTimer) return;
    if (this._hostEngine.stateManager.getState() !== GAME_STATES.PLAYING) return;
    if (!this._hostEngine.getCurrentPlayer()?.isAI) return;

    this._hostAiTimer = setTimeout(async () => {
      this._hostAiTimer = null;
      try {
        while (
          this._hostEngine &&
          this._hostEngine.stateManager.getState() === GAME_STATES.PLAYING &&
          this._hostEngine.getCurrentPlayer()?.isAI
        ) {
          // Publish thinking indicator before AI delay
          this._hostAiThinkingSeat = this._hostEngine.getCurrentPlayer().seatNumber;
          await this._syncHostStateToDb();

          const res = await this._hostAiController.executeCurrentAITurn();
          if (!res.executed) break;
          this._hostActionSeq += 1;
          await this._syncHostStateToDb();
        }
      } catch (err) {
        this._logger?.warn('Host AI turn error:', err?.message);
      }
    }, 150);
  }

  stopHostEngine() {
    if (this._hostAiTimer) {
      clearTimeout(this._hostAiTimer);
      this._hostAiTimer = null;
    }
    this._hostUnsubActions?.();
    this._hostUnsubActions = null;
    this._hostEngine = null;
    this._hostAiController = null;
    this._hostGameId = null;
    this._hostRoomCode = null;
    this._hostSeatUids = null;
  }

  // ===========================================================================
  // 3. CLIENT GAMEPLAY ACTIONS (Works identically for Host & Non-Host Guests!)
  // ===========================================================================

  async getGameView(gameId) {
    const uid = await this.ensureUid();
    const db = this._db();
    const [matchSnap, handSnap] = await Promise.all([
      get(ref(db, `${DB_PATHS.MATCHES}/${gameId}`)),
      get(ref(db, `${DB_PATHS.PRIVATE_HANDS}/${gameId}/${uid}`)),
    ]);

    if (!matchSnap.exists()) {
      throw new AppError('Match not found.', { category: ERROR_CATEGORIES.VALIDATION, code: 'GAME_NOT_FOUND', userMessage: 'Active match not found.' });
    }
    const match = matchSnap.val();
    const seatUids = match.seatUids || {};
    const seatNumber = Number([1, 2, 3, 4].find((s) => seatUids[s] === uid || seatUids[String(s)] === uid) || 1);
    const pub = match.publicState;
    const privateHand = Array.isArray(handSnap.val()) ? handSnap.val() : [];
    const trick = pub?.currentTrick;
    const canPass = Boolean(
      pub?.status === GAME_STATES.PLAYING &&
      pub?.currentTurnSeat === seatNumber &&
      trick?.currentCombination &&
      !trick?.isFreshTrick &&
      !trick?.isOpeningPlay
    );

    return {
      gameId,
      seatNumber,
      publicState: pub,
      privateHand,
      canPass,
      actionSeq: match.actionSeq || 0,
    };
  }

  subscribeGame(gameId, { onPublicUpdate, onPrivateHandUpdate }) {
    const db = this._db();
    const uid = this._spark.getUid();
    const unsubs = [];

    unsubs.push(
      onValue(ref(db, `${DB_PATHS.MATCHES}/${gameId}`), (snap) => {
        if (!snap.exists()) return;
        const m = snap.val();
        onPublicUpdate?.(m.publicState, m.actionSeq || 0);
      })
    );

    if (uid) {
      unsubs.push(
        onValue(ref(db, `${DB_PATHS.PRIVATE_HANDS}/${gameId}/${uid}`), (snap) => {
          const val = snap.val();
          onPrivateHandUpdate?.(Array.isArray(val) ? val : []);
        })
      );
    }

    return () => {
      for (const off of unsubs) {
        try {
          off();
        } catch {
          // Ignore
        }
      }
    };
  }

  async submitAction(gameId, { type, cardIds = [] }) {
    const uid = await this.ensureUid();

    // Fast path when caller IS the match Host running the engine locally
    if (this._hostEngine && this._hostGameId === gameId) {
      const seat = Number([1, 2, 3, 4].find((s) => this._hostSeatUids?.[s] === uid));
      const res =
        type === 'pass'
          ? this._hostEngine.submitPass(seat)
          : this._hostEngine.submitMove(seat, cardIds);

      if (!res.accepted) {
        throw new AppError(res.error || 'Invalid move.', {
          category: ERROR_CATEGORIES.VALIDATION,
          code: res.code || 'INVALID_MOVE',
          userMessage: res.error || 'Invalid move.',
        });
      }

      this._hostActionSeq += 1;
      await this._syncHostStateToDb({ updatedSeat: seat });
      this._scheduleHostAITurns();

      return {
        accepted: true,
        publicState: this._buildHostPublicState(),
        privateHand: this._hostEngine.getPlayerHand(seat),
      };
    }

    // Remote guest path: submit immutable action to `matches/{gameId}/turnActions/a{seq}`
    const db = this._db();
    const matchSnap = await get(ref(db, `${DB_PATHS.MATCHES}/${gameId}`));
    if (!matchSnap.exists()) {
      throw new AppError('Match not found.', { category: ERROR_CATEGORIES.VALIDATION, code: 'GAME_NOT_FOUND', userMessage: 'Match not found.' });
    }
    const match = matchSnap.val();
    const seq = match.actionSeq || 0;
    const seqKey = `a${seq}`;
    const seatNumber = Number([1, 2, 3, 4].find((s) => match.seatUids?.[s] === uid || match.seatUids?.[String(s)] === uid));

    try {
      await set(ref(db, `${DB_PATHS.MATCHES}/${gameId}/turnActions/${seqKey}`), {
        type,
        uid,
        seatNumber,
        cardIds: type === 'play' ? cardIds : [],
        actionId: generateId('act'),
        createdAt: this._spark.getServerNow(),
      });
    } catch (err) {
      throw mapFirebaseError(err, 'Move could not be submitted.');
    }

    // Wait briefly for Host validation (actionSeq increments OR actionErrors/{seqKey} written)
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        offMatch();
        offErr();
        reject(new AppError('Waiting for host timed out.', {
          category: ERROR_CATEGORIES.NETWORK,
          code: 'HOST_TIMEOUT',
          userMessage: 'Host did not respond in time. Please retry.',
        }));
      }, 10_000);

      const offMatch = onValue(ref(db, `${DB_PATHS.MATCHES}/${gameId}`), async (snap) => {
        if (settled || !snap.exists()) return;
        const m = snap.val();
        if ((m.actionSeq || 0) > seq) {
          settled = true;
          clearTimeout(timer);
          offMatch();
          offErr();
          const handSnap = await get(ref(db, `${DB_PATHS.PRIVATE_HANDS}/${gameId}/${uid}`));
          resolve({
            accepted: true,
            publicState: m.publicState,
            privateHand: Array.isArray(handSnap.val()) ? handSnap.val() : [],
          });
        }
      });

      const offErr = onValue(ref(db, `${DB_PATHS.MATCHES}/${gameId}/actionErrors/${seqKey}`), (snap) => {
        if (settled || !snap.exists()) return;
        const errObj = snap.val();
        if (errObj?.uid === uid) {
          settled = true;
          clearTimeout(timer);
          offMatch();
          offErr();
          reject(new AppError(errObj.message || 'Invalid move.', {
            category: ERROR_CATEGORIES.VALIDATION,
            code: 'INVALID_MOVE',
            userMessage: errObj.message || 'Invalid move.',
          }));
        }
      });
    });
  }

  // ===========================================================================
  // 4. ROOM COMMUNICATION OVER SPARK RTDB (roomMessages/{roomCode})
  // ===========================================================================

  subscribeChat(roomCode, onMessages) {
    const db = this._db();
    return onValue(ref(db, `${DB_PATHS.ROOM_MESSAGES}/${roomCode}`), (snap) => {
      const raw = snap.val();
      if (!raw) {
        onMessages([]);
        return;
      }
      const list = Object.values(raw)
        .filter((m) => m && m.messageId)
        .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
        .slice(-100);
      onMessages(list);
    });
  }

  async sendChatMessage(roomCode, { senderName, seatNumber, messageType = 'text', content = '', quickChatId = null, emoteId = null }) {
    const uid = await this.ensureUid();
    const now = this._spark.getServerNow();
    this._chatRateTimestamps = this._chatRateTimestamps.filter((ts) => now - ts < 5000);
    if (this._chatRateTimestamps.length >= 5) {
      throw new AppError('Rate limited.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'RATE_LIMITED',
        userMessage: 'You are sending messages too quickly. Please wait a moment.',
      });
    }

    let finalContent = '';
    let resolvedQuickId = null;
    let resolvedEmoteId = null;

    if (messageType === 'quick_chat') {
      const qc = QUICK_CHAT_PRESETS.find((q) => q.id === quickChatId);
      if (!qc) throw new AppError('Invalid quick chat.', { category: ERROR_CATEGORIES.VALIDATION, code: 'INVALID_QUICK_CHAT', userMessage: 'Invalid quick chat.' });
      finalContent = qc.text;
      resolvedQuickId = qc.id;
    } else if (messageType === 'emote') {
      const em = PIXEL_EMOTE_PRESETS.find((e) => e.id === emoteId);
      if (!em) throw new AppError('Invalid emote.', { category: ERROR_CATEGORIES.VALIDATION, code: 'INVALID_EMOTE', userMessage: 'Invalid emote.' });
      finalContent = em.label;
      resolvedEmoteId = em.id;
    } else {
      const cleaned = String(content || '').replace(/[\u0000-\u001F\u007F]/g, '').trim();
      if (!cleaned) throw new AppError('Empty message.', { category: ERROR_CATEGORIES.VALIDATION, code: 'EMPTY_MESSAGE', userMessage: 'Message cannot be empty.' });
      if (cleaned.length > 160) throw new AppError('Too long.', { category: ERROR_CATEGORIES.VALIDATION, code: 'MESSAGE_TOO_LONG', userMessage: 'Message must be 160 characters or fewer.' });
      finalContent = cleaned;
    }

    this._chatRateTimestamps.push(now);
    const db = this._db();
    const messageId = generateId('msg');
    const msg = {
      messageId,
      roomId: roomCode,
      senderUid: uid,
      senderSessionId: uid,
      senderSeat: seatNumber,
      senderName: String(senderName || 'Guest').slice(0, 20),
      senderType: 'human',
      messageType,
      messageContent: finalContent,
      emoteId: resolvedEmoteId,
      quickChatId: resolvedQuickId,
      timestamp: now,
    };

    try {
      await set(ref(db, `${DB_PATHS.ROOM_MESSAGES}/${roomCode}/${messageId}`), msg);
    } catch (err) {
      throw mapFirebaseError(err, 'Could not send chat message.');
    }
    return msg;
  }
}
