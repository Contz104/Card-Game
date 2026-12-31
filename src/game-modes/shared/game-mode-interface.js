/**
 * BIG TWO CLUB — Shared Game Mode Interface & Contract Validator (game-mode-interface.js)
 * Ensures every current and future card game mode conforms to a uniform lifecycle contract.
 */

export const GAME_MODE_STATUS = Object.freeze({
  AVAILABLE: 'available',
  PLANNED: 'planned',
  COMING_SOON: 'coming_soon',
  MAINTENANCE: 'maintenance',
});

const ALLOWED_STATUSES = new Set(Object.values(GAME_MODE_STATUS));

export function validateGameModeDescriptor(descriptor) {
  const errors = [];

  if (!descriptor || typeof descriptor !== 'object') {
    return { valid: false, errors: ['Game mode descriptor must be an object.'] };
  }

  if (typeof descriptor.id !== 'string' || !/^[a-z0-9-]+$/.test(descriptor.id)) {
    errors.push('Game mode "id" must be a lowercase kebab-case string.');
  }

  if (typeof descriptor.name !== 'string' || !descriptor.name.trim()) {
    errors.push('Game mode "name" must be a non-empty string.');
  }

  if (typeof descriptor.description !== 'string' || !descriptor.description.trim()) {
    errors.push('Game mode "description" must be a non-empty string.');
  }

  if (!Number.isInteger(descriptor.minPlayers) || descriptor.minPlayers < 2) {
    errors.push('Game mode "minPlayers" must be an integer >= 2.');
  }

  if (!Number.isInteger(descriptor.maxPlayers) || descriptor.maxPlayers < descriptor.minPlayers) {
    errors.push('Game mode "maxPlayers" must be an integer >= minPlayers.');
  }

  if (!ALLOWED_STATUSES.has(descriptor.status)) {
    errors.push(`Game mode "status" must be one of: ${Array.from(ALLOWED_STATUSES).join(', ')}.`);
  }

  if (!descriptor.config || typeof descriptor.config !== 'object') {
    errors.push('Game mode "config" must be an object.');
  }

  if (typeof descriptor.init !== 'function') {
    errors.push('Game mode must define an init(context) function.');
  }

  if (typeof descriptor.cleanup !== 'function') {
    errors.push('Game mode must define a cleanup() function.');
  }

  return { valid: errors.length === 0, errors };
}
