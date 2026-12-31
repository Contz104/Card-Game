/**
 * BIG TWO CLUB — Modular Game Mode Registry (game-mode-registry.js)
 * Registers independent game modes and reserves 4 future expansion slots.
 */

import { GAME_MODE_STATUS, validateGameMode } from './game-mode-interface.js';

export const RESERVED_GAME_MODE_SLOTS = Object.freeze([
  Object.freeze({ id: 'future-slot-02', slot: '02', name: 'Reserved Game Mode 02', status: GAME_MODE_STATUS.RESERVED }),
  Object.freeze({ id: 'future-slot-03', slot: '03', name: 'Reserved Game Mode 03', status: GAME_MODE_STATUS.RESERVED }),
  Object.freeze({ id: 'future-slot-04', slot: '04', name: 'Reserved Game Mode 04', status: GAME_MODE_STATUS.RESERVED }),
  Object.freeze({ id: 'future-slot-05', slot: '05', name: 'Reserved Game Mode 05', status: GAME_MODE_STATUS.RESERVED }),
]);

export class GameModeRegistry {
  constructor({ logger = null, eventBus = null } = {}) {
    this._modes = new Map();
    this._activeId = null;
    this._logger = logger;
    this._eventBus = eventBus;
  }

  register(descriptor) {
    const check = validateGameMode(descriptor);
    if (!check.valid) {
      throw new Error(`Invalid game mode descriptor: ${check.errors.join(' ')}`);
    }
    if (this._modes.has(descriptor.id)) {
      throw new Error(`Duplicate game mode registration: "${descriptor.id}" already exists.`);
    }
    const entry = Object.freeze({ ...descriptor });
    this._modes.set(entry.id, entry);
    this._logger?.info(`Registered game mode "${entry.id}" (${entry.name}) [${entry.status}].`);
    this._eventBus?.emit('game-mode:registered', { id: entry.id, status: entry.status });
    return entry;
  }

  get(modeId) {
    return this._modes.get(modeId) ?? null;
  }

  has(modeId) {
    return this._modes.has(modeId);
  }

  listRegistered() {
    return Array.from(this._modes.values());
  }

  listAvailable() {
    return this.listRegistered().filter((m) => m.status === GAME_MODE_STATUS.AVAILABLE);
  }

  listAllWithReservedSlots() {
    return [...this.listRegistered(), ...RESERVED_GAME_MODE_SLOTS];
  }

  isAvailable(modeId) {
    const mode = this._modes.get(modeId);
    return Boolean(mode && mode.status === GAME_MODE_STATUS.AVAILABLE);
  }

  async load(modeId, context = {}) {
    const mode = this._modes.get(modeId);
    if (!mode) throw new Error(`Game mode "${modeId}" is not registered.`);

    if (this._activeId && this._activeId !== modeId) {
      await this._modes.get(this._activeId)?.cleanup();
    }
    const result = await mode.init(context);
    this._activeId = modeId;
    return result;
  }

  async unload() {
    if (!this._activeId) return;
    await this._modes.get(this._activeId)?.cleanup();
    this._activeId = null;
  }
}
