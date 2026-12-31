/**
 * BIG TWO CLUB — Authoritative Server-Side Big Two Game Service (game-service.js)
 * Phase 5 & Phase 6:
 * - Sole authoritative controller for deck shuffling (`crypto.randomInt`), dealing,
 *   move validation, pass processing, win detection, and server-side AI turn execution.
 * - Real-time public event broadcasting (`subscribeGame`) with ZERO private-hand leakage.
 * - Automatic non-blocking server-side AI turn scheduling with configurable think delay,
 *   concurrency safety, error recovery, and strict turn/game-state guards.
 * - Disconnection & reconnection handling that preserves match state and restores only the
 *   verified player's own private hand without ever auto-replacing disconnected humans with AI.
 */

import crypto from 'node:crypto';
import { BigTwoEngine, GAME_EVENTS } from '../../../../src/game-modes/big-two/engine/big-two-engine.js';
import { AITurnController } from '../../../../src/game-modes/big-two/ai/ai-turn-controller.js';
import { createAIOpponents } from '../../../../src/game-modes/big-two/ai/ai-player.js';
import { GAME_STATES } from '../../../../src/game-modes/big-two/engine/game-state-manager.js';
import { issueSessionToken, verifySessionToken } from '../shared/token-service.js';
import { sanitizeGuestPlayerName, validateIncomingSessionRequest } from '../shared/session-validator.js';

export const CONNECTION_GAME_EVENTS = Object.freeze({
  PLAYER_DISCONNECTED: 'PLAYER_DISCONNECTED',
  PLAYER_RECONNECTED: 'PLAYER_RECONNECTED',
});

export class AuthoritativeGameError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'AuthoritativeGameError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class AuthoritativeGameService {
  constructor({
    randomInt = (max) => crypto.randomInt(0, max),
    defaultThinkDelayMs = 0,
    autoScheduleAI = false,
    matchHistoryService = null,
    chatService = null,
  } = {}) {
    this._randomInt = randomInt;
    this._defaultThinkDelayMs = Math.max(0, Number(defaultThinkDelayMs) || 0);
    this._autoScheduleAI = Boolean(autoScheduleAI);
    this._matchHistoryService = matchHistoryService;
    this._chatService = chatService;
    this._games = new Map(); // gameId -> record
  }

  /**
   * Initializes an authoritative match (supports 4H, 3H+1AI, 2H+2AI, 1H+3AI).
   */
  createGame({
    players,
    roomId = null,
    roomCode = 'SOLO',
    ruleOverrides = {},
    thinkDelayMs = this._defaultThinkDelayMs,
    autoScheduleAI = this._autoScheduleAI,
    existingTokenHashes = null,
  } = {}) {
    if (!Array.isArray(players) || players.length !== 4) {
      throw new AuthoritativeGameError('INVALID_PLAYERS', 'Exactly 4 players are required.');
    }

    const humanCount = players.filter((p) => !p.isAI).length;
    const aiCount = players.filter((p) => p.isAI).length;
    if (aiCount > 3 || humanCount < 1) {
      throw new AuthoritativeGameError('INVALID_PLAYER_MIX', 'A match requires 1–4 human players and 0–3 AI players.');
    }

    const engine = new BigTwoEngine({ ruleOverrides, randomInt: this._randomInt });
    const seatAuth = new Map();
    const issuedTokens = {};
    const connectionBySeat = {};
    const lastActionBySeat = {};

    for (const p of players) {
      const seatNumber = Number(p.seatNumber);
      connectionBySeat[seatNumber] = 'online';
      lastActionBySeat[seatNumber] = null;

      if (!p.isAI) {
        const existingHash = existingTokenHashes?.get?.(p.sessionId);
        if (existingHash) {
          seatAuth.set(p.sessionId, { seatNumber, tokenHash: existingHash });
        } else {
          const { token, hash } = issueSessionToken();
          seatAuth.set(p.sessionId, { seatNumber, tokenHash: hash });
          issuedTokens[p.sessionId] = token;
        }
      }
    }

    const subscribers = new Set();
    const recentEvents = [];

    const record = {
      gameId: null,
      roomId,
      roomCode: String(roomCode || 'SOLO'),
      engine,
      aiController: new AITurnController({ engine, thinkDelayMs }),
      autoScheduleAI: Boolean(autoScheduleAI),
      thinkDelayMs: Math.max(0, Number(thinkDelayMs) || 0),
      seatAuth,
      seenActions: new Set(),
      connectionBySeat,
      lastActionBySeat,
      subscribers,
      recentEvents,
      aiLoopTimer: null,
      aiLoopRunning: false,
      aiThinkingSeat: null,
      matchResult: null,
    };

    // Subscribe to engine events BEFORE initializeGame so every public event is recorded & broadcast
    engine.onEvent((envelope) => {
      if (envelope.event === GAME_EVENTS.PLAYER_PLAYED) {
        const p = envelope.payload;
        record.lastActionBySeat[p.seatNumber] = {
          type: 'play',
          combinationType: p.combinationType,
          cardCount: p.cardIds?.length || 0,
          timestamp: envelope.timestamp,
        };
      } else if (envelope.event === GAME_EVENTS.PLAYER_PASSED) {
        const p = envelope.payload;
        record.lastActionBySeat[p.seatNumber] = {
          type: 'pass',
          combinationType: null,
          cardCount: 0,
          timestamp: envelope.timestamp,
        };
      } else if (envelope.event === GAME_EVENTS.TRICK_COMPLETED) {
        // Clear stale pass markers from lastAction when new trick starts
        for (const s of [1, 2, 3, 4]) {
          if (record.lastActionBySeat[s]?.type === 'pass') {
            record.lastActionBySeat[s] = null;
          }
        }
      } else if (envelope.event === GAME_EVENTS.AI_MOVE_STARTED) {
        record.aiThinkingSeat = envelope.payload.seatNumber;
      } else if (envelope.event === GAME_EVENTS.AI_MOVE_COMPLETED) {
        record.aiThinkingSeat = null;
      } else if (envelope.event === GAME_EVENTS.GAME_FINISHED) {
        record.aiThinkingSeat = null;
        this._clearAITimer(record);
        record.matchResult = this._buildAuthoritativeMatchResult(record);
        this._persistCompletedMatch(record);
        if (record.roomId && this._chatService && record.matchResult?.winner) {
          this._chatService.addSystemMessage(
            record.roomId,
            `Game finished! ${record.matchResult.winner.playerName} (${record.matchResult.winner.isAI ? 'AI' : 'Human'}) won the match!`,
            { event: 'GAME_FINISHED', matchId: record.gameId }
          );
        }
      } else if (envelope.event === GAME_EVENTS.GAME_CANCELLED) {
        record.aiThinkingSeat = null;
        this._clearAITimer(record);
      }

      if (record.gameId) {
        this._broadcastEvent(record, envelope);
      }
    });

    const basePublic = engine.initializeGame(players, { autoDeal: true });
    record.gameId = basePublic.gameId;
    this._games.set(record.gameId, record);

    const publicState = this._buildEnrichedPublicState(record);

    if (record.autoScheduleAI) {
      this.scheduleNextAITurn(record.gameId);
    }

    return {
      gameId: record.gameId,
      publicState,
      issuedTokens,
    };
  }

  /**
   * Convenience initializer for Solo Mode: 1 Human (Seat 1) vs 3 AI opponents (Seats 2–4).
   */
  createSoloGame({
    sessionId,
    playerName,
    aiDifficulty = 'NORMAL',
    ruleOverrides = {},
    thinkDelayMs = this._defaultThinkDelayMs,
    autoScheduleAI = this._autoScheduleAI,
  } = {}) {
    if (typeof sessionId !== 'string' || !/^sess_[a-z0-9]{16,40}$/i.test(sessionId)) {
      throw new AuthoritativeGameError('INVALID_SESSION', 'Valid guest sessionId is required.');
    }
    const cleanName = sanitizeGuestPlayerName(playerName);
    const aiOpponents = createAIOpponents({ count: 3, difficulty: aiDifficulty, startSeat: 2 });

    const players = [
      { seatNumber: 1, sessionId, playerName: cleanName, isAI: false },
      ...aiOpponents.map((ai) => ai.toPlayerConfig()),
    ];

    const created = this.createGame({
      players,
      ruleOverrides,
      thinkDelayMs,
      autoScheduleAI,
    });

    return {
      gameId: created.gameId,
      publicState: created.publicState,
      seatNumber: 1,
      sessionToken: created.issuedTokens[sessionId],
      privateHand: this.getAuthorizedPlayerHand({
        gameId: created.gameId,
        sessionId,
        sessionToken: created.issuedTokens[sessionId],
      }),
    };
  }

  _clearAITimer(record) {
    if (record.aiLoopTimer) {
      clearTimeout(record.aiLoopTimer);
      record.aiLoopTimer = null;
    }
  }

  _buildEnrichedPublicState(record) {
    const base = record.engine.getPublicGameState();
    const enrichedPlayers = base.players.map((p) => ({
      ...p,
      connectionStatus: p.isAI ? 'online' : (record.connectionBySeat[p.seatNumber] || 'online'),
      lastAction: record.lastActionBySeat[p.seatNumber] || null,
      isThinking: record.aiThinkingSeat === p.seatNumber,
    }));

    return {
      ...base,
      roomId: record.roomId,
      roomCode: record.roomCode,
      players: enrichedPlayers,
      aiThinkingSeat: record.aiThinkingSeat,
      matchResult: record.matchResult ? structuredClone(record.matchResult) : null,
      recentEvents: record.recentEvents.slice(-12),
    };
  }

  /**
   * Builds the authoritative completed match summary directly from engine state.
   * Uses honest competition ranking based on WinnerDetector's remainingCards ascending order.
   */
  _buildAuthoritativeMatchResult(record) {
    const base = record.engine.getPublicGameState();
    const history = record.engine.getPublicHistory();
    const totalCardsPlayed = history
      .filter((h) => h.action === 'play')
      .reduce((sum, h) => sum + (h.cardIds?.length || 0), 0);

    const startedAt = base.startedAt || Date.now();
    const completedAt = base.endedAt || Date.now();
    const durationMs = Math.max(0, completedAt - startedAt);
    const humanCount = base.players.filter((p) => !p.isAI).length;
    const aiCount = base.players.filter((p) => p.isAI).length;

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
      matchId: record.gameId,
      roomId: record.roomId,
      roomCode: record.roomCode,
      gameMode: 'big-two',
      gameModeName: 'Malaysian Big Two (Dai Di)',
      resultStatus: 'COMPLETED',
      startedAt,
      completedAt,
      durationMs,
      totalCardsPlayed,
      totalTurns: base.turnCount || 0,
      playerCount: base.players.length,
      humanCount,
      aiCount,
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

  _persistCompletedMatch(record) {
    if (!this._matchHistoryService || !record.matchResult) return;
    const participants = [];
    for (const [sessionId, auth] of record.seatAuth.entries()) {
      participants.push({ sessionId, seatNumber: auth.seatNumber });
    }
    this._matchHistoryService.recordCompletedMatch(record.matchResult, participants);
  }

  getAuthorizedMatchResult({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    if (record.engine.stateManager.getState() !== GAME_STATES.FINISHED || !record.matchResult) {
      throw new AuthoritativeGameError('MATCH_NOT_FINISHED', 'Match results are only available once the game finishes.', 409);
    }
    const localStanding = record.matchResult.standings.find((s) => s.seatNumber === seatNumber);
    return {
      result: structuredClone(record.matchResult),
      localSeatNumber: seatNumber,
      localOutcome: localStanding?.isWinner ? 'WIN' : 'LOSS',
      localPlacement: localStanding?.placement ?? null,
    };
  }

  _broadcastEvent(record, envelope) {
    const eventRecord = {
      id: `gevt_${envelope.timestamp}_${Math.random().toString(36).slice(2, 7)}`,
      event: envelope.event,
      timestamp: envelope.timestamp,
      payload: envelope.payload,
    };

    record.recentEvents.push(eventRecord);
    if (record.recentEvents.length > 30) {
      record.recentEvents.shift();
    }

    const updatePayload = {
      event: eventRecord,
      publicState: this._buildEnrichedPublicState(record),
    };

    for (const listener of Array.from(record.subscribers)) {
      try {
        listener(updatePayload);
      } catch {
        // Isolate subscriber errors
      }
    }
  }

  subscribeGame(gameId, listener) {
    const record = this._games.get(gameId);
    if (!record) {
      throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    }
    record.subscribers.add(listener);
    return () => {
      record.subscribers.delete(listener);
    };
  }

  _requireAuthorizedSeat(gameId, sessionId, sessionToken) {
    const record = this._games.get(gameId);
    if (!record) {
      throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    }

    const authEntry = record.seatAuth.get(sessionId);
    if (!authEntry) {
      throw new AuthoritativeGameError('UNAUTHORIZED_PLAYER', 'Session is not a human participant in this game.', 403);
    }

    try {
      validateIncomingSessionRequest({
        sessionId,
        sessionToken,
        expectedTokenHash: authEntry.tokenHash,
        tokenVerifier: verifySessionToken,
      });
    } catch {
      throw new AuthoritativeGameError('INVALID_SESSION_TOKEN', 'Invalid session credential.', 403);
    }

    return { record, seatNumber: authEntry.seatNumber };
  }

  _guardActionId(record, actionId) {
    if (!actionId) return;
    if (record.seenActions.has(actionId)) {
      throw new AuthoritativeGameError('DUPLICATE_ACTION', 'Duplicate gameplay action rejected.', 409);
    }
    record.seenActions.add(actionId);
  }

  getPublicGameState(gameId) {
    const record = this._games.get(gameId);
    if (!record) throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    return this._buildEnrichedPublicState(record);
  }

  /**
   * Returns ONLY the requesting verified player's private hand. Never exposes opponents' cards.
   */
  getAuthorizedPlayerHand({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    return record.engine.getPlayerHand(seatNumber);
  }

  /**
   * Returns full authorized view for a single human player: publicState + ONLY their privateHand.
   */
  getAuthorizedGameView({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    const publicState = this._buildEnrichedPublicState(record);
    const privateHand = record.engine.getPlayerHand(seatNumber);
    const canPass =
      record.engine.stateManager.getState() === GAME_STATES.PLAYING &&
      record.engine.turnManager.getCurrentSeat() === seatNumber &&
      record.engine.moveValidator.validatePass(seatNumber).valid;

    return {
      gameId: record.gameId,
      seatNumber,
      publicState,
      privateHand,
      canPass,
    };
  }

  submitHumanMove({ gameId, sessionId, sessionToken, cardIds, actionId = null }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    this._guardActionId(record, actionId);

    const result = record.engine.submitMove(seatNumber, cardIds);
    if (!result.accepted) {
      throw new AuthoritativeGameError(result.code || 'INVALID_MOVE', result.error, 400);
    }

    if (record.autoScheduleAI) {
      this.scheduleNextAITurn(gameId);
    }

    return {
      ...result,
      publicState: this._buildEnrichedPublicState(record),
      privateHand: record.engine.getPlayerHand(seatNumber),
    };
  }

  submitHumanPass({ gameId, sessionId, sessionToken, actionId = null }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    this._guardActionId(record, actionId);

    const result = record.engine.submitPass(seatNumber);
    if (!result.accepted) {
      throw new AuthoritativeGameError(result.code || 'INVALID_PASS', result.error, 400);
    }

    if (record.autoScheduleAI) {
      this.scheduleNextAITurn(gameId);
    }

    return {
      ...result,
      publicState: this._buildEnrichedPublicState(record),
      privateHand: record.engine.getPlayerHand(seatNumber),
    };
  }

  /**
   * Marks a seated human player as temporarily disconnected during an active match.
   * Preserves match state & private hand; NEVER auto-replaces the human with an AI.
   */
  markPlayerDisconnected({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    if (record.connectionBySeat[seatNumber] === 'disconnected') {
      return { seatNumber, publicState: this._buildEnrichedPublicState(record) };
    }

    record.connectionBySeat[seatNumber] = 'disconnected';
    const player = record.engine.getPublicGameState().players.find((p) => p.seatNumber === seatNumber);

    this._broadcastEvent(record, {
      event: CONNECTION_GAME_EVENTS.PLAYER_DISCONNECTED,
      gameId: record.gameId,
      timestamp: Date.now(),
      payload: {
        seatNumber,
        playerName: player?.playerName || `Player ${seatNumber}`,
      },
    });

    return {
      seatNumber,
      publicState: this._buildEnrichedPublicState(record),
    };
  }

  /**
   * Reconnects a verified human player back into their active match and restores ONLY their private hand.
   */
  reconnectPlayer({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    const wasDisconnected = record.connectionBySeat[seatNumber] !== 'online';
    record.connectionBySeat[seatNumber] = 'online';

    if (wasDisconnected) {
      const player = record.engine.getPublicGameState().players.find((p) => p.seatNumber === seatNumber);
      this._broadcastEvent(record, {
        event: CONNECTION_GAME_EVENTS.PLAYER_RECONNECTED,
        gameId: record.gameId,
        timestamp: Date.now(),
        payload: {
          seatNumber,
          playerName: player?.playerName || `Player ${seatNumber}`,
        },
      });
    }

    return this.getAuthorizedGameView({ gameId, sessionId, sessionToken });
  }

  /**
   * Non-blocking server-side AI turn scheduler.
   * Runs one AI turn at a time with concurrency safety and automatically chains consecutive AI turns.
   */
  scheduleNextAITurn(gameId) {
    const record = this._games.get(gameId);
    if (!record) return false;
    if (record.aiLoopRunning || record.aiLoopTimer) return false;
    if (record.engine.stateManager.getState() !== GAME_STATES.PLAYING) return false;
    if (!record.engine.getCurrentPlayer()?.isAI) return false;

    const triggerDelay = record.thinkDelayMs > 0 ? Math.min(180, record.thinkDelayMs) : 0;

    record.aiLoopTimer = setTimeout(async () => {
      record.aiLoopTimer = null;
      if (record.aiLoopRunning) return;
      record.aiLoopRunning = true;

      try {
        let safetySteps = 0;
        while (
          safetySteps < 100 &&
          record.engine.stateManager.getState() === GAME_STATES.PLAYING &&
          record.engine.getCurrentPlayer()?.isAI
        ) {
          const outcome = await record.aiController.executeCurrentAITurn();
          if (!outcome.executed) break;
          safetySteps += 1;
        }
      } catch {
        // Recover safely without hanging the game loop
        record.aiThinkingSeat = null;
      } finally {
        record.aiLoopRunning = false;
      }
    }, triggerDelay);

    if (typeof record.aiLoopTimer.unref === 'function') {
      record.aiLoopTimer.unref();
    }
    return true;
  }

  async executeNextAITurn(gameId) {
    const record = this._games.get(gameId);
    if (!record) throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    return record.aiController.executeCurrentAITurn();
  }

  /**
   * Executes consecutive AI turns until either a human turn begins or the game finishes.
   */
  async runPendingAITurns(gameId, { maxSteps = 200 } = {}) {
    const record = this._games.get(gameId);
    if (!record) throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    this._clearAITimer(record);

    const executed = [];
    let steps = 0;
    while (
      steps < maxSteps &&
      record.engine.stateManager.getState() === GAME_STATES.PLAYING &&
      record.engine.getCurrentPlayer()?.isAI
    ) {
      const res = await record.aiController.executeCurrentAITurn();
      if (!res.executed) break;
      executed.push({
        seatNumber: res.seatNumber,
        action: res.action,
        cardIds: res.cardIds,
      });
      steps += 1;
    }

    return {
      aiSteps: executed,
      publicState: this._buildEnrichedPublicState(record),
    };
  }

  cancelGame(gameId, reason = 'cancelled') {
    const record = this._games.get(gameId);
    if (!record) return null;
    this._clearAITimer(record);
    record.engine.endGame(reason);
    return this._buildEnrichedPublicState(record);
  }

  closeAllTimers() {
    for (const record of this._games.values()) {
      this._clearAITimer(record);
    }
  }

  /**
   * Exports Firebase RTDB structured snapshot with strictly separated `privateHands`.
   */
  exportDatabaseSnapshot(gameId) {
    const record = this._games.get(gameId);
    if (!record) throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    const pub = this._buildEnrichedPublicState(record);

    const privateHands = {};
    for (const seat of [1, 2, 3, 4]) {
      privateHands[seat] = record.engine.getPlayerHand(seat).map((c) => c.id);
    }

    return {
      publicState: pub,
      players: pub.players,
      privateHands,
      currentTrick: pub.currentTrick,
      history: record.engine.getPublicHistory(),
      configuration: record.engine.ruleConfig.getAll(),
    };
  }
}
