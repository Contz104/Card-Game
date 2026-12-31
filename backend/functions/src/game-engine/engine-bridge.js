/**
 * BIG TWO CLUB — Backend Game Engine Bridge (Phase 1)
 * Isolates authoritative server-side game validation per registered mode ID.
 */

export const SUPPORTED_BACKEND_MODES = Object.freeze(['big-two']);

export function isModeSupportedByBackend(modeId) {
  return SUPPORTED_BACKEND_MODES.includes(modeId);
}
