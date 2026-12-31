/**
 * BIG TWO CLUB — AI Hand Analyzer (ai-hand-analyzer.js)
 * Inspects ONLY the AI player's own private hand (zero access to opponents' cards).
 */

import { sortCards } from '../cards/card-model.js';

export class AIHandAnalyzer {
  analyze(hand) {
    const sorted = sortCards(hand, 'rank');
    const byRank = new Map();
    const bySuit = new Map();

    for (const card of sorted) {
      if (!byRank.has(card.rankValue)) byRank.set(card.rankValue, []);
      byRank.get(card.rankValue).push(card);

      if (!bySuit.has(card.suit)) bySuit.set(card.suit, []);
      bySuit.get(card.suit).push(card);
    }

    let pairsCount = 0;
    let triplesCount = 0;
    let quadsCount = 0;
    let singletonsCount = 0;
    const highControlCards = [];

    for (const cards of byRank.values()) {
      if (cards.length === 1) singletonsCount += 1;
      else if (cards.length === 2) pairsCount += 1;
      else if (cards.length === 3) triplesCount += 1;
      else if (cards.length === 4) quadsCount += 1;
    }

    for (const card of sorted) {
      // Aces (11) and Twos (12) are primary Big Two control cards
      if (card.rankValue >= 11) {
        highControlCards.push(card);
      }
    }

    return {
      totalCards: sorted.length,
      sorted,
      byRank,
      bySuit,
      singletonsCount,
      pairsCount,
      triplesCount,
      quadsCount,
      highControlCards,
      hasTwoOfSpades: sorted.some((c) => c.id === '2S'),
    };
  }
}
