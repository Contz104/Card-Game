/**
 * BIG TWO CLUB — Controlled Global State Manager (state-manager.js)
 * Supports reading immutable snapshots, controlled updates, and listener subscriptions.
 */

export class StateManager {
  constructor(initialState = {}) {
    if (!initialState || typeof initialState !== 'object' || Array.isArray(initialState)) {
      throw new TypeError('Initial state must be a plain object.');
    }
    this._state = structuredClone(initialState);
    this._listeners = new Set();
  }

  getState() {
    return structuredClone(this._state);
  }

  select(selector) {
    if (typeof selector !== 'function') {
      throw new TypeError('Selector must be a function.');
    }
    return selector(this.getState());
  }

  update(updater, meta = {}) {
    const previousState = this.getState();
    const patch = typeof updater === 'function' ? updater(previousState) : updater;

    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new TypeError('State update must produce a plain object patch.');
    }

    const nextState = { ...this._state, ...structuredClone(patch) };
    this._state = nextState;

    const snapshot = this.getState();
    for (const listener of Array.from(this._listeners)) {
      listener(snapshot, previousState, meta);
    }
    return snapshot;
  }

  subscribe(listener) {
    if (typeof listener !== 'function') {
      throw new TypeError('State subscriber must be a function.');
    }
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}
