/**
 * BIG TWO CLUB — Centralized 52-Card Data Model (card-model.js)
 * Phase 5 Section 2:
 * Official Malaysian Big Two ordering (consistent across Engine, AI, and UI):
 *   RANK: 3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2
 *   SUIT: Diamonds (D) < Clubs (C) < Hearts (H) < Spades (S)
 */

export const RANK_ORDER = Object.freeze(['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2']);
export const SUIT_ORDER = Object.freeze(['D', 'C', 'H', 'S']);

export const SUIT_META = Object.freeze({
  D: Object.freeze({ code: 'D', name: 'Diamonds', symbol: '♦', value: 0, color: 'red', assetRef: 'suitDiamond' }),
  C: Object.freeze({ code: 'C', name: 'Clubs', symbol: '♣', value: 1, color: 'black', assetRef: 'suitClub' }),
  H: Object.freeze({ code: 'H', name: 'Hearts', symbol: '♥', value: 2, color: 'red', assetRef: 'suitHeart' }),
  S: Object.freeze({ code: 'S', name: 'Spades', symbol: '♠', value: 3, color: 'black', assetRef: 'suitSpade' }),
});

export const RANK_DISPLAY_NAMES = Object.freeze({
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  '10': '10',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
  A: 'Ace',
  '2': '2',
});

const CARD_BY_ID = new Map();
const ALL_52_CARDS = [];

for (let sIdx = 0; sIdx < SUIT_ORDER.length; sIdx += 1) {
  const suitCode = SUIT_ORDER[sIdx];
  const suitInfo = SUIT_META[suitCode];
  for (let rIdx = 0; rIdx < RANK_ORDER.length; rIdx += 1) {
    const rank = RANK_ORDER[rIdx];
    const id = `${rank}${suitCode}`;
    const card = Object.freeze({
      id,
      rank,
      suit: suitCode,
      rankValue: rIdx,
      suitValue: sIdx,
      displayName: `${RANK_DISPLAY_NAMES[rank]} of ${suitInfo.name}`,
      shortLabel: `${rank}${suitInfo.symbol}`,
      suitSymbol: suitInfo.symbol,
      suitName: suitInfo.name,
      color: suitInfo.color,
      assetRef: suitInfo.assetRef,
    });
    CARD_BY_ID.set(id, card);
    ALL_52_CARDS.push(card);
  }
}

export const STANDARD_52_CARDS = Object.freeze(ALL_52_CARDS);

export function isValidCardId(cardId) {
  return typeof cardId === 'string' && CARD_BY_ID.has(cardId);
}

export function getCardById(cardId) {
  if (!isValidCardId(cardId)) return null;
  return CARD_BY_ID.get(cardId);
}

export function createCard(rank, suit) {
  const id = `${String(rank).toUpperCase()}${String(suit).toUpperCase()}`;
  const card = CARD_BY_ID.get(id);
  if (!card) {
    throw new Error(`INVALID_CARD: Unsupported card "${rank}${suit}".`);
  }
  return card;
}

export function isValidCard(candidate) {
  if (!candidate || typeof candidate !== 'object') return false;
  const canonical = CARD_BY_ID.get(candidate.id);
  return Boolean(
    canonical &&
    candidate.rank === canonical.rank &&
    candidate.suit === canonical.suit &&
    candidate.rankValue === canonical.rankValue &&
    candidate.suitValue === canonical.suitValue
  );
}

export function resolveCard(cardOrId) {
  if (typeof cardOrId === 'string') return getCardById(cardOrId);
  if (cardOrId && typeof cardOrId === 'object' && isValidCardId(cardOrId.id)) {
    return CARD_BY_ID.get(cardOrId.id);
  }
  return null;
}

export function compareRanks(rankA, rankB) {
  const valA = typeof rankA === 'number' ? rankA : RANK_ORDER.indexOf(String(rankA));
  const valB = typeof rankB === 'number' ? rankB : RANK_ORDER.indexOf(String(rankB));
  return valA - valB;
}

export function compareSuits(suitA, suitB) {
  const valA = typeof suitA === 'number' ? suitA : SUIT_ORDER.indexOf(String(suitA));
  const valB = typeof suitB === 'number' ? suitB : SUIT_ORDER.indexOf(String(suitB));
  return valA - valB;
}

/**
 * Primary Big Two card comparison: rank first, then suit (3♦ lowest, 2♠ highest).
 */
export function compareCards(cardA, cardB) {
  const a = resolveCard(cardA);
  const b = resolveCard(cardB);
  if (!a || !b) throw new Error('INVALID_CARD: Cannot compare invalid card.');
  if (a.rankValue !== b.rankValue) return a.rankValue - b.rankValue;
  return a.suitValue - b.suitValue;
}

/**
 * Sorts an array of cards or card IDs without mutating the input.
 * @param {Array} cards
 * @param {'rank'|'suit'} sortBy
 */
export function sortCards(cards, sortBy = 'rank') {
  const resolved = cards.map((c) => {
    const card = resolveCard(c);
    if (!card) throw new Error(`INVALID_CARD: Cannot sort invalid card "${c}".`);
    return card;
  });

  if (sortBy === 'suit') {
    return resolved.sort((a, b) => (a.suitValue !== b.suitValue ? a.suitValue - b.suitValue : a.rankValue - b.rankValue));
  }
  return resolved.sort(compareCards);
}

export function serializeCard(card) {
  const resolved = resolveCard(card);
  if (!resolved) throw new Error('INVALID_CARD: Cannot serialize invalid card.');
  return resolved.id;
}

export function deserializeCard(cardId) {
  const card = getCardById(cardId);
  if (!card) throw new Error(`INVALID_CARD: Cannot deserialize "${cardId}".`);
  return card;
}

export function serializeHand(cards) {
  return cards.map(serializeCard);
}

export function deserializeHand(cardIds) {
  if (!Array.isArray(cardIds)) throw new Error('INVALID_HAND: Expected array of card IDs.');
  return cardIds.map(deserializeCard);
}
