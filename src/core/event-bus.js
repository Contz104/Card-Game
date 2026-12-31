/**
 * BIG TWO CLUB — Lightweight Event Bus (event-bus.js)
 * Supports subscribe, unsubscribe, emit, and clear listeners cleanly.
 */

export class EventBus {
  constructor() {
    this._channels = new Map();
  }

  subscribe(eventName, listener) {
    if (typeof eventName !== 'string' || !eventName.trim()) {
      throw new TypeError('Event name must be a non-empty string.');
    }
    if (typeof listener !== 'function') {
      throw new TypeError('Event listener must be a function.');
    }

    if (!this._channels.has(eventName)) {
      this._channels.set(eventName, new Set());
    }
    this._channels.get(eventName).add(listener);

    return () => this.unsubscribe(eventName, listener);
  }

  unsubscribe(eventName, listener) {
    const listeners = this._channels.get(eventName);
    if (!listeners) return false;
    const removed = listeners.delete(listener);
    if (listeners.size === 0) {
      this._channels.delete(eventName);
    }
    return removed;
  }

  emit(eventName, payload) {
    const listeners = this._channels.get(eventName);
    if (!listeners || listeners.size === 0) return 0;

    let invoked = 0;
    for (const listener of Array.from(listeners)) {
      listener(payload);
      invoked += 1;
    }
    return invoked;
  }

  clear(eventName = null) {
    if (eventName === null) {
      this._channels.clear();
      return;
    }
    this._channels.delete(eventName);
  }

  listenerCount(eventName) {
    return this._channels.get(eventName)?.size ?? 0;
  }
}
