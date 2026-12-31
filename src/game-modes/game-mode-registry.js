/**
 * BIG TWO CLUB — Modular Game Mode Registry (game-mode-registry.js)
 *
 * Registers, validates, queries, and loads independent card game modes without
 * hardcoding gameplay logic into the core application shell.
 */

import { GAME_MODE_STATUS, validateGameModeDescriptor } from './shared/game-mode-interface.js';

export const RESERVED_FUTURE_SLOTS = Object.freeze([
  Object.freeze({
    id: 'reserved-slot-02',
    slot: '02',
    name: 'Game Mode 02',
    description: 'Reserved expansion slot for a future multiplayer card game.',
    artworkKey: 'modeSlot02',
    status: GAME_MODE_STATUS.COMING_SOON,
  }),
  Object.freeze({
    id: 'reserved-slot-03',
    slot: '03',
    name: 'Game Mode 03',
    description: 'Reserved expansion slot for a future multiplayer card game.',
    artworkKey: 'modeSlot03',
    status: GAME_MODE_STATUS.COMING_SOON,
  }),
  Object.freeze({
    id: 'reserved-slot-04',
    slot: '04',
    name: 'Game Mode 04',
    description: 'Reserved expansion slot for a future multiplayer card game.',
    artworkKey: 'modeSlot04',
    status: GAME_MODE_STATUS.COMING_SOON,
  }),
  Object.freeze({
    id: 'reserved-slot-05',
    slot: '05',
    name: 'Game Mode 05',
    description: 'Reserved expansion slot for a future multiplayer card game.',
    artworkKey: 'modeSlot05',
    status: GAME_MODE_STATUS.COMING_SOON,
  }),
]);

export class GameModeRegistry {
  constructor({ logger = null, eventBus = null } = {}) {
    this._modes = new Map();
    this._activeModeId = null;
    this._logger = logger;
    this._eventBus = eventBus;
  }

  register(descriptor) {
    const validation = validateGameModeDescriptor(descriptor);
    if (!validation.valid) {
      throw new Error(`Invalid game mode configuration: ${validation.errors.join(' ')}`);
    }

    if (this._modes.has(descriptor.id)) {
      throw new Error(`Duplicate game mode registration: "${descriptor.id}" is already registered.`);
    }

    const frozenMode = Object.freeze({ ...descriptor });
    this._modes.set(frozenMode.id, frozenMode);
    this._logger?.info(`Registered game mode "${frozenMode.id}" (${frozenMode.name}) [${frozenMode.status}].`);
    this._eventBus?.emit('game-mode:registered', { id: frozenMode.id, status: frozenMode.status });
    return frozenMode;
  }

  get(modeId) {
    return this._modes.get(modeId) ?? null;
  }

  has(modeId) {
    return this._modes.has(modeId);
  }

  listAll() {
    return Array.from(this._modes.values());
  }

  listAvailable() {
    return this.listAll().filter((mode) => mode.status === GAME_MODE_STATUS.AVAILABLE);
  }

  listWithReservedSlots() {
    return [...this.listAll(), ...RESERVED_FUTURE_SLOTS];
  }

  isAvailable(modeId) {
    const mode = this._modes.get(modeId);
    return Boolean(mode && mode.status === GAME_MODE_STATUS.AVAILABLE);
  }

  getActiveModeId() {
    return this._activeModeId;
  }

  async load(modeId, context = {}) {
    const mode = this._modes.get(modeId);
    if (!mode) {
      throw new Error(`Game mode "${modeId}" is not registered.`);
    }

    if (this._activeModeId && this._activeModeId !== modeId) {
      const previous = this._modes.get(this._activeModeId);
      if (previous) {
        await previous.cleanup();
      }
    }

    const result = await mode.init(context);
    this._activeModeId = modeId;
    this._eventBus?.emit('game-mode:loaded', { id: modeId, status: mode.status });
    return result;
  }

  async unloadActive() {
    if (!this._activeModeId) return;
    const current = this._modes.get(this._activeModeId);
    if (current) {
      await current.cleanup();
    }
    const previousId = this._activeModeId;
    this._activeModeId = null;
    this._eventBus?.emit('game-mode:unloaded', { id: previousId });
  }
}
