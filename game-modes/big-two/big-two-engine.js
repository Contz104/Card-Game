/**
 * Malaysian Big Two — Game Mode Engine & Registry Descriptor (big-two-engine.js)
 * Keeps game logic completely independent from website UI (Master GDD Rule 6).
 */

import { createBigTwoRuleset } from './big-two-rules.js';
import { createInitialPublicMatchState } from './big-two-state.js';
import { createBigTwoUI } from './big-two-ui.js';

export class BigTwoEngine {
  constructor(rulesetOverrides = {}) {
    this.ruleset = createBigTwoRuleset(rulesetOverrides);
    this.state = createInitialPublicMatchState();
  }

  getRuleset() {
    return this.ruleset;
  }

  getPublicState() {
    return structuredClone(this.state);
  }
}

export const MALAYSIAN_BIG_TWO_MODE = Object.freeze({
  id: 'malaysian-big-two',
  name: 'Malaysian Big Two (Dai Di)',
  shortName: 'Malaysian Big Two',
  status: 'available',
  players: { min: 4, max: 4 },
  cardsPerPlayer: 13,
  description:
    'Classic 4-player Malaysian Big Two. Lowest card 3♦ opens; highest single card is 2♠. First player to shed all 13 cards wins.',
  ruleset: createBigTwoRuleset(),
  createEngine: (overrides) => new BigTwoEngine(overrides),
  createUI: (options) => createBigTwoUI(options),
});
