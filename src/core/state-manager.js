/**
 * BIG TWO CLUB — Application State Manager (state-manager.js)
 * Immutable state reads, controlled patch updates, and reactive subscriptions.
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
    const previous = this.getState();
    const patch = typeof updater === 'function' ? updater(previous) : updater;
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new TypeError('State update must return a plain object.');
    }
    this._state = { ...this._state, ...structuredClone(patch) };
    const next = this.getState();
    for (const listener of Array.from(this._listeners)) {
      listener(next, previous, meta);
    }
    return next;
  }

  subscribe(listener) {
    if (typeof listener !== 'function') {
      throw new TypeError('State subscriber must be a function.');
    }
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}
