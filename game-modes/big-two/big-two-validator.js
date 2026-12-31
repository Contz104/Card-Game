/**
 * Malaysian Big Two — Move Validator Module (big-two-validator.js)
 * Rejects invalid card counts, duplicates, unowned cards, and illegal plays.
 * Full rules validation implemented in Phase 6.
 */

import { VALID_COMBINATION_SIZES } from './big-two-combinations.js';

export function hasSupportedCardCount(cards) {
  return Array.isArray(cards) && VALID_COMBINATION_SIZES.includes(cards.length);
}
