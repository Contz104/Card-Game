/**
 * BIG TWO CLUB — Centralized Rule Configuration (rule-configuration.js)
 * Phase 5 Sections 3 & 4:
 * Preserves the official Malaysian Big Two GDD ruleset and isolates configurable
 * Malaysian house-rule variations in one place.
 */

export const FIVE_CARD_HIERARCHY = Object.freeze([
  'straight',
  'flush',
  'full_house',
  'four_of_a_kind',
  'straight_flush',
]);

export const DEFAULT_RULE_CONFIGURATION = Object.freeze({
  rulesetId: 'big-two-club-malaysian-default',
  playerCount: 4,
  deckSize: 52,
  cardsPerPlayer: 13,
  useJokers: false,
  openingCardId: '3D',
  requireOpeningCardOnFirstPlay: true,
  allowPassOnLead: false,
  passesToResetTrick: 3,
  fiveCardHierarchy: FIVE_CARD_HIERARCHY,

  // Documented Malaysian Big Two comparison policies (configurable for future house rules)
  flushCompareSuitFirst: true,      // GDD Default: Flush compares suit first, then ranks high->low
  straightTieBreakByHighCardSuit: true,
  allowA2345Straight: false,        // Standard GDD straight sequences: 3-4-5-6-7 up to 10-J-Q-K-A
  allow23456Straight: false,        // Optional house rule, disabled by default
});

export class RuleConfiguration {
  constructor(overrides = {}) {
    this._rules = Object.freeze({
      ...DEFAULT_RULE_CONFIGURATION,
      ...overrides,
    });
  }

  getAll() {
    return this._rules;
  }

  get(key) {
    return this._rules[key];
  }

  getFiveCardCategoryRank(type) {
    return this._rules.fiveCardHierarchy.indexOf(type);
  }
}
