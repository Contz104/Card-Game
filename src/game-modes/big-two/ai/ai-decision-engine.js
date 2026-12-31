/**
 * BIG TWO CLUB — AI Decision Engine (ai-decision-engine.js)
 * Orchestrates Hand Analysis -> Legal Combination Generation -> Strategy Selection.
 * Strictly isolated: receives ONLY the AI's own private hand + permitted publicState.
 */

import { AIHandAnalyzer } from './ai-hand-analyzer.js';
import { AICombinationGenerator } from './ai-combination-generator.js';
import { AIMoveEvaluator } from './ai-move-evaluator.js';
import { AIStrategyManager } from './ai-strategy-manager.js';
import { AIDifficultyManager } from './ai-difficulty-manager.js';

export class AIDecisionEngine {
  constructor({ combinationValidator, ruleConfig, randomProvider = undefined } = {}) {
    this.handAnalyzer = new AIHandAnalyzer();
    this.combinationGenerator = new AICombinationGenerator({ combinationValidator, ruleConfig });
    this.moveEvaluator = new AIMoveEvaluator();
    this.strategyManager = new AIStrategyManager({
      moveEvaluator: this.moveEvaluator,
      ...(randomProvider ? { randomProvider } : {}),
    });
    this.difficultyManager = new AIDifficultyManager();
  }

  /**
   * Computes a legal action for an AI seat using ONLY its own hand and public game state.
   */
  decide({ ownHand, publicState, canPass, difficulty = 'NORMAL', selfSeat }) {
    const difficultyProfile = this.difficultyManager.getProfile(difficulty);
    const handAnalysis = this.handAnalyzer.analyze(ownHand);
    const legalMoves = this.combinationGenerator.generate(ownHand, publicState);

    return this.strategyManager.selectAction({
      legalMoves,
      canPass,
      handAnalysis,
      publicState,
      difficultyProfile,
      selfSeat,
    });
  }
}
