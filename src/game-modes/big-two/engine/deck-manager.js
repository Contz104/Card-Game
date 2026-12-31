/**
 * BIG TWO CLUB — Deck Manager (deck-manager.js)
 * Generates and validates the standard 52-card deck (no Jokers).
 */

import { STANDARD_52_CARDS, isValidCard } from '../cards/card-model.js';

export class DeckManager {
  createDeck() {
    return [...STANDARD_52_CARDS];
  }

  validateDeck(deck) {
    if (!Array.isArray(deck) || deck.length !== 52) {
      return { valid: false, error: 'Deck must contain exactly 52 cards.' };
    }
    const seen = new Set();
    for (const card of deck) {
      if (!isValidCard(card)) {
        return { valid: false, error: `Invalid card object found in deck: ${card?.id}` };
      }
      if (seen.has(card.id)) {
        return { valid: false, error: `Duplicate card detected in deck: ${card.id}` };
      }
      seen.add(card.id);
    }
    return { valid: true, error: null };
  }
}
