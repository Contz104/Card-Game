/**
 * Malaysian Big Two (Dai Di) — Game Mode Registry Descriptor (index.js)
 * Registered as planned in Phase 1; gameplay engine & table UI belong to later phases.
 */

import { GAME_MODE_STATUS } from '../registry/game-mode-interface.js';
import { BIG_TWO_CONFIG } from './config.js';

let initializedState = null;

export const MALAYSIAN_BIG_TWO_MODE = Object.freeze({
  id: 'big-two',
  name: 'Malaysian Big Two (Dai Di)',
  description:
    'Challenge friends or Easy, Normal, and Hard AI opponents in classic 4-player Malaysian Big Two. Play legal combinations, beat the table, and be the first to empty all 13 cards.',
  minPlayers: 4,
  maxPlayers: 4,
  status: GAME_MODE_STATUS.AVAILABLE,
  config: BIG_TWO_CONFIG,
  async init(context = {}) {
    initializedState = {
      modeId: 'big-two',
      engineImplemented: true,
      initializedAt: Date.now(),
      contextKeys: Object.keys(context),
    };
    return initializedState;
  },
  async cleanup() {
    initializedState = null;
  },
});
