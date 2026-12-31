/**
 * BIG TWO CLUB — Shared Game Mode Interface & Validator (game-mode-interface.js)
 */

export const GAME_MODE_STATUS = Object.freeze({
  AVAILABLE: 'available',
  PLANNED: 'planned',
  RESERVED: 'reserved',
});

const VALID_STATUSES = new Set(Object.values(GAME_MODE_STATUS));

export function validateGameMode(mode) {
  const errors = [];

  if (!mode || typeof mode !== 'object') {
    return { valid: false, errors: ['Game mode descriptor must be an object.'] };
  }
  if (typeof mode.id !== 'string' || !/^[a-z0-9-]+$/.test(mode.id)) {
    errors.push('Mode "id" must be a lowercase kebab-case string.');
  }
  if (typeof mode.name !== 'string' || !mode.name.trim()) {
    errors.push('Mode "name" must be a non-empty string.');
  }
  if (typeof mode.description !== 'string' || !mode.description.trim()) {
    errors.push('Mode "description" must be a non-empty string.');
  }
  if (!Number.isInteger(mode.minPlayers) || mode.minPlayers < 2) {
    errors.push('Mode "minPlayers" must be an integer >= 2.');
  }
  if (!Number.isInteger(mode.maxPlayers) || mode.maxPlayers < mode.minPlayers) {
    errors.push('Mode "maxPlayers" must be an integer >= minPlayers.');
  }
  if (!VALID_STATUSES.has(mode.status)) {
    errors.push(`Mode "status" must be one of: ${Array.from(VALID_STATUSES).join(', ')}.`);
  }
  if (!mode.config || typeof mode.config !== 'object') {
    errors.push('Mode "config" must be an object.');
  }
  if (typeof mode.init !== 'function' || typeof mode.cleanup !== 'function') {
    errors.push('Mode must implement init() and cleanup() functions.');
  }

  return { valid: errors.length === 0, errors };
}
