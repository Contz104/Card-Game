/**
 * Malaysian Big Two — Turn & Trick Reset Manager (big-two-turn-manager.js)
 * Clockwise 4-player turn order and 3-pass trick reset; full logic in Phase 6.
 */

export function getNextSeatIndex(currentSeat, totalSeats = 4) {
  return (currentSeat + 1) % totalSeats;
}
