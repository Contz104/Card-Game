/**
 * BIG TWO CLUB — AI Player Entity (ai-player.js)
 * Represents an AI-occupied seat clearly tagged as `isAI: true`.
 */

import { AIDifficultyManager } from './ai-difficulty-manager.js';
import { AIPersonalityManager } from './ai-personality-manager.js';

const difficultyMgr = new AIDifficultyManager();
const personalityMgr = new AIPersonalityManager();

export class AIPlayer {
  constructor({ seatNumber, difficulty = 'NORMAL', personality = 'Shadow', sessionId = null } = {}) {
    const normDifficulty = difficultyMgr.normalize(difficulty);
    const persona = personalityMgr.getPersonality(personality);

    this.seatNumber = Number(seatNumber);
    this.isAI = true;
    this.aiDifficulty = normDifficulty;
    this.aiPersonality = persona.name;
    this.personalityTitle = persona.title;
    this.accentColor = persona.accent;
    this.playerName = `${persona.name} (AI)`;
    this.sessionId = sessionId || `ai_${persona.id.toLowerCase()}_seat_${this.seatNumber}`;
  }

  toPlayerConfig() {
    return {
      seatNumber: this.seatNumber,
      sessionId: this.sessionId,
      playerName: this.playerName,
      isAI: true,
      aiDifficulty: this.aiDifficulty,
      aiPersonality: this.aiPersonality,
    };
  }
}

export function createAIOpponents({ count = 3, difficulty = 'NORMAL', startSeat = 2, excludePersonalities = [] } = {}) {
  const safeCount = Math.max(0, Math.min(3, Number(count)));
  const personas = personalityMgr.pickDistinct(safeCount, excludePersonalities);
  const opponents = [];
  for (let i = 0; i < safeCount; i += 1) {
    opponents.push(
      new AIPlayer({
        seatNumber: startSeat + i,
        difficulty,
        personality: personas[i]?.name || 'Shadow',
      })
    );
  }
  return opponents;
}
