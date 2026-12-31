/**
 * Malaysian Big Two — Combination Comparison Module (big-two-comparison.js)
 * Deterministic comparison policy interface; full implementation in Phase 6.
 */

import { DEFAULT_BIG_TWO_RULESET } from '../../config/game-config.js';

export function getComparisonPolicy(ruleset = DEFAULT_BIG_TWO_RULESET) {
  return ruleset.comparisonPolicy;
}
