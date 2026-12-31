/**
 * BIG TWO CLUB — Pass Manager (pass-manager.js)
 * Tracks consecutive passes and determines when 3 consecutive passes complete the trick.
 */

export class PassManager {
  constructor({ passesToReset = 3 } = {}) {
    this._passesToReset = passesToReset;
    this._consecutivePasses = 0;
    this._passedSeats = new Set();
  }

  reset() {
    this._consecutivePasses = 0;
    this._passedSeats.clear();
  }

  recordPass(seatNumber) {
    this._consecutivePasses += 1;
    this._passedSeats.add(Number(seatNumber));
    return {
      consecutivePasses: this._consecutivePasses,
      trickCompleted: this._consecutivePasses >= this._passesToReset,
    };
  }

  getConsecutivePasses() {
    return this._consecutivePasses;
  }

  getPassedSeats() {
    return Array.from(this._passedSeats);
  }
}
