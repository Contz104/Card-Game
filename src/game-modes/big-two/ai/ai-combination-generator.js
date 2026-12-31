/**
 * BIG TWO CLUB — AI & Engine Legal Combination Generator (ai-combination-generator.js)
 * Generates all valid legal combinations from a single player's hand filtered against
 * the current trick combination and the 3♦ opening play rule.
 */

import { sortCards } from '../cards/card-model.js';

function chooseK(arr, k) {
  const result = [];
  function backtrack(start, path) {
    if (path.length === k) {
      result.push([...path]);
      return;
    }
    for (let i = start; i <= arr.length - (k - path.length); i += 1) {
      path.push(arr[i]);
      backtrack(i + 1, path);
      path.pop();
    }
  }
  if (arr.length >= k) backtrack(0, []);
  return result;
}

export function generateLegalCombinations({
  hand,
  activeCombination = null,
  isOpeningPlay = false,
  openingCardId = '3D',
  combinationValidator,
}) {
  if (!Array.isArray(hand) || hand.length === 0) return [];
  const sorted = sortCards(hand, 'rank');

  const targetSize = activeCombination ? activeCombination.size : null;
  const candidateCardSets = [];

  const byRank = new Map();
  const bySuit = new Map();
  for (const card of sorted) {
    if (!byRank.has(card.rankValue)) byRank.set(card.rankValue, []);
    byRank.get(card.rankValue).push(card);

    if (!bySuit.has(card.suit)) bySuit.set(card.suit, []);
    bySuit.get(card.suit).push(card);
  }

  // 1. Singles
  if (targetSize === null || targetSize === 1) {
    for (const card of sorted) {
      candidateCardSets.push([card]);
    }
  }

  // 2. Pairs
  if (targetSize === null || targetSize === 2) {
    for (const group of byRank.values()) {
      if (group.length >= 2) {
        candidateCardSets.push(...chooseK(group, 2));
      }
    }
  }

  // 3. Three of a Kind
  if (targetSize === null || targetSize === 3) {
    for (const group of byRank.values()) {
      if (group.length >= 3) {
        candidateCardSets.push(...chooseK(group, 3));
      }
    }
  }

  // 4. Five-card combinations (Straights, Flushes, Full Houses, Quads, Straight Flushes)
  if ((targetSize === null || targetSize === 5) && sorted.length >= 5) {
    // 4a. Straights & Straight Flushes (standard ascending runs 3..A -> rankValue 0..11)
    for (let startRank = 0; startRank <= 7; startRank += 1) {
      const groups = [];
      let hasRun = true;
      for (let r = startRank; r < startRank + 5; r += 1) {
        const g = byRank.get(r);
        if (!g || g.length === 0) {
          hasRun = false;
          break;
        }
        groups.push(g);
      }
      if (hasRun) {
        // Limit Cartesian explosion on very rich hands while keeping all distinct top-suit variants
        const combineRun = (idx, acc) => {
          if (idx === 5) {
            candidateCardSets.push([...acc]);
            return;
          }
          for (const card of groups[idx]) {
            acc.push(card);
            combineRun(idx + 1, acc);
            acc.pop();
          }
        };
        combineRun(0, []);
      }
    }

    // 4b. Flushes (same suit, 5 cards)
    for (const suitCards of bySuit.values()) {
      if (suitCards.length >= 5) {
        candidateCardSets.push(...chooseK(suitCards, 5));
      }
    }

    // 4c. Full Houses (triple + pair of different rank)
    const triples = [];
    const pairs = [];
    for (const [rankVal, group] of byRank.entries()) {
      if (group.length >= 3) {
        for (const t of chooseK(group, 3)) triples.push({ rankVal, cards: t });
      }
      if (group.length >= 2) {
        for (const p of chooseK(group, 2)) pairs.push({ rankVal, cards: p });
      }
    }
    for (const t of triples) {
      for (const p of pairs) {
        if (t.rankVal !== p.rankVal) {
          candidateCardSets.push([...t.cards, ...p.cards]);
        }
      }
    }

    // 4d. Four of a Kind (quad + any 1 kicker)
    for (const [rankVal, group] of byRank.entries()) {
      if (group.length === 4) {
        for (const kicker of sorted) {
          if (kicker.rankValue !== rankVal) {
            candidateCardSets.push([...group, kicker]);
          }
        }
      }
    }
  }

  // Deduplicate by canonical sorted card ID key and filter through CombinationValidator
  const uniqueCombos = new Map();
  for (const cards of candidateCardSets) {
    if (isOpeningPlay && !cards.some((c) => c.id === openingCardId)) {
      continue;
    }

    const evalRes = combinationValidator.evaluate(cards);
    if (!evalRes.valid) continue;

    const combo = evalRes.combination;
    if (activeCombination && !combinationValidator.beats(combo, activeCombination)) {
      continue;
    }

    const key = combo.cards.map((c) => c.id).join(',');
    if (!uniqueCombos.has(key)) {
      uniqueCombos.set(key, combo);
    }
  }

  return Array.from(uniqueCombos.values());
}

export class AICombinationGenerator {
  constructor({ combinationValidator, ruleConfig }) {
    this._comboValidator = combinationValidator;
    this._rules = ruleConfig;
  }

  generate(hand, publicState) {
    const activeInfo = publicState?.currentTrick?.currentCombination || null;
    let activeCombo = null;
    if (activeInfo?.cardIds) {
      const res = this._comboValidator.evaluate(activeInfo.cardIds);
      if (res.valid) activeCombo = res.combination;
    }

    return generateLegalCombinations({
      hand,
      activeCombination: activeCombo,
      isOpeningPlay: Boolean(publicState?.currentTrick?.isOpeningPlay),
      openingCardId: this._rules?.get('openingCardId') || '3D',
      combinationValidator: this._comboValidator,
    });
  }
}
