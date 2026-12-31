/**
 * Malaysian Big Two — Game Mode Registration Entry (src/game-modes/big-two/index.js)
 *
 * Registered as Planned / In Development in Phase 1 (Section 4).
 */

import { GAME_MODE_STATUS } from '../shared/game-mode-interface.js';
import { BIG_TWO_CONFIG } from './config/big-two-config.js';
import { createBigTwoEngineBoundary } from './engine/big-two-engine-stub.js';
import { getBigTwoViewMeta } from './ui/big-two-view-stub.js';

let activeBoundary = null;

export const BIG_TWO_GAME_MODE = Object.freeze({
  id: 'big-two',
  name: 'Malaysian Big Two',
  description:
    '4-player Malaysian Big Two (Dai Di). Modular architecture registered in Phase 1; gameplay engine and online table follow in subsequent phases.',
  minPlayers: 4,
  maxPlayers: 4,
  status: GAME_MODE_STATUS.PLANNED,
  config: BIG_TWO_CONFIG,
  async init(context = {}) {
    activeBoundary = {
      engine: createBigTwoEngineBoundary(BIG_TWO_CONFIG),
      view: getBigTwoViewMeta(),
      initializedAt: new Date().toISOString(),
      contextKeys: Object.keys(context),
    };
    return activeBoundary;
  },
  async cleanup() {
    activeBoundary = null;
  },
});
