/**
 * BIG TWO CLUB — Modular Game Mode Registry (game-mode-manager.js)
 *
 * Separates shared platform systems from individual game mode logic, rules,
 * state, and UI (Master GDD Section 8 & Rule 6/7).
 */

import { FUTURE_GAME_MODE_SLOTS } from '../config/game-config.js';

const REQUIRED_MODE_FIELDS = ['id', 'name', 'status', 'players', 'createEngine', 'createUI'];

export class GameModeManager {
  constructor() {
    this._modes = new Map();
    this._activeModeId = null;
  }

  /**
   * Registers a playable game mode module.
   * @param {object} modeDescriptor
   */
  registerMode(modeDescriptor) {
    if (!modeDescriptor || typeof modeDescriptor !== 'object') {
      throw new TypeError('Game mode descriptor must be an object.');
    }

    for (const field of REQUIRED_MODE_FIELDS) {
      if (modeDescriptor[field] === undefined || modeDescriptor[field] === null) {
        throw new Error(`Game mode descriptor is missing required field: "${field}".`);
      }
    }

    if (typeof modeDescriptor.createEngine !== 'function') {
      throw new TypeError(`Game mode "${modeDescriptor.id}" must provide a createEngine() factory.`);
    }

    if (typeof modeDescriptor.createUI !== 'function') {
      throw new TypeError(`Game mode "${modeDescriptor.id}" must provide a createUI() factory.`);
    }

    this._modes.set(modeDescriptor.id, Object.freeze({ ...modeDescriptor }));

    if (!this._activeModeId && modeDescriptor.status === 'available') {
      this._activeModeId = modeDescriptor.id;
    }

    return this._modes.get(modeDescriptor.id);
  }

  getMode(modeId) {
    return this._modes.get(modeId) ?? null;
  }

  getAvailableModes() {
    return Array.from(this._modes.values()).filter((mode) => mode.status === 'available');
  }

  getAllModesWithFutureSlots() {
    return [...Array.from(this._modes.values()), ...FUTURE_GAME_MODE_SLOTS];
  }

  setActiveMode(modeId) {
    const mode = this._modes.get(modeId);
    if (!mode || mode.status !== 'available') {
      throw new Error(`Game mode "${modeId}" is not available.`);
    }
    this._activeModeId = modeId;
    return mode;
  }

  getActiveMode() {
    return this._activeModeId ? this._modes.get(this._activeModeId) ?? null : null;
  }
}
