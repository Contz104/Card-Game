/**
 * BIG TWO CLUB — Deal Manager (deal-manager.js)
 * Deals 13 unique cards to each of 4 seats (52 cards total) and identifies the 3♦ opener.
 */

import { sortCards } from '../cards/card-model.js';

export class DealManager {
  constructor({ ruleConfig } = {}) {
    this._rules = ruleConfig;
  }

  deal(shuffledDeck, { seats = [1, 2, 3, 4], sortDealtHands = true } = {}) {
    const playerCount = this._rules?.get('playerCount') ?? 4;
    const cardsPerPlayer = this._rules?.get('cardsPerPlayer') ?? 13;
    const openingCardId = this._rules?.get('openingCardId') ?? '3D';

    if (!Array.isArray(shuffledDeck) || shuffledDeck.length !== playerCount * cardsPerPlayer) {
      throw new Error(`DEAL_ERROR: Deck must contain exactly ${playerCount * cardsPerPlayer} cards.`);
    }
    if (!Array.isArray(seats) || seats.length !== playerCount) {
      throw new Error(`DEAL_ERROR: Exactly ${playerCount} seats are required.`);
    }

    const hands = {};
    for (const seat of seats) {
      hands[seat] = [];
    }

    const seenIds = new Set();
    let openerSeat = null;

    for (let i = 0; i < shuffledDeck.length; i += 1) {
      const card = shuffledDeck[i];
      if (!card || seenIds.has(card.id)) {
        throw new Error(`DEAL_ERROR: Duplicate or invalid card detected during deal (${card?.id}).`);
      }
      seenIds.add(card.id);

      const targetSeat = seats[i % playerCount];
      hands[targetSeat].push(card);
      if (card.id === openingCardId) {
        openerSeat = targetSeat;
      }
    }

    if (openerSeat === null) {
      throw new Error(`DEAL_ERROR: Opening card "${openingCardId}" was not found in dealt deck.`);
    }

    if (sortDealtHands) {
      for (const seat of seats) {
        hands[seat] = sortCards(hands[seat], 'rank');
      }
    }

    return { hands, openerSeat };
  }
}
