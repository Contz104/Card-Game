/**
 * Malaysian Big Two — Static Mode Configuration (big-two-config.js)
 * Phase 1 defines configuration metadata only; gameplay engine is built in Phase 6.
 */

export const BIG_TWO_CONFIG = Object.freeze({
  rulesetId: 'malaysian-big-two-standard',
  playersRequired: 4,
  deckSize: 52,
  cardsPerPlayer: 13,
  useJokers: false,
  rankOrder: Object.freeze(['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']),
  suitOrder: Object.freeze(['D', 'C', 'H', 'S']),
  openingCard: '3D',
  passesToResetTrick: 3,
});
