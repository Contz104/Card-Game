/**
 * BIG TWO CLUB — Malaysian Big Two Authoritative Game Engine (big-two-engine.js)
 * Phase 5 Sections 3, 5, 9, 11:
 * Pure ES Module engine supporting both human and AI players through identical validation.
 * Never exposes private hands or deck state in public snapshots or events.
 */

import { generateId } from '../../../utils/id-generator.js';
import { RuleConfiguration } from './rule-configuration.js';
import { DeckManager } from './deck-manager.js';
import { ShuffleManager } from './shuffle-manager.js';
import { DealManager } from './deal-manager.js';
import { CombinationValidator } from './combination-validator.js';
import { HandManager } from './hand-manager.js';
import { TurnManager } from './turn-manager.js';
import { TrickManager } from './trick-manager.js';
import { PassManager } from './pass-manager.js';
import { WinnerDetector } from './winner-detector.js';
import { GAME_STATES, GameStateManager } from './game-state-manager.js';
import { MoveValidator } from './move-validator.js';
import { generateLegalCombinations } from '../ai/ai-combination-generator.js';

export const GAME_EVENTS = Object.freeze({
  GAME_INITIALIZED: 'GAME_INITIALIZED',
  CARDS_DEALT: 'CARDS_DEALT',
  TURN_CHANGED: 'TURN_CHANGED',
  PLAYER_PLAYED: 'PLAYER_PLAYED',
  PLAYER_PASSED: 'PLAYER_PASSED',
  TRICK_COMPLETED: 'TRICK_COMPLETED',
  AI_MOVE_STARTED: 'AI_MOVE_STARTED',
  AI_MOVE_COMPLETED: 'AI_MOVE_COMPLETED',
  GAME_FINISHED: 'GAME_FINISHED',
  GAME_CANCELLED: 'GAME_CANCELLED',
});

export class BigTwoEngine {
  constructor({ ruleOverrides = {}, randomInt = undefined, eventBus = null } = {}) {
    this.ruleConfig = new RuleConfiguration(ruleOverrides);
    this.deckManager = new DeckManager();
    this.shuffleManager = new ShuffleManager(randomInt ? { randomInt } : {});
    this.dealManager = new DealManager({ ruleConfig: this.ruleConfig });
    this.combinationValidator = new CombinationValidator({ ruleConfig: this.ruleConfig });
    this.handManager = new HandManager();
    this.turnManager = new TurnManager({ seats: [1, 2, 3, 4] });
    this.trickManager = new TrickManager();
    this.passManager = new PassManager({ passesToReset: this.ruleConfig.get('passesToResetTrick') });
    this.winnerDetector = new WinnerDetector();
    this.stateManager = new GameStateManager(GAME_STATES.WAITING_FOR_PLAYERS);
    this.moveValidator = new MoveValidator({
      ruleConfig: this.ruleConfig,
      combinationValidator: this.combinationValidator,
      handManager: this.handManager,
      turnManager: this.turnManager,
      trickManager: this.trickManager,
      stateManager: this.stateManager,
    });

    this._eventBus = eventBus;
    this._listeners = new Set();
    this._gameId = null;
    this._playersBySeat = {};
    this._winnerResult = null;
    this._startedAt = null;
    this._endedAt = null;
  }

  onEvent(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emit(eventName, payload) {
    const envelope = { event: eventName, gameId: this._gameId, timestamp: Date.now(), payload };
    this._eventBus?.emit(eventName, envelope);
    for (const fn of Array.from(this._listeners)) {
      fn(envelope);
    }
  }

  /**
   * 1. initializeGame(players)
   * Expects 4 players (any mix of human + AI, e.g. 1H+3AI, 2H+2AI, 3H+1AI, 4H).
   */
  initializeGame(players, { gameId = null, autoDeal = true } = {}) {
    if (!Array.isArray(players) || players.length !== 4) {
      throw new Error('INIT_ERROR: Malaysian Big Two requires exactly 4 players.');
    }

    this._gameId = gameId || generateId('game');
    this._playersBySeat = {};
    this._winnerResult = null;
    this._endedAt = null;
    this.stateManager = new GameStateManager(GAME_STATES.WAITING_FOR_PLAYERS);
    this.moveValidator = new MoveValidator({
      ruleConfig: this.ruleConfig,
      combinationValidator: this.combinationValidator,
      handManager: this.handManager,
      turnManager: this.turnManager,
      trickManager: this.trickManager,
      stateManager: this.stateManager,
    });

    const seenSeats = new Set();
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      const seat = Number(p.seatNumber ?? i + 1);
      if (![1, 2, 3, 4].includes(seat) || seenSeats.has(seat)) {
        throw new Error(`INIT_ERROR: Invalid or duplicate seatNumber (${seat}).`);
      }
      seenSeats.add(seat);
      this._playersBySeat[seat] = {
        seatNumber: seat,
        sessionId: p.sessionId || `ai_seat_${seat}`,
        playerName: String(p.playerName || `Player ${seat}`),
        isAI: Boolean(p.isAI),
        aiDifficulty: p.isAI ? String(p.aiDifficulty || 'NORMAL').toUpperCase() : null,
        aiPersonality: p.isAI ? String(p.aiPersonality || 'Shadow') : null,
      };
    }

    this.stateManager.transition(GAME_STATES.READY_TO_START);
    this._startedAt = Date.now();
    this._emit(GAME_EVENTS.GAME_INITIALIZED, {
      players: Object.values(this._playersBySeat),
      rules: this.ruleConfig.getAll(),
    });

    if (autoDeal) {
      const deck = this.shuffleDeck(this.createDeck());
      this.dealCards(deck);
    }

    return this.getPublicGameState();
  }

  /**
   * 2. createDeck()
   */
  createDeck() {
    return this.deckManager.createDeck();
  }

  /**
   * 3. shuffleDeck(deck)
   */
  shuffleDeck(deck = this.createDeck()) {
    const check = this.deckManager.validateDeck(deck);
    if (!check.valid) throw new Error(check.error);
    return this.shuffleManager.shuffle(deck);
  }

  /**
   * 4. dealCards(shuffledDeck)
   */
  dealCards(shuffledDeck) {
    this.stateManager.transition(GAME_STATES.DEALING);
    const { hands, openerSeat } = this.dealManager.deal(shuffledDeck, { seats: [1, 2, 3, 4], sortDealtHands: true });

    this.handManager.setHands(hands);
    this.trickManager.initializeOpeningTrick(openerSeat);
    this.passManager.reset();
    this.turnManager.setStartingSeat(openerSeat);
    this.stateManager.transition(GAME_STATES.PLAYING);

    // Emit strictly public deal summary (NEVER include private card faces!)
    this._emit(GAME_EVENTS.CARDS_DEALT, {
      openerSeat,
      cardCounts: this.handManager.getPublicCardCounts(),
    });
    this._emit(GAME_EVENTS.TURN_CHANGED, {
      currentSeat: openerSeat,
      player: this.getCurrentPlayer(),
    });

    return { openerSeat, cardCounts: this.handManager.getPublicCardCounts() };
  }

  /**
   * 5. getPublicGameState()
   * Strictly public information — zero private card faces or deck order!
   */
  getPublicGameState() {
    const cardCounts = this.handManager.getPublicCardCounts();
    const players = [1, 2, 3, 4]
      .map((seat) => this._playersBySeat[seat])
      .filter(Boolean)
      .map((p) => ({
        seatNumber: p.seatNumber,
        playerName: p.playerName,
        isAI: p.isAI,
        aiDifficulty: p.aiDifficulty,
        aiPersonality: p.aiPersonality,
        remainingCards: cardCounts[p.seatNumber] ?? 0,
      }));

    return {
      gameId: this._gameId,
      gameMode: 'big-two',
      status: this.stateManager.getState(),
      currentTurnSeat: this.turnManager.getCurrentSeat(),
      turnCount: this.turnManager.getTurnCount(),
      players,
      cardCounts,
      currentTrick: this.trickManager.getPublicTrickState(),
      passStatus: {
        consecutivePasses: this.passManager.getConsecutivePasses(),
        passedSeats: this.passManager.getPassedSeats(),
      },
      winner: this._winnerResult?.winner || null,
      standings: this._winnerResult?.standings || [],
      startedAt: this._startedAt,
      endedAt: this._endedAt,
    };
  }

  /**
   * 6. getPlayerHand(seatNumber) — Private server-side lookup for a single seat.
   */
  getPlayerHand(seatNumber) {
    return this.handManager.getHand(seatNumber);
  }

  /**
   * 7. validateMove(seatNumber, cardIds)
   */
  validateMove(seatNumber, cardIds) {
    return this.moveValidator.validatePlay(seatNumber, cardIds);
  }

  /**
   * 8. submitMove(seatNumber, cardIds)
   */
  submitMove(seatNumber, cardIds) {
    const seat = Number(seatNumber);
    const check = this.moveValidator.validatePlay(seat, cardIds);
    if (!check.valid) {
      return { accepted: false, code: check.code, error: check.error, publicState: this.getPublicGameState() };
    }

    const combo = check.combination;
    this.handManager.removeCards(seat, combo.cards);
    this.passManager.reset();
    const playRecord = this.trickManager.recordPlay(seat, combo);

    this._emit(GAME_EVENTS.PLAYER_PLAYED, {
      seatNumber: seat,
      playerName: this._playersBySeat[seat]?.playerName,
      isAI: Boolean(this._playersBySeat[seat]?.isAI),
      combinationType: combo.type,
      cardIds: combo.cards.map((c) => c.id),
      remainingCards: this.handManager.getCardCount(seat),
    });

    const winCheck = this.detectWinner();
    if (winCheck.hasWinner) {
      this._winnerResult = winCheck;
      this._endedAt = Date.now();
      this.stateManager.transition(GAME_STATES.FINISHED);
      this._emit(GAME_EVENTS.GAME_FINISHED, {
        winner: winCheck.winner,
        standings: winCheck.standings,
      });
      return { accepted: true, playRecord, finished: true, winner: winCheck.winner, publicState: this.getPublicGameState() };
    }

    this.advanceTurn();
    return { accepted: true, playRecord, finished: false, winner: null, publicState: this.getPublicGameState() };
  }

  /**
   * 9. submitPass(seatNumber)
   */
  submitPass(seatNumber) {
    const seat = Number(seatNumber);
    const check = this.moveValidator.validatePass(seat);
    if (!check.valid) {
      return { accepted: false, code: check.code, error: check.error, publicState: this.getPublicGameState() };
    }

    this.trickManager.recordPass(seat);
    const passStatus = this.passManager.recordPass(seat);

    this._emit(GAME_EVENTS.PLAYER_PASSED, {
      seatNumber: seat,
      playerName: this._playersBySeat[seat]?.playerName,
      isAI: Boolean(this._playersBySeat[seat]?.isAI),
      consecutivePasses: passStatus.consecutivePasses,
    });

    if (passStatus.trickCompleted) {
      this.completeTrick();
    } else {
      this.advanceTurn();
    }

    return { accepted: true, trickCompleted: passStatus.trickCompleted, publicState: this.getPublicGameState() };
  }

  /**
   * 10. getLegalMoves(seatNumber)
   */
  getLegalMoves(seatNumber) {
    const seat = Number(seatNumber);
    if (this.stateManager.getState() !== GAME_STATES.PLAYING || this.turnManager.getCurrentSeat() !== seat) {
      return { canPass: false, plays: [] };
    }

    const hand = this.handManager.getHand(seat);
    const plays = generateLegalCombinations({
      hand,
      activeCombination: this.trickManager.getCurrentCombination(),
      isOpeningPlay: this.trickManager.isOpeningPlay(),
      openingCardId: this.ruleConfig.get('openingCardId'),
      combinationValidator: this.combinationValidator,
    });

    const canPass = this.moveValidator.validatePass(seat).valid;
    return { canPass, plays };
  }

  /**
   * 11. getCurrentPlayer()
   */
  getCurrentPlayer() {
    const seat = this.turnManager.getCurrentSeat();
    return seat ? { ...this._playersBySeat[seat] } : null;
  }

  /**
   * 12. advanceTurn()
   */
  advanceTurn() {
    const nextSeat = this.turnManager.advanceTurn();
    this._emit(GAME_EVENTS.TURN_CHANGED, {
      currentSeat: nextSeat,
      player: this.getCurrentPlayer(),
    });
    return nextSeat;
  }

  /**
   * 13. completeTrick()
   */
  completeTrick() {
    this.stateManager.transition(GAME_STATES.TRICK_COMPLETED);
    const info = this.trickManager.completeAndStartNextTrick();
    this.passManager.reset();

    this._emit(GAME_EVENTS.TRICK_COMPLETED, info);

    this.stateManager.transition(GAME_STATES.NEXT_TRICK);
    this.turnManager.setCurrentSeat(info.nextLeaderSeat);
    this.stateManager.transition(GAME_STATES.PLAYING);

    this._emit(GAME_EVENTS.TURN_CHANGED, {
      currentSeat: info.nextLeaderSeat,
      player: this.getCurrentPlayer(),
      newTrick: true,
    });

    return info;
  }

  /**
   * 14. detectWinner()
   */
  detectWinner() {
    return this.winnerDetector.detect(this.handManager, this._playersBySeat);
  }

  /**
   * 15. executeAIMove(aiTurnController)
   * Executes one validated AI turn if and only if the current seat is an AI player.
   */
  async executeAIMove(aiTurnController) {
    return aiTurnController.executeCurrentAITurn(this);
  }

  /**
   * 16. endGame(reason)
   */
  endGame(reason = 'cancelled') {
    if (this.stateManager.isTerminal()) {
      return this.getPublicGameState();
    }
    this._endedAt = Date.now();
    this.stateManager.transition(GAME_STATES.CANCELLED);
    this._emit(GAME_EVENTS.GAME_CANCELLED, { reason });
    return this.getPublicGameState();
  }

  getPublicHistory() {
    return this.trickManager.getPublicHistory();
  }
}
