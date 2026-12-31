/**
 * BIG TWO CLUB — Turn Manager (turn-manager.js)
 * Clockwise 4-seat turn order (1 -> 2 -> 3 -> 4 -> 1).
 */

export class TurnManager {
  constructor({ seats = [1, 2, 3, 4] } = {}) {
    this._seats = [...seats];
    this._currentSeat = null;
    this._turnCount = 0;
  }

  setStartingSeat(seatNumber) {
    const seat = Number(seatNumber);
    if (!this._seats.includes(seat)) {
      throw new Error(`INVALID_SEAT: Seat ${seat} is not part of this match.`);
    }
    this._currentSeat = seat;
    this._turnCount = 1;
    return this._currentSeat;
  }

  setCurrentSeat(seatNumber) {
    const seat = Number(seatNumber);
    if (!this._seats.includes(seat)) {
      throw new Error(`INVALID_SEAT: Seat ${seat} is not part of this match.`);
    }
    this._currentSeat = seat;
    this._turnCount += 1;
    return this._currentSeat;
  }

  getCurrentSeat() {
    return this._currentSeat;
  }

  getTurnCount() {
    return this._turnCount;
  }

  advanceTurn() {
    if (this._currentSeat === null) {
      throw new Error('TURN_ERROR: Turn order has not been initialized.');
    }
    const idx = this._seats.indexOf(this._currentSeat);
    const nextIdx = (idx + 1) % this._seats.length;
    this._currentSeat = this._seats[nextIdx];
    this._turnCount += 1;
    return this._currentSeat;
  }
}
