/**
 * Malaysian Big Two — Rules Specification Metadata (big-two-rules-spec.js)
 * Provides structured reference data for the Help/Rules screen without implementing gameplay logic.
 */

import { BIG_TWO_CONFIG } from '../config/big-two-config.js';

export const BIG_TWO_RULES_SPEC = Object.freeze({
  title: 'Malaysian Big Two (Dai Di)',
  playerCount: BIG_TWO_CONFIG.playersRequired,
  cardsPerPlayer: BIG_TWO_CONFIG.cardsPerPlayer,
  rankOrderDisplay: BIG_TWO_CONFIG.rankOrder.join(' < '),
  suitOrderDisplay: '♦ Diamonds < ♣ Clubs < ♥ Hearts < ♠ Spades',
  openingRule: 'Holder of 3♦ leads the opening play, which must include 3♦.',
  combinations: Object.freeze([
    'Single (1 card)',
    'Pair (2 equal ranks)',
    'Three of a Kind (3 equal ranks)',
    'Five-Card Hierarchy: Straight < Flush < Full House < Four of a Kind < Straight Flush',
  ]),
});
