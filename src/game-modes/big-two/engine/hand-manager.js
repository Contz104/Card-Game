/**
 * BIG TWO CLUB — Private Hand Manager (hand-manager.js)
 * Maintains per-seat private hands and produces strictly sanitized public card counts.
 */

import { resolveCard, sortCards } from '../cards/card-model.js';

export class HandManager {
  constructor() {
    this._hands = new Map(); // seatNumber -> Card[]
  }

  setHands(handsBySeat) {
    this._hands.clear();
    for (const [seatKey, cards] of Object.entries(handsBySeat)) {
      const seat = Number(seatKey);
      this._hands.set(seat, sortCards(cards, 'rank'));
    }
  }

  getHand(seatNumber) {
    const hand = this._hands.get(Number(seatNumber));
    return hand ? [...hand] : [];
  }

  getCardIds(seatNumber) {
    return this.getHand(seatNumber).map((c) => c.id);
  }

  hasCards(seatNumber, cardsOrIds) {
    if (!Array.isArray(cardsOrIds) || cardsOrIds.length === 0) return false;
    const owned = new Set(this.getCardIds(seatNumber));
    const seen = new Set();
    for (const item of cardsOrIds) {
      const card = resolveCard(item);
      if (!card || !owned.has(card.id) || seen.has(card.id)) return false;
      seen.add(card.id);
    }
    return true;
  }

  removeCards(seatNumber, cardsOrIds) {
    const seat = Number(seatNumber);
    if (!this.hasCards(seat, cardsOrIds)) {
      throw new Error(`HAND_OWNERSHIP_ERROR: Seat ${seat} does not own all specified cards.`);
    }
    const toRemove = new Set(cardsOrIds.map((c) => resolveCard(c).id));
    const remaining = this.getHand(seat).filter((c) => !toRemove.has(c.id));
    this._hands.set(seat, remaining);
    return [...remaining];
  }

  getCardCount(seatNumber) {
    return this._hands.get(Number(seatNumber))?.length ?? 0;
  }

  /**
   * Publicly safe remaining card counts per seat (NEVER reveals card identities).
   */
  getPublicCardCounts() {
    const counts = {};
    for (const [seat, hand] of this._hands.entries()) {
      counts[seat] = hand.length;
    }
    return counts;
  }
}
