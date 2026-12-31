/**
 * BIG TWO CLUB — Malaysian Big Two Combination Validator & Comparator (combination-validator.js)
 * Phase 5 Section 4:
 * Supports Single, Pair, Three of a Kind, and 5-Card hierarchy:
 *   Straight < Flush < Full House < Four of a Kind < Straight Flush
 * Strictly follows centralized RuleConfiguration (Master GDD Sections 10 & 11).
 */

import { compareCards, resolveCard, sortCards } from '../cards/card-model.js';
import { RuleConfiguration } from './rule-configuration.js';

export const COMBINATION_TYPES = Object.freeze({
  SINGLE: 'single',
  PAIR: 'pair',
  THREE_OF_A_KIND: 'three_of_a_kind',
  STRAIGHT: 'straight',
  FLUSH: 'flush',
  FULL_HOUSE: 'full_house',
  FOUR_OF_A_KIND: 'four_of_a_kind',
  STRAIGHT_FLUSH: 'straight_flush',
});

export const VALID_COMBO_SIZES = Object.freeze([1, 2, 3, 5]);

export class CombinationValidator {
  constructor({ ruleConfig = new RuleConfiguration() } = {}) {
    this._rules = ruleConfig;
  }

  /**
   * Resolves, deduplicates, and classifies a candidate play.
   */
  evaluate(cardsOrIds) {
    if (!Array.isArray(cardsOrIds) || !VALID_COMBO_SIZES.includes(cardsOrIds.length)) {
      return { valid: false, error: 'Play must contain 1, 2, 3, or 5 cards.', combination: null };
    }

    const seen = new Set();
    const resolved = [];
    for (const item of cardsOrIds) {
      const card = resolveCard(item);
      if (!card) {
        return { valid: false, error: `Invalid card "${item}".`, combination: null };
      }
      if (seen.has(card.id)) {
        return { valid: false, error: `Duplicate card "${card.id}" is not allowed.`, combination: null };
      }
      seen.add(card.id);
      resolved.push(card);
    }

    const sorted = sortCards(resolved, 'rank');
    const len = sorted.length;

    if (len === 1) {
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.SINGLE,
          size: 1,
          cards: sorted,
          primaryRankValue: sorted[0].rankValue,
          primarySuitValue: sorted[0].suitValue,
          highCard: sorted[0],
        },
      };
    }

    if (len === 2) {
      if (sorted[0].rankValue !== sorted[1].rankValue) {
        return { valid: false, error: 'Pair must contain two cards of the same rank.', combination: null };
      }
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.PAIR,
          size: 2,
          cards: sorted,
          primaryRankValue: sorted[1].rankValue,
          primarySuitValue: sorted[1].suitValue, // sorted ascending -> index 1 has highest suit
          highCard: sorted[1],
        },
      };
    }

    if (len === 3) {
      if (sorted[0].rankValue !== sorted[1].rankValue || sorted[1].rankValue !== sorted[2].rankValue) {
        return { valid: false, error: 'Three of a Kind must contain three cards of the same rank.', combination: null };
      }
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.THREE_OF_A_KIND,
          size: 3,
          cards: sorted,
          primaryRankValue: sorted[2].rankValue,
          primarySuitValue: sorted[2].suitValue,
          highCard: sorted[2],
        },
      };
    }

    // 5-card combinations
    return this._evaluateFiveCard(sorted);
  }

  _evaluateFiveCard(sorted) {
    const rankCounts = new Map();
    for (const card of sorted) {
      rankCounts.set(card.rankValue, (rankCounts.get(card.rankValue) || 0) + 1);
    }

    const isFlush = sorted.every((c) => c.suit === sorted[0].suit);
    const straightInfo = this._detectStraight(sorted);

    // 1. Straight Flush
    if (isFlush && straightInfo.isStraight) {
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.STRAIGHT_FLUSH,
          size: 5,
          cards: sorted,
          categoryRank: this._rules.getFiveCardCategoryRank(COMBINATION_TYPES.STRAIGHT_FLUSH),
          primaryRankValue: straightInfo.highCard.rankValue,
          primarySuitValue: straightInfo.highCard.suitValue,
          highCard: straightInfo.highCard,
        },
      };
    }

    // 2. Four of a Kind (4 + 1)
    const countEntries = Array.from(rankCounts.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    if (countEntries[0][1] === 4) {
      const quadRank = countEntries[0][0];
      const quadCards = sorted.filter((c) => c.rankValue === quadRank);
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.FOUR_OF_A_KIND,
          size: 5,
          cards: sorted,
          categoryRank: this._rules.getFiveCardCategoryRank(COMBINATION_TYPES.FOUR_OF_A_KIND),
          primaryRankValue: quadRank,
          primarySuitValue: quadCards[quadCards.length - 1].suitValue,
          highCard: quadCards[quadCards.length - 1],
        },
      };
    }

    // 3. Full House (3 + 2)
    if (countEntries[0][1] === 3 && countEntries[1]?.[1] === 2) {
      const tripleRank = countEntries[0][0];
      const tripleCards = sorted.filter((c) => c.rankValue === tripleRank);
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.FULL_HOUSE,
          size: 5,
          cards: sorted,
          categoryRank: this._rules.getFiveCardCategoryRank(COMBINATION_TYPES.FULL_HOUSE),
          primaryRankValue: tripleRank,
          primarySuitValue: tripleCards[tripleCards.length - 1].suitValue,
          highCard: tripleCards[tripleCards.length - 1],
        },
      };
    }

    // 4. Flush
    if (isFlush) {
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.FLUSH,
          size: 5,
          cards: sorted,
          categoryRank: this._rules.getFiveCardCategoryRank(COMBINATION_TYPES.FLUSH),
          primaryRankValue: sorted[4].rankValue,
          primarySuitValue: sorted[4].suitValue,
          highCard: sorted[4],
        },
      };
    }

    // 5. Straight
    if (straightInfo.isStraight) {
      return {
        valid: true,
        error: null,
        combination: {
          type: COMBINATION_TYPES.STRAIGHT,
          size: 5,
          cards: sorted,
          categoryRank: this._rules.getFiveCardCategoryRank(COMBINATION_TYPES.STRAIGHT),
          primaryRankValue: straightInfo.highCard.rankValue,
          primarySuitValue: straightInfo.highCard.suitValue,
          highCard: straightInfo.highCard,
        },
      };
    }

    return { valid: false, error: 'Five cards do not form a valid Big Two combination.', combination: null };
  }

  _detectStraight(sorted) {
    // Standard consecutive ascending ranks from 3..A (rankValue 0..11; 2 is rankValue 12 and does not extend A)
    let isStandardConsecutive = true;
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i].rankValue !== sorted[i - 1].rankValue + 1) {
        isStandardConsecutive = false;
        break;
      }
    }

    // Under default GDD rules, standard straights run 3-4-5-6-7 through 10-J-Q-K-A (max rankValue 11 = Ace)
    if (isStandardConsecutive && sorted[4].rankValue <= 11) {
      return { isStraight: true, highCard: sorted[4] };
    }

    // Configurable Malaysian house-rule straight variations (disabled by default in RuleConfiguration)
    const ranksKey = sorted.map((c) => c.rank).join(',');
    if (this._rules.get('allowA2345Straight') && ranksKey === '3,4,5,A,2') {
      const fiveCard = sorted.find((c) => c.rank === '5');
      return { isStraight: true, highCard: fiveCard };
    }
    if (this._rules.get('allow23456Straight') && ranksKey === '3,4,5,6,2') {
      const sixCard = sorted.find((c) => c.rank === '6');
      return { isStraight: true, highCard: sixCard };
    }

    return { isStraight: false, highCard: null };
  }

  /**
   * Returns > 0 if `challenger` beats `previous`, < 0 if weaker, 0 if identical.
   * Throws if combination sizes differ.
   */
  compare(challenger, previous) {
    if (!challenger || !previous) {
      throw new Error('COMPARE_ERROR: Both combinations are required.');
    }
    if (challenger.size !== previous.size) {
      throw new Error('COMPARE_ERROR: Combinations must have the same card count.');
    }

    if (challenger.size === 1) {
      return compareCards(challenger.highCard, previous.highCard);
    }

    if (challenger.size === 2) {
      if (challenger.primaryRankValue !== previous.primaryRankValue) {
        return challenger.primaryRankValue - previous.primaryRankValue;
      }
      return challenger.primarySuitValue - previous.primarySuitValue;
    }

    if (challenger.size === 3) {
      return challenger.primaryRankValue - previous.primaryRankValue;
    }

    // 5-card comparison: category hierarchy first
    if (challenger.categoryRank !== previous.categoryRank) {
      return challenger.categoryRank - previous.categoryRank;
    }

    if (challenger.type === COMBINATION_TYPES.FLUSH) {
      if (this._rules.get('flushCompareSuitFirst')) {
        if (challenger.primarySuitValue !== previous.primarySuitValue) {
          return challenger.primarySuitValue - previous.primarySuitValue;
        }
      }
      for (let i = 4; i >= 0; i -= 1) {
        if (challenger.cards[i].rankValue !== previous.cards[i].rankValue) {
          return challenger.cards[i].rankValue - previous.cards[i].rankValue;
        }
      }
      return challenger.primarySuitValue - previous.primarySuitValue;
    }

    if (challenger.type === COMBINATION_TYPES.FULL_HOUSE || challenger.type === COMBINATION_TYPES.FOUR_OF_A_KIND) {
      return challenger.primaryRankValue - previous.primaryRankValue;
    }

    // Straight & Straight Flush: highest rank first, then suit of highest card
    if (challenger.primaryRankValue !== previous.primaryRankValue) {
      return challenger.primaryRankValue - previous.primaryRankValue;
    }
    return challenger.primarySuitValue - previous.primarySuitValue;
  }

  beats(challenger, previous) {
    if (!previous) return true;
    if (challenger.size !== previous.size) return false;
    return this.compare(challenger, previous) > 0;
  }
}
