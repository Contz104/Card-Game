/**
 * BIG TWO CLUB — AI Move Evaluator (ai-move-evaluator.js)
 * Scores each legal move using ONLY the AI's own hand analysis + permitted public game state.
 */

export class AIMoveEvaluator {
  /**
   * Computes a heuristic utility score for playing `combo` (higher is better).
   */
  scoreMove({ combo, handAnalysis, publicState, difficultyProfile, selfSeat }) {
    const isLeading = !publicState?.currentTrick?.currentCombination;
    const remainingAfterPlay = handAnalysis.totalCards - combo.size;

    // Immediate win is ALWAYS top priority!
    if (remainingAfterPlay === 0) {
      return 10_000;
    }

    // Check public remaining card counts of opponents (strictly public info!)
    const opponentCounts = (publicState?.players || [])
      .filter((p) => p.seatNumber !== selfSeat)
      .map((p) => p.remainingCards);
    const minOpponentCards = opponentCounts.length > 0 ? Math.min(...opponentCounts) : 13;
    const opponentDanger = minOpponentCards <= 3 ? (4 - minOpponentCards) * 12 * difficultyProfile.opponentPressureWeight : 0;

    let score = 0;

    // 1. Shedding more cards at once is generally efficient (especially 5-card combos when leading)
    score += combo.size * (isLeading ? 11 : 6);

    // 2. Prefer spending lower ranks first to conserve high control cards (A, 2)
    const avgRank = combo.cards.reduce((sum, c) => sum + c.rankValue, 0) / combo.size;
    score -= avgRank * (2.6 * difficultyProfile.conserveHighCardWeight);

    // Extra penalty for burning 2s early unless opponent is dangerously close to winning
    const twosSpent = combo.cards.filter((c) => c.rankValue === 12).length;
    if (twosSpent > 0 && remainingAfterPlay > 2) {
      score -= twosSpent * (16 * difficultyProfile.conserveHighCardWeight) - opponentDanger;
    }

    // 3. Avoid breaking pairs/triples/quads when playing a single (important for Normal & Hard)
    if (combo.size === 1) {
      const rankGroupSize = handAnalysis.byRank.get(combo.cards[0].rankValue)?.length || 1;
      if (rankGroupSize >= 2) {
        score -= (rankGroupSize - 1) * 10 * difficultyProfile.comboPreservationWeight;
      }
    } else if (combo.size === 2) {
      const rankGroupSize = handAnalysis.byRank.get(combo.cards[0].rankValue)?.length || 2;
      if (rankGroupSize === 3) {
        score -= 7 * difficultyProfile.comboPreservationWeight;
      }
    }

    // 4. When opponent is down to 1-2 cards, reward playing strong blockers to seize the lead!
    if (!isLeading && minOpponentCards <= 2) {
      score += avgRank * 1.4 * difficultyProfile.opponentPressureWeight + opponentDanger;
    }

    // 5. Small tie-breaker favoring lower suit spend
    score -= combo.primarySuitValue * 0.25;

    return score;
  }

  /**
   * Determines whether passing is strategically better than the best available play.
   */
  shouldPass({ bestScore, bestCombo, canPass, handAnalysis, publicState, difficultyProfile, selfSeat }) {
    if (!canPass) return false;
    if (!bestCombo) return true;

    // Never pass if we can win right now!
    if (handAnalysis.totalCards - bestCombo.size === 0) return false;

    const opponentCounts = (publicState?.players || [])
      .filter((p) => p.seatNumber !== selfSeat)
      .map((p) => p.remainingCards);
    const minOpponentCards = opponentCounts.length > 0 ? Math.min(...opponentCounts) : 13;

    // Never pass on Hard/Normal if an opponent has only 1–2 cards left and we can beat them
    if (minOpponentCards <= 2 && difficultyProfile.id !== 'EASY') {
      return false;
    }

    // Pass if the best legal move would be very wasteful (e.g., burning 2♠ early on a low trick)
    return bestScore < -difficultyProfile.passThreshold;
  }
}
