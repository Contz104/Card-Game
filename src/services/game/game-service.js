/**
 * BIG TWO CLUB — Real-Time Multiplayer Game Service (src/services/game/game-service.js)
 * Phase 6 Sections 4, 5, 7, 9, 10, 11, 12 & 15:
 * - Communicates with the authoritative `/api/games/*` backend endpoints.
 * - Subscribes to strictly public real-time SSE updates (`/api/games/:gameId/events`).
 * - Prevents duplicate move/pass submissions (`_submitting` lock + unique `actionId`).
 * - Deduplicates gameplay notifications (`_seenEventIds`) across HTTP responses and SSE frames.
 * - Cleans up SSE listeners reliably when leaving or finishing a match (zero memory leaks).
 * - Reconnects verified players seamlessly and restores ONLY their own private hand.
 */

import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';
import { readRawEnv } from '../../config/environment.js';
import { generateId } from '../../utils/id-generator.js';
import { GAME_EVENTS } from '../../game-modes/big-two/engine/big-two-engine.js';
import { GAME_STATES } from '../../game-modes/big-two/engine/game-state-manager.js';

const COMBINATION_LABELS = Object.freeze({
  single: 'Single',
  pair: 'Pair',
  three_of_a_kind: 'Three of a Kind',
  straight: 'Straight',
  flush: 'Flush',
  full_house: 'Full House',
  four_of_a_kind: 'Four of a Kind',
  straight_flush: 'Straight Flush',
});

export function formatCombinationLabel(type) {
  const key = String(type || '').toLowerCase();
  return COMBINATION_LABELS[key] || String(type || 'Combination');
}

export class GameService {
  constructor({
    apiBaseUrl = null,
    sessionManager,
    roomService,
    sparkAdapter = null,
    eventBus = null,
    logger = null,
    fetchImpl = typeof globalThis !== 'undefined' ? globalThis.fetch?.bind(globalThis) : null,
    eventSourceFactory = typeof globalThis !== 'undefined' && typeof globalThis.EventSource === 'function'
      ? (url) => new globalThis.EventSource(url)
      : null,
  } = {}) {
    const env = readRawEnv();
    this._explicitApiBaseUrl = apiBaseUrl !== null || Boolean(String(env.VITE_ROOM_API_URL || '').trim());
    this._apiBaseUrl = apiBaseUrl !== null ? apiBaseUrl : String(env.VITE_ROOM_API_URL || '').replace(/\/+$/, '');
    this._sessions = sessionManager;
    this._rooms = roomService;
    this._spark = sparkAdapter;
    this._eventBus = eventBus;
    this._logger = logger;
    this._fetch = fetchImpl;
    this._eventSourceFactory = eventSourceFactory;

    this._gameId = null;
    this._seatNumber = null;
    this._publicState = null;
    this._privateHand = [];
    this._canPass = false;
    this._submitting = false;
    this._streamConnected = false;
    this._eventSource = null;
    this._sparkUnsub = null;
    this._seenEventIds = new Set();
    this._lastTurnNotifiedKey = null;
    this._lastFinishedGameId = null;
    this._lastMatchResult = null;
  }

  _useSpark() {
    return Boolean(!this._explicitApiBaseUrl && this._spark?.isAvailable?.());
  }

  getLastMatchResult() {
    return this._lastMatchResult ? structuredClone(this._lastMatchResult) : null;
  }

  getGameId() {
    return this._gameId;
  }

  getSeatNumber() {
    return this._seatNumber;
  }

  getPublicState() {
    return this._publicState ? structuredClone(this._publicState) : null;
  }

  getPrivateHand() {
    return structuredClone(this._privateHand);
  }

  isSubmitting() {
    return this._submitting;
  }

  isStreamConnected() {
    return this._streamConnected;
  }

  isMyTurn() {
    return Boolean(
      this._publicState &&
      this._publicState.status === GAME_STATES.PLAYING &&
      this._seatNumber !== null &&
      this._publicState.currentTurnSeat === this._seatNumber
    );
  }

  canPassNow() {
    return Boolean(this.isMyTurn() && this._canPass);
  }

  _recomputeCanPass() {
    if (!this.isMyTurn()) {
      this._canPass = false;
      return;
    }
    const trick = this._publicState?.currentTrick;
    this._canPass = Boolean(trick && trick.currentCombination && !trick.isFreshTrick && !trick.isOpeningPlay);
  }

  _getCredentials() {
    const session = this._sessions?.getSession();
    const sessionToken = this._rooms?.getSessionToken?.();
    if (!session?.sessionId || !sessionToken) {
      throw new AppError('Missing authorized room session credentials.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'MISSING_CREDENTIALS',
        userMessage: 'Your room session credentials are missing. Rejoin or refresh to reconnect.',
      });
    }
    return { sessionId: session.sessionId, sessionToken };
  }

  async _request(path, { method = 'GET', body = null } = {}) {
    if (!this._fetch) {
      throw new AppError('Fetch API unavailable.', { category: ERROR_CATEGORIES.NETWORK, code: 'NO_FETCH' });
    }

    const url = `${this._apiBaseUrl}${path}`;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 12_000) : null;
    let response;
    try {
      response = await this._fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller?.signal,
      });
    } catch (err) {
      const isTimeout = err?.name === 'AbortError';
      throw new AppError(err?.message || 'Game server unreachable', {
        category: ERROR_CATEGORIES.NETWORK,
        code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_UNREACHABLE',
        userMessage: isTimeout
          ? 'Game server request timed out. Please retry.'
          : 'Connection lost with the game server. Attempting recovery...',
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
      const code = data?.error?.code || 'GAME_ERROR';
      const msg = data?.error?.message || 'Game action rejected.';
      throw new AppError(msg, {
        category: response.status >= 500 ? ERROR_CATEGORIES.NETWORK : ERROR_CATEGORIES.VALIDATION,
        code,
        userMessage: msg,
      });
    }

    return data;
  }

  /**
   * Loads authoritative public state + caller's own private hand and opens SSE stream.
   */
  async loadGameState(gameId) {
    if (!gameId) {
      throw new AppError('Missing gameId.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'MISSING_GAME_ID',
        userMessage: 'No active game ID found for this room.',
      });
    }

    if (this._useSpark()) {
      const view = await this._spark.getGameView(gameId);
      const isNewGame = this._gameId !== view.gameId;
      if (isNewGame) {
        this._seenEventIds.clear();
        this._lastTurnNotifiedKey = null;
        this._lastFinishedGameId = null;
      }

      this._gameId = view.gameId;
      this._seatNumber = view.seatNumber;
      this._publicState = structuredClone(view.publicState);
      this._privateHand = structuredClone(view.privateHand || []);
      this._canPass = Boolean(view.canPass);

      for (const ev of this._publicState?.recentEvents || []) {
        if (ev?.id) this._seenEventIds.add(ev.id);
      }

      this._subscribeSparkGame(view.gameId);
      this._emitStateChanged();
      if (isNewGame) {
        this._emitNotification({
          type: 'info',
          code: 'GAME_STARTED',
          message: 'Malaysian Big Two match started! 3♦ opens the table.',
        });
        this._notifyIfMyTurn();
      }
      return view;
    }

    const { sessionId, sessionToken } = this._getCredentials();
    const qs = `sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`;
    const view = await this._request(`/api/games/${encodeURIComponent(gameId)}/state?${qs}`);

    const isNewGame = this._gameId !== view.gameId;
    if (isNewGame) {
      this._seenEventIds.clear();
      this._lastTurnNotifiedKey = null;
      this._lastFinishedGameId = null;
    }

    this._gameId = view.gameId;
    this._seatNumber = view.seatNumber;
    this._publicState = structuredClone(view.publicState);
    this._privateHand = structuredClone(view.privateHand || []);
    this._canPass = Boolean(view.canPass);

    // Seed seen event IDs from history so initial load doesn't spam past toasts
    for (const ev of this._publicState.recentEvents || []) {
      if (ev?.id) this._seenEventIds.add(ev.id);
    }

    this._subscribeRealtime(view.gameId, sessionId, sessionToken);
    this._emitStateChanged();

    if (isNewGame) {
      this._emitNotification({
        type: 'info',
        code: 'GAME_STARTED',
        message: 'Malaysian Big Two match started! 3♦ opens the table.',
      });
      this._notifyIfMyTurn();
    }

    return view;
  }

  _subscribeSparkGame(gameId) {
    this.unsubscribeRealtime();
    this._streamConnected = true;
    this._sparkUnsub = this._spark.subscribeGame(gameId, {
      onPublicUpdate: (pub) => {
        if (!pub) return;
        this._streamConnected = true;
        this._publicState = structuredClone(pub);
        this._recomputeCanPass();
        for (const ev of pub.recentEvents || []) {
          this._handleRealtimeEvent(ev);
        }
        this._emitStateChanged();
        this._checkGameFinished();
      },
      onPrivateHandUpdate: (hand) => {
        this._privateHand = structuredClone(hand || []);
        this._emitStateChanged();
      },
    });
  }

  async fetchMatchResult(gameId = this._gameId) {
    if (!gameId) {
      throw new AppError('No match ID available.', { category: ERROR_CATEGORIES.VALIDATION, code: 'MISSING_GAME_ID' });
    }
    if (this._useSpark()) {
      const view = await this._spark.getGameView(gameId);
      const resObj = view.publicState?.matchResult || null;
      const localStanding = resObj?.standings?.find((s) => s.seatNumber === view.seatNumber);
      const payload = {
        result: resObj,
        localSeatNumber: view.seatNumber,
        localOutcome: localStanding?.isWinner ? 'WIN' : 'LOSS',
        localPlacement: localStanding?.placement ?? null,
      };
      this._lastMatchResult = structuredClone(payload);
      return payload;
    }
    const { sessionId, sessionToken } = this._getCredentials();
    const qs = `sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`;
    const payload = await this._request(`/api/games/${encodeURIComponent(gameId)}/result?${qs}`);
    this._lastMatchResult = structuredClone(payload);
    return payload;
  }

  async playCards(cardIds) {
    if (!this._gameId) {
      throw new AppError('No active game.', { category: ERROR_CATEGORIES.VALIDATION, code: 'NO_ACTIVE_GAME' });
    }
    if (this._submitting) {
      return null;
    }
    if (!Array.isArray(cardIds) || cardIds.length === 0) {
      throw new AppError('Select at least one card to play.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: 'EMPTY_SELECTION',
        userMessage: 'Select one or more cards to play.',
      });
    }

    this._submitting = true;
    this._emitStateChanged();

    try {
      const res = this._useSpark()
        ? await this._spark.submitAction(this._gameId, { type: 'play', cardIds })
        : await (() => {
            const { sessionId, sessionToken } = this._getCredentials();
            const actionId = generateId('act');
            return this._request(`/api/games/${encodeURIComponent(this._gameId)}/play`, {
              method: 'POST',
              body: { sessionId, sessionToken, cardIds, actionId },
            });
          })();

      this._publicState = structuredClone(res.publicState);
      if (Array.isArray(res.privateHand)) {
        this._privateHand = structuredClone(res.privateHand);
      }
      this._recomputeCanPass();
      this._emitStateChanged();
      this._checkGameFinished();
      return res;
    } finally {
      this._submitting = false;
      this._emitStateChanged();
    }
  }

  async passTurn() {
    if (!this._gameId) {
      throw new AppError('No active game.', { category: ERROR_CATEGORIES.VALIDATION, code: 'NO_ACTIVE_GAME' });
    }
    if (this._submitting) {
      return null;
    }

    this._submitting = true;
    this._emitStateChanged();

    try {
      const res = this._useSpark()
        ? await this._spark.submitAction(this._gameId, { type: 'pass' })
        : await (() => {
            const { sessionId, sessionToken } = this._getCredentials();
            const actionId = generateId('act');
            return this._request(`/api/games/${encodeURIComponent(this._gameId)}/pass`, {
              method: 'POST',
              body: { sessionId, sessionToken, actionId },
            });
          })();

      this._publicState = structuredClone(res.publicState);
      if (Array.isArray(res.privateHand)) {
        this._privateHand = structuredClone(res.privateHand);
      }
      this._recomputeCanPass();
      this._emitStateChanged();
      return res;
    } finally {
      this._submitting = false;
      this._emitStateChanged();
    }
  }

  async reportDisconnect() {
    if (this._useSpark() || !this._gameId) return;
    try {
      const { sessionId, sessionToken } = this._getCredentials();
      await this._request(`/api/games/${encodeURIComponent(this._gameId)}/disconnect`, {
        method: 'POST',
        body: { sessionId, sessionToken },
      });
    } catch {
      // Best-effort during connection drop
    }
  }

  async reconnectGame(gameId = this._gameId) {
    if (!gameId) return { reconnected: false };
    if (this._useSpark()) {
      const view = await this.loadGameState(gameId);
      this._emitNotification({
        type: 'success',
        code: 'PLAYER_RECONNECTED',
        message: 'Reconnected to active match. Private hand restored.',
      });
      return { reconnected: true, view };
    }
    const { sessionId, sessionToken } = this._getCredentials();
    const view = await this._request(`/api/games/${encodeURIComponent(gameId)}/reconnect`, {
      method: 'POST',
      body: { sessionId, sessionToken },
    });

    this._gameId = view.gameId;
    this._seatNumber = view.seatNumber;
    this._publicState = structuredClone(view.publicState);
    this._privateHand = structuredClone(view.privateHand || []);
    this._canPass = Boolean(view.canPass);

    for (const ev of this._publicState.recentEvents || []) {
      if (ev?.id) this._seenEventIds.add(ev.id);
    }

    this._subscribeRealtime(view.gameId, sessionId, sessionToken);
    this._emitStateChanged();
    this._emitNotification({
      type: 'success',
      code: 'PLAYER_RECONNECTED',
      message: 'Reconnected to active match. Private hand restored.',
    });

    return { reconnected: true, view };
  }

  _subscribeRealtime(gameId, sessionId, sessionToken) {
    this.unsubscribeRealtime();
    if (!this._eventSourceFactory) return;

    const streamUrl = `${this._apiBaseUrl}/api/games/${encodeURIComponent(gameId)}/events?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`;
    const es = this._eventSourceFactory(streamUrl);

    es.addEventListener('game_snapshot', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        this._streamConnected = true;
        if (data?.publicState) {
          this._publicState = structuredClone(data.publicState);
          this._recomputeCanPass();
          this._emitStateChanged();
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });

    es.addEventListener('game_update', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        this._streamConnected = true;
        if (data?.publicState) {
          this._publicState = structuredClone(data.publicState);
          this._recomputeCanPass();
        }
        if (data?.event) {
          this._handleRealtimeEvent(data.event);
        }
        this._emitStateChanged();
        this._checkGameFinished();
      } catch {
        // Ignore malformed SSE payload
      }
    });

    es.onerror = () => {
      if (this._streamConnected) {
        this._streamConnected = false;
        this._emitNotification({
          type: 'warning',
          code: 'CONNECTION_LOST',
          message: 'Real-time game stream interrupted. Waiting to reconnect...',
        });
        this._emitStateChanged();
      }
    };

    this._eventSource = es;
    this._streamConnected = true;
  }

  _handleRealtimeEvent(ev) {
    if (!ev?.id || this._seenEventIds.has(ev.id)) return;
    this._seenEventIds.add(ev.id);

    const p = ev.payload || {};
    switch (ev.event) {
      case GAME_EVENTS.PLAYER_PLAYED:
        this._emitNotification({
          type: 'info',
          code: 'PLAYER_PLAYED',
          message: `${p.playerName} played a ${formatCombinationLabel(p.combinationType)}.`,
        });
        break;
      case GAME_EVENTS.PLAYER_PASSED:
        this._emitNotification({
          type: 'info',
          code: 'PLAYER_PASSED',
          message: `${p.playerName} passed.`,
        });
        break;
      case GAME_EVENTS.TRICK_COMPLETED: {
        const leader = this._publicState?.players?.find((pl) => pl.seatNumber === p.nextLeaderSeat);
        this._emitNotification({
          type: 'success',
          code: 'TRICK_COMPLETED',
          message: `Trick completed! ${leader?.playerName || `Seat ${p.nextLeaderSeat}`} leads the next trick.`,
        });
        break;
      }
      case GAME_EVENTS.AI_MOVE_STARTED: {
        const aiName = /\(AI\)\s*$/i.test(String(p.playerName || ''))
          ? p.playerName
          : `${p.playerName} (AI)`;
        this._emitNotification({
          type: 'info',
          code: 'AI_THINKING',
          message: `${aiName} is thinking...`,
          subtle: true,
        });
        break;
      }
      case GAME_EVENTS.TURN_CHANGED:
        this._notifyIfMyTurn();
        break;
      case 'PLAYER_DISCONNECTED':
        this._emitNotification({
          type: 'warning',
          code: 'PLAYER_DISCONNECTED',
          message: `${p.playerName} disconnected. Waiting for reconnection.`,
        });
        break;
      case 'PLAYER_RECONNECTED':
        this._emitNotification({
          type: 'success',
          code: 'PLAYER_RECONNECTED',
          message: `${p.playerName} reconnected to the table.`,
        });
        break;
      case GAME_EVENTS.GAME_FINISHED:
        this._emitNotification({
          type: 'success',
          code: 'GAME_FINISHED',
          message: `Game finished! ${p.winner?.playerName || 'Winner'} emptied their hand!`,
        });
        break;
      default:
        break;
    }
  }

  _notifyIfMyTurn() {
    if (!this.isMyTurn()) return;
    const key = `${this._gameId}:${this._publicState.turnCount}:${this._seatNumber}`;
    if (this._lastTurnNotifiedKey === key) return;
    this._lastTurnNotifiedKey = key;
    this._emitNotification({
      type: 'success',
      code: 'YOUR_TURN',
      message: this._publicState.currentTrick?.isOpeningPlay
        ? 'Your turn! Open the match with a combination containing 3♦.'
        : 'Your turn! Beat the current play or Pass.',
    });
  }

  _checkGameFinished() {
    if (this._publicState?.status === GAME_STATES.FINISHED && this._lastFinishedGameId !== this._gameId) {
      this._lastFinishedGameId = this._gameId;
      const resultObj = this._publicState.matchResult || null;
      const localStanding = resultObj?.standings?.find((s) => s.seatNumber === this._seatNumber);
      const localOutcome = localStanding ? (localStanding.isWinner ? 'WIN' : 'LOSS') : null;
      const localPlacement = localStanding?.placement ?? null;

      if (resultObj) {
        this._lastMatchResult = {
          result: structuredClone(resultObj),
          localSeatNumber: this._seatNumber,
          localOutcome,
          localPlacement,
        };
      }

      this._eventBus?.emit('game:finished', {
        gameId: this._gameId,
        winner: this._publicState.winner,
        standings: this._publicState.standings,
        matchResult: resultObj ? structuredClone(resultObj) : null,
        localSeatNumber: this._seatNumber,
        localOutcome,
        localPlacement,
        publicState: this.getPublicState(),
      });
    }
  }

  _emitNotification(entry) {
    this._eventBus?.emit('game:notification', entry);
  }

  _emitStateChanged() {
    this._eventBus?.emit('game:updated', {
      gameId: this._gameId,
      seatNumber: this._seatNumber,
      publicState: this.getPublicState(),
      privateHand: this.getPrivateHand(),
      canPass: this.canPassNow(),
      isMyTurn: this.isMyTurn(),
      submitting: this._submitting,
      streamConnected: this._streamConnected,
    });
  }

  unsubscribeRealtime() {
    if (this._sparkUnsub) {
      try {
        this._sparkUnsub();
      } catch {
        // Ignore
      }
      this._sparkUnsub = null;
    }
    if (this._eventSource) {
      try {
        this._eventSource.close();
      } catch {
        // Ignore close errors
      }
      this._eventSource = null;
    }
    this._streamConnected = false;
  }

  leaveGame() {
    this.unsubscribeRealtime();
    this._gameId = null;
    this._seatNumber = null;
    this._publicState = null;
    this._privateHand = [];
    this._canPass = false;
    this._submitting = false;
    this._seenEventIds.clear();
    this._lastTurnNotifiedKey = null;
    this._lastFinishedGameId = null;
    this._eventBus?.emit('game:left', {});
  }
}
