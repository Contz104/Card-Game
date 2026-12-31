/**
 * BIG TWO CLUB — Unified Move Validator (move-validator.js)
 * Phase 5 Sections 4, 5 & 6:
 * Used identically for BOTH human players and AI players so AI can never perform illegal moves.
 */

import { GAME_STATES } from './game-state-manager.js';

export class MoveValidator {
  constructor({ ruleConfig, combinationValidator, handManager, turnManager, trickManager, stateManager }) {
    this._rules = ruleConfig;
    this._combo = combinationValidator;
    this._hands = handManager;
    this._turns = turnManager;
    this._tricks = trickManager;
    this._states = stateManager;
  }

  validatePlay(seatNumber, cardsOrIds) {
    const seat = Number(seatNumber);

    if (this._states.getState() !== GAME_STATES.PLAYING) {
      return { valid: false, code: 'GAME_NOT_PLAYING', error: 'Moves are only allowed while game is in PLAYING state.' };
    }

    if (this._turns.getCurrentSeat() !== seat) {
      return { valid: false, code: 'OUT_OF_TURN', error: `It is currently Seat ${this._turns.getCurrentSeat()}'s turn.` };
    }

    if (!Array.isArray(cardsOrIds) || cardsOrIds.length === 0) {
      return { valid: false, code: 'EMPTY_PLAY', error: 'Select at least one card to play.' };
    }

    // 1. Validate combination structure & duplicate IDs
    const evaluated = this._combo.evaluate(cardsOrIds);
    if (!evaluated.valid) {
      return { valid: false, code: 'INVALID_COMBINATION', error: evaluated.error };
    }

    const combo = evaluated.combination;

    // 2. Validate card ownership in the player's private hand
    if (!this._hands.hasCards(seat, combo.cards)) {
      return { valid: false, code: 'CARDS_NOT_OWNED', error: 'You cannot play cards that are not in your hand.' };
    }

    // 3. Enforce opening 3♦ rule on very first move of the match
    const openingCardId = this._rules.get('openingCardId');
    if (this._tricks.isOpeningPlay() && this._rules.get('requireOpeningCardOnFirstPlay')) {
      const includesOpeningCard = combo.cards.some((c) => c.id === openingCardId);
      if (!includesOpeningCard) {
        return {
          valid: false,
          code: 'OPENING_CARD_REQUIRED',
          error: `Opening play must include the ${openingCardId} (3 of Diamonds).`,
        };
      }
    }

    // 4. Compare against active table combination if responding inside a trick
    const activeCombo = this._tricks.getCurrentCombination();
    if (activeCombo) {
      if (combo.size !== activeCombo.size) {
        return {
          valid: false,
          code: 'CARD_COUNT_MISMATCH',
          error: `You must play a ${activeCombo.size}-card combination to beat the current table play.`,
        };
      }

      if (!this._combo.beats(combo, activeCombo)) {
        return {
          valid: false,
          code: 'COMBINATION_TOO_WEAK',
          error: 'Your combination does not beat the current table play.',
        };
      }
    }

    return { valid: true, code: null, error: null, combination: combo };
  }

  validatePass(seatNumber) {
    const seat = Number(seatNumber);

    if (this._states.getState() !== GAME_STATES.PLAYING) {
      return { valid: false, code: 'GAME_NOT_PLAYING', error: 'Passing is only allowed while game is in PLAYING state.' };
    }

    if (this._turns.getCurrentSeat() !== seat) {
      return { valid: false, code: 'OUT_OF_TURN', error: `It is currently Seat ${this._turns.getCurrentSeat()}'s turn.` };
    }

    if (this._tricks.isOpeningPlay()) {
      return { valid: false, code: 'CANNOT_PASS_OPENING', error: 'Cannot pass on the opening play containing 3♦.' };
    }

    if (this._tricks.isFreshTrick() && !this._rules.get('allowPassOnLead')) {
      return { valid: false, code: 'CANNOT_PASS_LEAD', error: 'You cannot pass when leading a fresh trick.' };
    }

    return { valid: true, code: null, error: null };
  }
}
