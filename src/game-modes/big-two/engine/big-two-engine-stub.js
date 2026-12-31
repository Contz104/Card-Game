/**
 * Malaysian Big Two — Engine Module Boundary (big-two-engine-stub.js)
 *
 * Intentionally unimplemented in Phase 1 per Phase 1 Restrictions (Section 15).
 * Full deck, combination evaluation, comparison, and turn rules are built in Phase 6.
 */

export function createBigTwoEngineBoundary(config) {
  return Object.freeze({
    modeId: 'big-two',
    implemented: false,
    scheduledPhase: 'Phase 6 — Big Two Game Engine',
    config,
  });
}
