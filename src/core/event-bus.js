/**
 * BIG TWO CLUB — Event Bus (event-bus.js)
 * Lightweight pub/sub channel separating modules cleanly.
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
    const set = this._channels.get(eventName);
    if (!set) return false;
    const removed = set.delete(listener);
    if (set.size === 0) this._channels.delete(eventName);
    return removed;
  }

  emit(eventName, payload) {
    const set = this._channels.get(eventName);
    if (!set || set.size === 0) return 0;
    let count = 0;
    for (const listener of Array.from(set)) {
      listener(payload);
      count += 1;
    }
    return count;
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
