/**
 * BIG TWO CLUB — Trick Manager (trick-manager.js)
 * Tracks active trick combination, trick leader, play count, and public play history.
 */

export class TrickManager {
  constructor() {
    this.reset();
  }

  reset() {
    this._trickNumber = 1;
    this._isOpeningPlay = true;
    this._leaderSeat = null;
    this._currentCombination = null;
    this._lastPlayedBySeat = null;
    this._playsInCurrentTrick = [];
    this._history = [];
  }

  initializeOpeningTrick(openerSeat) {
    this.reset();
    this._leaderSeat = Number(openerSeat);
  }

  isOpeningPlay() {
    return this._isOpeningPlay;
  }

  isFreshTrick() {
    return this._currentCombination === null;
  }

  getTrickNumber() {
    return this._trickNumber;
  }

  getCurrentCombination() {
    return this._currentCombination;
  }

  getLastPlayedBySeat() {
    return this._lastPlayedBySeat;
  }

  recordPlay(seatNumber, combination) {
    const seat = Number(seatNumber);
    this._isOpeningPlay = false;
    this._currentCombination = combination;
    this._lastPlayedBySeat = seat;
    const entry = {
      trickNumber: this._trickNumber,
      seatNumber: seat,
      action: 'play',
      combinationType: combination.type,
      cardIds: combination.cards.map((c) => c.id),
      timestamp: Date.now(),
    };
    this._playsInCurrentTrick.push(entry);
    this._history.push(entry);
    return entry;
  }

  recordPass(seatNumber) {
    const entry = {
      trickNumber: this._trickNumber,
      seatNumber: Number(seatNumber),
      action: 'pass',
      timestamp: Date.now(),
    };
    this._playsInCurrentTrick.push(entry);
    this._history.push(entry);
    return entry;
  }

  completeAndStartNextTrick() {
    const winnerSeat = this._lastPlayedBySeat;
    const completedTrickNumber = this._trickNumber;
    this._trickNumber += 1;
    this._leaderSeat = winnerSeat;
    this._currentCombination = null;
    this._playsInCurrentTrick = [];
    return { completedTrickNumber, nextLeaderSeat: winnerSeat, nextTrickNumber: this._trickNumber };
  }

  getPublicTrickState() {
    return {
      trickNumber: this._trickNumber,
      isOpeningPlay: this._isOpeningPlay,
      isFreshTrick: this.isFreshTrick(),
      leaderSeat: this._leaderSeat,
      lastPlayedBySeat: this._lastPlayedBySeat,
      currentCombination: this._currentCombination
        ? {
            type: this._currentCombination.type,
            size: this._currentCombination.size,
            cardIds: this._currentCombination.cards.map((c) => c.id),
            highCardId: this._currentCombination.highCard.id,
          }
        : null,
      playsInCurrentTrick: [...this._playsInCurrentTrick],
    };
  }

  getPublicHistory() {
    return [...this._history];
  }
}
