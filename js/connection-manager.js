/**
 * BIG TWO CLUB — Connection & Backend Readiness Monitor (connection-manager.js)
 * Tracks network reachability and Firebase/backend connection state.
 */

import { isAuthoritativeServerConfigured, isFirebaseConfigured } from '../config/firebase-config.js';

export const CONNECTION_STATES = Object.freeze({
  FOUNDATION: 'foundation',
  CONNECTING: 'connecting',
  ONLINE: 'online',
  OFFLINE: 'offline',
});

export class ConnectionManager {
  constructor() {
    this._listeners = new Set();
    this._state = this._detectInitialState();
  }

  _detectInitialState() {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return CONNECTION_STATES.OFFLINE;
    }
    if (!isFirebaseConfigured() && !isAuthoritativeServerConfigured()) {
      return CONNECTION_STATES.FOUNDATION;
    }
    return CONNECTION_STATES.CONNECTING;
  }

  init() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => {
      const next = isFirebaseConfigured() ? CONNECTION_STATES.ONLINE : CONNECTION_STATES.FOUNDATION;
      this.setState(next);
    });
    window.addEventListener('offline', () => {
      this.setState(CONNECTION_STATES.OFFLINE);
    });
  }

  getState() {
    return this._state;
  }

  getDiagnostics() {
    return {
      state: this._state,
      browserOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      firebaseConfigured: isFirebaseConfigured(),
      authoritativeServerConfigured: isAuthoritativeServerConfigured(),
    };
  }

  setState(nextState) {
    if (this._state === nextState) return;
    this._state = nextState;
    for (const listener of this._listeners) {
      listener(this._state);
    }
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}
