/**
 * BIG TWO CLUB — Authoritative Server-Side Big Two Game Service (game-service.js)
 * Phase 5 Sections 8, 9, 10 & 11:
 * - Sole authoritative controller for deck shuffling (`crypto.randomInt`), dealing,
 *   move validation, pass processing, win detection, and server-side AI turn execution.
 * - Strictly separates publicState from privateHands (never exposes another seat's hand).
 * - Prevents fake player identities, out-of-turn plays, fake card ownership, and duplicate actions.
 */

import crypto from 'node:crypto';
import { BigTwoEngine } from '../../../../src/game-modes/big-two/engine/big-two-engine.js';
import { AITurnController } from '../../../../src/game-modes/big-two/ai/ai-turn-controller.js';
import { createAIOpponents } from '../../../../src/game-modes/big-two/ai/ai-player.js';
import { GAME_STATES } from '../../../../src/game-modes/big-two/engine/game-state-manager.js';
import { issueSessionToken, verifySessionToken } from '../shared/token-service.js';
import { sanitizeGuestPlayerName, validateIncomingSessionRequest } from '../shared/session-validator.js';

export class AuthoritativeGameError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'AuthoritativeGameError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class AuthoritativeGameService {
  constructor({ randomInt = (max) => crypto.randomInt(0, max) } = {}) {
    this._randomInt = randomInt;
    this._games = new Map(); // gameId -> { engine, aiController, seatTokens: Map<sessionId, {seatNumber, tokenHash}>, seenActions: Set }
  }

  /**
   * Initializes an authoritative match (supports 4H, 3H+1AI, 2H+2AI, 1H+3AI).
   */
  createGame({ players, ruleOverrides = {}, thinkDelayMs = 0, existingTokenHashes = null } = {}) {
    if (!Array.isArray(players) || players.length !== 4) {
      throw new AuthoritativeGameError('INVALID_PLAYERS', 'Exactly 4 players are required.');
    }

    const humanCount = players.filter((p) => !p.isAI).length;
    const aiCount = players.filter((p) => p.isAI).length;
    if (aiCount > 3 || humanCount < 1) {
      throw new AuthoritativeGameError('INVALID_PLAYER_MIX', 'A match requires 1–4 human players and 0–3 AI players.');
    }

    const engine = new BigTwoEngine({ ruleOverrides, randomInt: this._randomInt });
    const publicState = engine.initializeGame(players, { autoDeal: true });
    const aiController = new AITurnController({ engine, thinkDelayMs });

    const seatAuth = new Map();
    const issuedTokens = {};

    for (const p of players) {
      if (!p.isAI) {
        const seatNumber = Number(p.seatNumber);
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

    const record = {
      gameId: publicState.gameId,
      engine,
      aiController,
      seatAuth,
      seenActions: new Set(),
    };
    this._games.set(publicState.gameId, record);

    return {
      gameId: publicState.gameId,
      publicState,
      issuedTokens,
    };
  }

  /**
   * Convenience initializer for Solo Mode: 1 Human (Seat 1) vs 3 AI opponents (Seats 2–4).
   */
  createSoloGame({ sessionId, playerName, aiDifficulty = 'NORMAL', ruleOverrides = {} } = {}) {
    if (typeof sessionId !== 'string' || !/^sess_[a-z0-9]{16,40}$/i.test(sessionId)) {
      throw new AuthoritativeGameError('INVALID_SESSION', 'Valid guest sessionId is required.');
    }
    const cleanName = sanitizeGuestPlayerName(playerName);
    const aiOpponents = createAIOpponents({ count: 3, difficulty: aiDifficulty, startSeat: 2 });

    const players = [
      { seatNumber: 1, sessionId, playerName: cleanName, isAI: false },
      ...aiOpponents.map((ai) => ai.toPlayerConfig()),
    ];

    const created = this.createGame({ players, ruleOverrides });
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
    return record.engine.getPublicGameState();
  }

  /**
   * Returns ONLY the requesting verified player's private hand. Never exposes opponents' cards.
   */
  getAuthorizedPlayerHand({ gameId, sessionId, sessionToken }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    return record.engine.getPlayerHand(seatNumber);
  }

  submitHumanMove({ gameId, sessionId, sessionToken, cardIds, actionId = null }) {
    const { record, seatNumber } = this._requireAuthorizedSeat(gameId, sessionId, sessionToken);
    this._guardActionId(record, actionId);
    const result = record.engine.submitMove(seatNumber, cardIds);
    if (!result.accepted) {
      throw new AuthoritativeGameError(result.code || 'INVALID_MOVE', result.error, 400);
    }
    return {
      ...result,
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
    return result;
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
      publicState: record.engine.getPublicGameState(),
    };
  }

  /**
   * Exports Firebase RTDB structured snapshot with strictly separated `privateHands`.
   */
  exportDatabaseSnapshot(gameId) {
    const record = this._games.get(gameId);
    if (!record) throw new AuthoritativeGameError('GAME_NOT_FOUND', 'Game not found.', 404);
    const pub = record.engine.getPublicGameState();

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
