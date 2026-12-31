/**
 * Authoritative Game Engine Bridge (Scaffold — Phase 1)
 *
 * Shares the pure JS Malaysian Big Two rules engine (game-modes/big-two/)
 * on the trusted backend so client and server share identical rules while
 * the server retains sole authority over shuffles, hands, turns, and wins.
 */

import { BigTwoEngine } from '../../game-modes/big-two/big-two-engine.js';

export function createAuthoritativeEngine(modeId = 'malaysian-big-two', rulesetOverrides = {}) {
  if (modeId === 'malaysian-big-two') {
    return new BigTwoEngine(rulesetOverrides);
  }
  throw new Error(`Unsupported game mode on authoritative server: "${modeId}".`);
}
