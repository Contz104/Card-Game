/**
 * BIG TWO CLUB — Cosmetic AI Personality Manager (ai-personality-manager.js)
 * Phase 5 Section 6: Shadow, Phantom, Raven, Eclipse, Specter, Viper.
 * Personalities are purely cosmetic and never bypass game rules or access hidden hands.
 */

export const AI_PERSONALITIES = Object.freeze([
  Object.freeze({ id: 'Shadow', name: 'Shadow', title: 'Quiet Tactician', accent: '#7137A8' }),
  Object.freeze({ id: 'Phantom', name: 'Phantom', title: 'Elusive Player', accent: '#9857D8' }),
  Object.freeze({ id: 'Raven', name: 'Raven', title: 'Midnight Watcher', accent: '#D6AD55' }),
  Object.freeze({ id: 'Eclipse', name: 'Eclipse', title: 'Balanced Challenger', accent: '#F1D48A' }),
  Object.freeze({ id: 'Specter', name: 'Specter', title: 'Calculated Spirit', accent: '#85818C' }),
  Object.freeze({ id: 'Viper', name: 'Viper', title: 'Sharp Finisher', accent: '#D65B5B' }),
]);

export class AIPersonalityManager {
  listPersonalities() {
    return [...AI_PERSONALITIES];
  }

  getPersonality(idOrName) {
    const key = String(idOrName || '').toLowerCase();
    return AI_PERSONALITIES.find((p) => p.id.toLowerCase() === key) || AI_PERSONALITIES[0];
  }

  pickDistinct(count = 3, excludeNames = []) {
    const excluded = new Set(excludeNames.map((n) => String(n).toLowerCase()));
    const pool = AI_PERSONALITIES.filter((p) => !excluded.has(p.name.toLowerCase()));
    return pool.slice(0, count);
  }
}
