/**
 * Malaysian Big Two (Dai Di) — Independent Mode Configuration (config.js)
 * Phase 1 configuration metadata only; gameplay engine is intentionally not implemented yet.
 */

export const BIG_TWO_CONFIG = Object.freeze({
  modeId: 'big-two',
  rulesetId: 'malaysian-big-two-default',
  playersRequired: 4,
  deckSize: 52,
  cardsPerPlayer: 13,
  useJokers: false,
  rankOrder: Object.freeze(['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']),
  suitOrder: Object.freeze(['D', 'C', 'H', 'S']),
  openingCard: '3D',
  passesToResetTrick: 3,
});
