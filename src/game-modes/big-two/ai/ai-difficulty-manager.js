/**
 * BIG TWO CLUB — AI Difficulty Manager (ai-difficulty-manager.js)
 * Phase 5 Section 6: EASY, NORMAL, and HARD difficulty profiles.
 */

export const AI_DIFFICULTIES = Object.freeze({
  EASY: 'EASY',
  NORMAL: 'NORMAL',
  HARD: 'HARD',
});

const DIFFICULTY_PROFILES = Object.freeze({
  [AI_DIFFICULTIES.EASY]: Object.freeze({
    id: AI_DIFFICULTIES.EASY,
    label: 'Easy',
    description: 'Basic legal move selection with straightforward plays and occasional inefficient choices.',
    suboptimalChance: 0.35,
    conserveHighCardWeight: 0.4,
    comboPreservationWeight: 0.2,
    passThreshold: 22,
    opponentPressureWeight: 0.1,
  }),
  [AI_DIFFICULTIES.NORMAL]: Object.freeze({
    id: AI_DIFFICULTIES.NORMAL,
    label: 'Normal',
    description: 'Evaluates available combinations, conserves strong cards, and passes tactically.',
    suboptimalChance: 0.08,
    conserveHighCardWeight: 1.2,
    comboPreservationWeight: 1.0,
    passThreshold: 14,
    opponentPressureWeight: 0.9,
  }),
  [AI_DIFFICULTIES.HARD]: Object.freeze({
    id: AI_DIFFICULTIES.HARD,
    label: 'Hard',
    description: 'Analyzes hand structure, public remaining counts, and strategic passing/leading to finish efficiently.',
    suboptimalChance: 0.0,
    conserveHighCardWeight: 1.8,
    comboPreservationWeight: 1.9,
    passThreshold: 10,
    opponentPressureWeight: 2.2,
  }),
});

export class AIDifficultyManager {
  normalize(difficulty) {
    const upper = String(difficulty || AI_DIFFICULTIES.NORMAL).toUpperCase();
    return upper in DIFFICULTY_PROFILES ? upper : AI_DIFFICULTIES.NORMAL;
  }

  getProfile(difficulty) {
    return DIFFICULTY_PROFILES[this.normalize(difficulty)];
  }

  listDifficulties() {
    return Object.values(DIFFICULTY_PROFILES);
  }
}
