/**
 * BIG TWO CLUB — Real-Time Multiplayer Room Service (room-service.js)
 * Phase 4 Sections 2–13:
 * - Connects to the authoritative Room Backend API (`/api/rooms/*` or `VITE_ROOM_API_URL`).
 * - Subscribes to live Server-Sent Events (SSE) updates (and cleans up Firebase RTDB listeners
 *   if attached), preventing duplicate listeners and stale room data.
 * - Stores temporary server-issued `sessionToken` in tab-scoped `sessionStorage` ONLY
 *   so page refresh supports server-validated reconnection without storing secrets in `localStorage`.
 */

import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';
import { readRawEnv } from '../../config/environment.js';
import { CONNECTION_STATUS, SESSION_STATES } from '../session/session-manager.js';

const TOKEN_STORAGE_KEY = 'big-two-club:room-cred:v1';

const FRIENDLY_ERRORS = Object.freeze({
  ROOM_NOT_FOUND: 'Room not found. Double-check the 6-character room code.',
  ROOM_FULL: 'This room is already full (4/4 players).',
  ROOM_ALREADY_STARTED: 'This match has already started.',
  ROOM_CLOSED: 'This room has been closed by the host.',
  INVALID_ROOM_CODE: 'Invalid room code. Enter 6 letters or numbers.',
  INVALID_PASSCODE: 'Incorrect private room passcode.',
  DUPLICATE_SESSION: 'You already occupy a seat in this room.',
  UNAUTHORIZED_HOST: 'Only the room host can perform that action.',
  NOT_ENOUGH_PLAYERS: 'Exactly 4 players are required to start Malaysian Big Two.',
  PLAYERS_NOT_READY: 'All 4 players must mark themselves Ready before starting.',
  PLAYERS_DISCONNECTED: 'All 4 players must be connected before starting.',
  RECONNECT_EXPIRED: 'Your reconnection grace period expired and your seat was released.',
  INVALID_SESSION_TOKEN: 'Room session credential expired. Please rejoin the room.',
  MAX_AI_REACHED: 'At most 3 AI opponents can occupy a 4-seat room.',
  NOT_AI_SEAT: 'Selected seat does not contain an AI player.',
  NETWORK_UNREACHABLE: 'Unable to reach the multiplayer room server. Start it locally with `npm run server` or check your connection.',
});

export class RoomService {
  constructor({
    apiBaseUrl = null,
    sessionManager,
    databaseService = null,
    sparkAdapter = null,
    eventBus = null,
    logger = null,
    fetchImpl = typeof globalThis !== 'undefined' ? globalThis.fetch?.bind(globalThis) : null,
    eventSourceFactory = typeof globalThis !== 'undefined' && typeof globalThis.EventSource === 'function'
      ? (url) => new globalThis.EventSource(url)
      : null,
    tabStorage = typeof globalThis !== 'undefined' ? globalThis.sessionStorage : null,
  } = {}) {
    const env = readRawEnv();
    this._explicitApiBaseUrl = apiBaseUrl !== null || Boolean(String(env.VITE_ROOM_API_URL || '').trim());
    this._apiBaseUrl = apiBaseUrl !== null ? apiBaseUrl : String(env.VITE_ROOM_API_URL || '').replace(/\/+$/, '');
    this._sessions = sessionManager;
    this._dbService = databaseService;
    this._spark = sparkAdapter;
    this._eventBus = eventBus;
    this._logger = logger;
    this._fetch = fetchImpl;
    this._eventSourceFactory = eventSourceFactory;
    this._tabStorage = tabStorage;

    this._currentRoom = null;
    this._seatNumber = null;
    this._sessionToken = null;
    this._eventSource = null;
    this._rtdbUnsubscribe = null;
    this._reconnectTimer = null;

    this._restoreTabCredential();
  }

  _useSpark() {
    return Boolean(!this._explicitApiBaseUrl && this._spark?.isAvailable?.());
  }

  _restoreTabCredential() {
    if (!this._tabStorage) return;
    try {
      const raw = this._tabStorage.getItem(TOKEN_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.roomId && parsed?.sessionToken) {
        this._sessionToken = parsed.sessionToken;
        this._seatNumber = parsed.seatNumber ?? null;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  _saveTabCredential(roomId, sessionToken, seatNumber) {
    this._sessionToken = sessionToken;
    this._seatNumber = seatNumber;
    if (!this._tabStorage) return;
    try {
      if (!roomId || !sessionToken) {
        this._tabStorage.removeItem(TOKEN_STORAGE_KEY);
      } else {
        this._tabStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify({ roomId, sessionToken, seatNumber }));
      }
    } catch {
      // Ignore storage restrictions
    }
  }

  getCurrentRoom() {
    return this._currentRoom ? structuredClone(this._currentRoom) : null;
  }

  getSeatNumber() {
    return this._seatNumber;
  }

  getSessionToken() {
    return this._sessionToken;
  }

  isInRoom() {
    return Boolean(this._currentRoom && this._currentRoom.status !== 'closed');
  }

  isCurrentUserHost() {
    if (!this._currentRoom) return false;
    if (this._useSpark()) {
      const uid = this._spark?.getUid?.() || this._sessionToken;
      return Boolean(uid && (this._currentRoom.hostUid === uid || this._currentRoom.hostSessionId === uid));
    }
    const sid = this._sessions?.getSession()?.sessionId;
    return Boolean(sid && this._currentRoom.hostSessionId === sid);
  }

  canHostStartGame() {
    const room = this._currentRoom;
    if (!room || !this.isCurrentUserHost() || room.status !== 'waiting') return false;
    const seated = [1, 2, 3, 4].map((s) => room.players?.[s]).filter(Boolean);
    return seated.length === 4 && seated.every((p) => p.connectionStatus === 'online' && p.ready === true);
  }

  async _post(path, body) {
    if (!this._fetch) {
      throw new AppError('Fetch API unavailable.', { category: ERROR_CATEGORIES.NETWORK, code: 'NO_FETCH' });
    }

    const url = `${this._apiBaseUrl}${path}`;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12_000) : null;
    let response;
    try {
      response = await this._fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller?.signal,
      });
    } catch (err) {
      const isTimeout = err?.name === 'AbortError';
      throw new AppError(err?.message || 'Room server unreachable', {
        category: ERROR_CATEGORIES.NETWORK,
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_UNREACHABLE',
        userMessage: isTimeout
          ? 'The room server took too long to respond. Please retry.'
          : FRIENDLY_ERRORS.NETWORK_UNREACHABLE,
        cause: err,
      });
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      const code = data?.error?.code || 'ROOM_ERROR';
      const msg = FRIENDLY_ERRORS[code] || data?.error?.message || 'Room request failed.';
      throw new AppError(data?.error?.message || msg, {
        category: response.status >= 500 ? ERROR_CATEGORIES.NETWORK : ERROR_CATEGORIES.VALIDATION,
        code,
        userMessage: msg,
      });
    }

    return data;
  }

  async createRoom({ playerName, gameMode = 'big-two', visibility = 'private', passcode = '' } = {}) {
    const session = this._sessions.getSession();
    if (!session?.sessionId) {
      throw new AppError('Missing active guest session.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'INVALID_SESSION',
        userMessage: 'Guest session is not ready. Please refresh the page.',
      });
    }

    this._sessions.setSessionStatus(SESSION_STATES.ENTERING_ROOM);
    try {
      const res = this._useSpark()
        ? await this._spark.createRoom({ playerName, gameMode, visibility })
        : await this._post('/api/rooms/create', {
            sessionId: session.sessionId,
            playerName,
            gameMode,
            visibility,
            passcode,
          });

      this._enterRoomState(res.room, res.seatNumber, res.sessionToken);
      return res;
    } catch (err) {
      this._sessions.setSessionStatus(SESSION_STATES.GUEST_READY);
      throw err;
    }
  }

  async joinRoom({ playerName, roomCode, passcode = '' } = {}) {
    const session = this._sessions.getSession();
    if (!session?.sessionId) {
      throw new AppError('Missing active guest session.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'INVALID_SESSION',
        userMessage: 'Guest session is not ready. Please refresh the page.',
      });
    }

    this._sessions.setSessionStatus(SESSION_STATES.ENTERING_ROOM);
    try {
      const res = this._useSpark()
        ? await this._spark.joinRoom({ playerName, roomCode })
        : await this._post('/api/rooms/join', {
            sessionId: session.sessionId,
            playerName,
            roomCode,
            passcode,
          });

      this._enterRoomState(res.room, res.seatNumber, res.sessionToken);
      return res;
    } catch (err) {
      this._sessions.setSessionStatus(SESSION_STATES.GUEST_READY);
      throw err;
    }
  }

  async setReady(ready) {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const room = await this._spark.setReady(roomId, this._seatNumber, Boolean(ready));
      this._applyRoomSnapshot(room);
      return room;
    }
    const res = await this._post('/api/rooms/ready', { roomId, sessionId, sessionToken, ready: Boolean(ready) });
    this._applyRoomSnapshot(res.room);
    return res.room;
  }

  async transferHost(targetSeatNumber) {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const room = await this._spark.transferHost(roomId, targetSeatNumber);
      this._applyRoomSnapshot(room);
      return room;
    }
    const res = await this._post('/api/rooms/host/transfer', { roomId, sessionId, sessionToken, targetSeatNumber });
    this._applyRoomSnapshot(res.room);
    return res.room;
  }

  async startGame() {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const res = await this._spark.startGame(roomId, { isRematch: false });
      this._applyRoomSnapshot(res.room);
      return res.room;
    }
    const res = await this._post('/api/rooms/start', { roomId, sessionId, sessionToken });
    this._applyRoomSnapshot(res.room);
    return res.room;
  }

  async returnToLobby() {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const room = await this._spark.returnToLobby(roomId);
      this._applyRoomSnapshot(room, { type: 'RETURNED_TO_LOBBY' });
      return room;
    }
    const res = await this._post('/api/rooms/return-lobby', { roomId, sessionId, sessionToken });
    this._applyRoomSnapshot(res.room);
    return res.room;
  }

  async rematch() {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const res = await this._spark.startGame(roomId, { isRematch: true });
      this._applyRoomSnapshot(res.room);
      return res;
    }
    const res = await this._post('/api/rooms/rematch', { roomId, sessionId, sessionToken });
    this._applyRoomSnapshot(res.room);
    return res;
  }

  async addAIPlayer({ difficulty = 'NORMAL', personality = null } = {}) {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const res = await this._spark.addAIPlayer(roomId, { difficulty, personality });
      this._applyRoomSnapshot(res.room);
      return res;
    }
    const res = await this._post('/api/rooms/ai/add', {
      roomId,
      sessionId,
      sessionToken,
      difficulty,
      personality,
    });
    this._applyRoomSnapshot(res.room);
    return res;
  }

  async removeAIPlayer(seatNumber) {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const room = await this._spark.removeAIPlayer(roomId, Number(seatNumber));
      this._applyRoomSnapshot(room);
      return room;
    }
    const res = await this._post('/api/rooms/ai/remove', {
      roomId,
      sessionId,
      sessionToken,
      seatNumber: Number(seatNumber),
    });
    this._applyRoomSnapshot(res.room);
    return res.room;
  }

  async closeRoom() {
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    if (this._useSpark()) {
      const room = await this._spark.closeRoom(roomId);
      this._clearRoomState('closed');
      return room;
    }
    const res = await this._post('/api/rooms/close', { roomId, sessionId, sessionToken });
    this._clearRoomState('closed');
    return res.room;
  }

  async leaveRoom() {
    if (!this._currentRoom || !this._sessionToken) {
      this._clearRoomState('left');
      return null;
    }
    const { roomId, sessionId, sessionToken } = this._requireActiveCredentials();
    try {
      if (this._useSpark()) {
        await this._spark.leaveRoom(roomId, this._seatNumber);
      } else {
        await this._post('/api/rooms/leave', { roomId, sessionId, sessionToken });
      }
    } finally {
      this._clearRoomState('left');
    }
    return true;
  }

  async reportDisconnect() {
    if (this._useSpark()) return; // Firebase onDisconnect() handles automatically!
    if (!this._currentRoom || !this._sessionToken) return;
    const session = this._sessions.getSession();
    if (!session?.sessionId) return;
    try {
      await this._post('/api/rooms/disconnect', {
        roomId: this._currentRoom.roomId,
        sessionId: session.sessionId,
        sessionToken: this._sessionToken,
      });
    } catch {
      // Best-effort during network drop
    }
  }

  /**
   * Attempts server-validated reconnection if the current tab holds a valid room credential.
   */
  async attemptReconnect() {
    const session = this._sessions.getSession();
    const roomId = this._currentRoom?.roomId || session?.currentRoom;
    if (!session?.sessionId || !roomId || !this._sessionToken) {
      return { reconnected: false, room: null };
    }

    this._sessions.prepareReconnection();
    try {
      if (this._useSpark()) {
        const res = await this._spark.reconnectRoom(roomId);
        if (!res.reconnected || !res.room) {
          this._clearRoomState('reconnect_failed');
          return { reconnected: false, room: null };
        }
        this._enterRoomState(res.room, res.seatNumber, this._spark.getUid() || this._sessionToken);
        return { reconnected: true, room: res.room };
      }
      const res = await this._post('/api/rooms/reconnect', {
        roomId,
        sessionId: session.sessionId,
        sessionToken: this._sessionToken,
      });
      this._enterRoomState(res.room, res.seatNumber, this._sessionToken);
      return { reconnected: true, room: res.room };
    } catch (err) {
      this._clearRoomState('reconnect_failed');
      return { reconnected: false, room: null, error: err };
    }
  }

  _requireActiveCredentials() {
    const session = this._sessions.getSession();
    if (!this._currentRoom?.roomId || !session?.sessionId || !this._sessionToken) {
      throw new AppError('Not currently seated in an active room.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'NOT_IN_ROOM',
        userMessage: 'You are no longer in an active room.',
      });
    }
    return {
      roomId: this._currentRoom.roomId,
      sessionId: session.sessionId,
      sessionToken: this._sessionToken,
    };
  }

  _enterRoomState(room, seatNumber, sessionToken) {
    this._currentRoom = structuredClone(room);
    this._saveTabCredential(room.roomId, sessionToken, seatNumber);
    this._sessions.updateCurrentRoom(room.roomId);
    this._sessions.setConnectionStatus(CONNECTION_STATUS.ONLINE);
    this._subscribeRealtime(room.roomId, this._sessions.getSession().sessionId, sessionToken);
    this._eventBus?.emit('room:updated', this.getCurrentRoom());
  }

  _applyRoomSnapshot(room, eventEntry = null) {
    if (!room) return;
    this._currentRoom = structuredClone(room);
    this._eventBus?.emit('room:updated', this.getCurrentRoom());

    if (eventEntry) {
      this._eventBus?.emit('room:event', eventEntry);
    }

    if (room.status === 'closed') {
      this._clearRoomState('closed_by_host');
      this._eventBus?.emit('room:closed', { roomId: room.roomId });
    } else if (room.status === 'in_game') {
      this._eventBus?.emit('room:game_started', this.getCurrentRoom());
    } else if (eventEntry?.type === 'RETURNED_TO_LOBBY') {
      this._eventBus?.emit('room:returned_to_lobby', this.getCurrentRoom());
    }
  }

  _subscribeRealtime(roomId, sessionId, sessionToken) {
    // Always remove previous listeners first (prevent duplicate listeners!)
    this.unsubscribeRealtime();

    if (this._useSpark()) {
      let prevStatus = this._currentRoom?.status || 'waiting';
      this._rtdbUnsubscribe = this._spark.subscribeRoom(roomId, (room) => {
        const returnedToLobby = prevStatus === 'in_game' && room.status === 'waiting';
        prevStatus = room.status;
        this._applyRoomSnapshot(room, returnedToLobby ? { type: 'RETURNED_TO_LOBBY' } : null);
      });
      return;
    }

    if (!this._eventSourceFactory) return;

    const streamUrl = `${this._apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}/events?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`;
    const es = this._eventSourceFactory(streamUrl);

    es.addEventListener('snapshot', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data?.room) this._applyRoomSnapshot(data.room);
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('room_update', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data?.room) this._applyRoomSnapshot(data.room, data.event || null);
      } catch {
        // Ignore malformed frame
      }
    });

    es.onerror = () => {
      this._logger?.warn('Real-time room stream interrupted; waiting to reconnect.');
      this._sessions.setConnectionStatus(CONNECTION_STATUS.RECONNECTING);
    };

    this._eventSource = es;
  }

  unsubscribeRealtime() {
    if (this._eventSource) {
      try {
        this._eventSource.close();
      } catch {
        // Ignore close errors
      }
      this._eventSource = null;
    }
    if (this._rtdbUnsubscribe) {
      try {
        this._rtdbUnsubscribe();
      } catch {
        // Ignore cleanup errors
      }
      this._rtdbUnsubscribe = null;
    }
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
  }

  _clearRoomState(reason) {
    this.unsubscribeRealtime();
    this._currentRoom = null;
    this._saveTabCredential(null, null, null);
    this._sessions.updateCurrentRoom(null);
    this._eventBus?.emit('room:left', { reason });
  }
}
