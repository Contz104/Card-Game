/**
 * BIG TWO CLUB — AI Strategy Manager (ai-strategy-manager.js)
 * Applies EASY, NORMAL, and HARD strategic selection over scored legal moves.
 */

export class AIStrategyManager {
  constructor({ moveEvaluator, randomProvider = () => Math.random() } = {}) {
    this._evaluator = moveEvaluator;
    this._rand = randomProvider;
  }

  selectAction({ legalMoves, canPass, handAnalysis, publicState, difficultyProfile, selfSeat }) {
    if (!legalMoves || legalMoves.length === 0) {
      if (canPass) return { action: 'pass', cardIds: [] };
      throw new Error('AI_STRATEGY_ERROR: No legal moves available and passing is prohibited.');
    }

    const scored = legalMoves
      .map((combo) => ({
        combo,
        score: this._evaluator.scoreMove({
          combo,
          handAnalysis,
          publicState,
          difficultyProfile,
          selfSeat,
        }),
      }))
      .sort((a, b) => b.score - a.score);

    const best = scored[0];

    // Strategic passing evaluation
    if (
      this._evaluator.shouldPass({
        bestScore: best.score,
        bestCombo: best.combo,
        canPass,
        handAnalysis,
        publicState,
        difficultyProfile,
        selfSeat,
      })
    ) {
      return { action: 'pass', cardIds: [] };
    }

    // EASY/NORMAL occasionally pick a slightly suboptimal legal move (never illegal, never skips winning move)
    const isWinningMove = handAnalysis.totalCards - best.combo.size === 0;
    if (!isWinningMove && scored.length > 1 && difficultyProfile.suboptimalChance > 0) {
      if (this._rand() < difficultyProfile.suboptimalChance) {
        const poolSize = Math.min(scored.length, difficultyProfile.id === 'EASY' ? 4 : 2);
        const pickIndex = Math.floor(this._rand() * poolSize);
        const chosen = scored[pickIndex].combo;
        return { action: 'play', cardIds: chosen.cards.map((c) => c.id), combinationType: chosen.type };
      }
    }

    return { action: 'play', cardIds: best.combo.cards.map((c) => c.id), combinationType: best.combo.type };
  }
}
