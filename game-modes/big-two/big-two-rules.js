/**
 * Malaysian Big Two — Ruleset & Card Ranking Definitions (big-two-rules.js)
 * Pure JS module (UI-independent, shared by frontend and authoritative backend).
 */

import { DEFAULT_BIG_TWO_RULESET } from '../../config/game-config.js';

export const SUIT_SYMBOLS = Object.freeze({
  D: '♦',
  C: '♣',
  H: '♥',
  S: '♠',
});

export const SUIT_NAMES = Object.freeze({
  D: 'Diamonds',
  C: 'Clubs',
  H: 'Hearts',
  S: 'Spades',
});

export function createBigTwoRuleset(overrides = {}) {
  return Object.freeze({
    ...DEFAULT_BIG_TWO_RULESET,
    ...overrides,
    comparisonPolicy: Object.freeze({
      ...DEFAULT_BIG_TWO_RULESET.comparisonPolicy,
      ...(overrides.comparisonPolicy || {}),
    }),
  });
}

export function getRankValue(rank, ruleset = DEFAULT_BIG_TWO_RULESET) {
  return ruleset.rankOrder.indexOf(rank);
}

export function getSuitValue(suit, ruleset = DEFAULT_BIG_TWO_RULESET) {
  return ruleset.suitOrder.indexOf(suit);
}
