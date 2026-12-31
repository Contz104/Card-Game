/**
 * BIG TWO CLUB — Server-Side AI Turn Controller (ai-turn-controller.js)
 * Phase 5 Sections 6 & 8:
 * - Executes AI moves strictly when it is an AI seat's turn.
 * - Uses concurrency lock (`_inFlight`) so AI never executes two turns simultaneously.
 * - Never acts after game completion (`GAME_STATES.PLAYING` required).
 * - Feeds ONLY the AI's own private hand + publicGameState into AIDecisionEngine.
 * - Validates and commits every decision through the exact same BigTwoEngine / MoveValidator
 *   used by human players, and never leaks hidden cards through events or errors.
 */

import { AIDecisionEngine } from './ai-decision-engine.js';
import { GAME_STATES } from '../engine/game-state-manager.js';
import { GAME_EVENTS } from '../engine/big-two-engine.js';

export class AITurnController {
  constructor({ engine, thinkDelayMs = 0, randomProvider = undefined } = {}) {
    this._engine = engine;
    this._thinkDelayMs = Math.max(0, Number(thinkDelayMs) || 0);
    this._decisionEngine = new AIDecisionEngine({
      combinationValidator: engine.combinationValidator,
      ruleConfig: engine.ruleConfig,
      randomProvider,
    });
    this._inFlight = false;
  }

  isBusy() {
    return this._inFlight;
  }

  async executeCurrentAITurn(targetEngine = this._engine) {
    if (this._inFlight) {
      return { executed: false, code: 'AI_TURN_IN_FLIGHT', error: 'An AI turn is already executing.' };
    }

    if (targetEngine.stateManager.getState() !== GAME_STATES.PLAYING) {
      return { executed: false, code: 'GAME_NOT_PLAYING', error: 'Game is not in PLAYING state.' };
    }

    const currentPlayer = targetEngine.getCurrentPlayer();
    if (!currentPlayer || !currentPlayer.isAI) {
      return { executed: false, code: 'NOT_AI_TURN', error: 'Current turn does not belong to an AI player.' };
    }

    this._inFlight = true;
    const seat = currentPlayer.seatNumber;

    try {
      targetEngine._emit(GAME_EVENTS.AI_MOVE_STARTED, {
        seatNumber: seat,
        playerName: currentPlayer.playerName,
        aiDifficulty: currentPlayer.aiDifficulty,
        aiPersonality: currentPlayer.aiPersonality,
      });

      if (this._thinkDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this._thinkDelayMs));
      }

      // Re-verify game is still playing and still this AI's turn after any async delay
      if (
        targetEngine.stateManager.getState() !== GAME_STATES.PLAYING ||
        targetEngine.turnManager.getCurrentSeat() !== seat
      ) {
        return { executed: false, code: 'TURN_CHANGED', error: 'Turn state changed before AI move committed.' };
      }

      // STRICT PRIVACY BOUNDARY: AI receives ONLY its own private hand and publicState
      const ownHand = targetEngine.getPlayerHand(seat);
      const publicState = targetEngine.getPublicGameState();
      const canPass = targetEngine.moveValidator.validatePass(seat).valid;

      const decision = this._decisionEngine.decide({
        ownHand,
        publicState,
        canPass,
        difficulty: currentPlayer.aiDifficulty,
        selfSeat: seat,
      });

      let outcome;
      if (decision.action === 'pass') {
        outcome = targetEngine.submitPass(seat);
      } else {
        outcome = targetEngine.submitMove(seat, decision.cardIds);
      }

      if (!outcome.accepted) {
        // Fallback safety net: if anything unexpected rejected the play and passing is legal, pass cleanly
        if (canPass) {
          outcome = targetEngine.submitPass(seat);
        } else {
          throw new Error(`AI_ILLEGAL_MOVE_BLOCKED: ${outcome.error}`);
        }
      }

      targetEngine._emit(GAME_EVENTS.AI_MOVE_COMPLETED, {
        seatNumber: seat,
        playerName: currentPlayer.playerName,
        action: decision.action,
        cardCountPlayed: decision.action === 'play' ? decision.cardIds.length : 0,
      });

      return {
        executed: true,
        seatNumber: seat,
        action: decision.action,
        cardIds: decision.action === 'play' ? [...decision.cardIds] : [],
        outcome,
      };
    } finally {
      this._inFlight = false;
    }
  }
}
