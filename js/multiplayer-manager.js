/**
 * BIG TWO CLUB — Transport-Agnostic Multiplayer Manager (multiplayer-manager.js)
 *
 * Keeps network transport decoupled from game rules and UI presentation
 * (Master GDD Section 16 & Rule 7). Real-time synchronization is wired in
 * Phases 4 and 8 using Firebase RTDB + authoritative server endpoints.
 */

export class MultiplayerManager {
  constructor({ connectionManager } = {}) {
    this._connectionManager = connectionManager || null;
    this._adapter = null;
    this._handlers = new Map();
  }

  /**
   * Injects a concrete real-time transport adapter (e.g., WebSocket + Firebase RTDB).
   */
  setTransportAdapter(adapter) {
    this._adapter = adapter;
  }

  isTransportReady() {
    return Boolean(this._adapter && typeof this._adapter.sendAction === 'function');
  }

  on(eventName, handler) {
    if (!this._handlers.has(eventName)) {
      this._handlers.set(eventName, new Set());
    }
    this._handlers.get(eventName).add(handler);
    return () => this._handlers.get(eventName)?.delete(handler);
  }

  emit(eventName, payload) {
    const listeners = this._handlers.get(eventName);
    if (!listeners) return;
    for (const handler of listeners) {
      handler(payload);
    }
  }

  async sendAction(actionType, payload = {}) {
    if (!this.isTransportReady()) {
      throw new Error(
        `Multiplayer transport is not connected yet (action "${actionType}" requires Phases 4/8 backend integration).`
      );
    }
    return this._adapter.sendAction(actionType, payload);
  }
}
