/**
 * Malaysian Big Two — Card Combinations Module (big-two-combinations.js)
 * Defines canonical combination categories; full evaluation implemented in Phase 6.
 */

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

export const VALID_COMBINATION_SIZES = Object.freeze([1, 2, 3, 5]);
