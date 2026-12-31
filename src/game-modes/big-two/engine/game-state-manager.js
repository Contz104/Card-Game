/**
 * BIG TWO CLUB — Strict Game State Machine (game-state-manager.js)
 * Phase 5 Section 5:
 * Enforces valid transitions across all 8 canonical states:
 *   WAITING_FOR_PLAYERS, READY_TO_START, DEALING, PLAYING,
 *   TRICK_COMPLETED, NEXT_TRICK, FINISHED, CANCELLED
 */

export const GAME_STATES = Object.freeze({
  WAITING_FOR_PLAYERS: 'WAITING_FOR_PLAYERS',
  READY_TO_START: 'READY_TO_START',
  DEALING: 'DEALING',
  PLAYING: 'PLAYING',
  TRICK_COMPLETED: 'TRICK_COMPLETED',
  NEXT_TRICK: 'NEXT_TRICK',
  FINISHED: 'FINISHED',
  CANCELLED: 'CANCELLED',
});

const ALLOWED_TRANSITIONS = Object.freeze({
  [GAME_STATES.WAITING_FOR_PLAYERS]: [GAME_STATES.READY_TO_START, GAME_STATES.CANCELLED],
  [GAME_STATES.READY_TO_START]: [GAME_STATES.DEALING, GAME_STATES.CANCELLED],
  [GAME_STATES.DEALING]: [GAME_STATES.PLAYING, GAME_STATES.CANCELLED],
  [GAME_STATES.PLAYING]: [GAME_STATES.TRICK_COMPLETED, GAME_STATES.FINISHED, GAME_STATES.CANCELLED],
  [GAME_STATES.TRICK_COMPLETED]: [GAME_STATES.NEXT_TRICK, GAME_STATES.FINISHED, GAME_STATES.CANCELLED],
  [GAME_STATES.NEXT_TRICK]: [GAME_STATES.PLAYING, GAME_STATES.CANCELLED],
  [GAME_STATES.FINISHED]: [],
  [GAME_STATES.CANCELLED]: [],
});

export class GameStateManager {
  constructor(initialState = GAME_STATES.WAITING_FOR_PLAYERS) {
    this._state = initialState;
    this._history = [initialState];
  }

  getState() {
    return this._state;
  }

  getTransitionHistory() {
    return [...this._history];
  }

  canTransition(nextState) {
    return ALLOWED_TRANSITIONS[this._state]?.includes(nextState) ?? false;
  }

  transition(nextState) {
    if (!this.canTransition(nextState)) {
      throw new Error(`INVALID_STATE_TRANSITION: Cannot transition game from "${this._state}" to "${nextState}".`);
    }
    this._state = nextState;
    this._history.push(nextState);
    return this._state;
  }

  isTerminal() {
    return this._state === GAME_STATES.FINISHED || this._state === GAME_STATES.CANCELLED;
  }
}
