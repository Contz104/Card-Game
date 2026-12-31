/**
 * BIG TWO CLUB — CardSelection Controller (card-selection.js)
 * Manages multi-card selection cleanly without accidental duplicate selection.
 */

import { isValidCardId } from '../../game-modes/big-two/cards/card-model.js';

export class CardSelection {
  constructor({ maxSelection = 5 } = {}) {
    this._selected = new Set();
    this._max = maxSelection;
    this._listeners = new Set();
  }

  toggle(cardId) {
    if (!isValidCardId(cardId)) return false;
    if (this._selected.has(cardId)) {
      this._selected.delete(cardId);
      this._notify();
      return false;
    }
    if (this._selected.size >= this._max) {
      return false;
    }
    this._selected.add(cardId);
    this._notify();
    return true;
  }

  select(cardId) {
    if (!isValidCardId(cardId) || this._selected.has(cardId) || this._selected.size >= this._max) {
      return false;
    }
    this._selected.add(cardId);
    this._notify();
    return true;
  }

  deselect(cardId) {
    const removed = this._selected.delete(cardId);
    if (removed) this._notify();
    return removed;
  }

  clear() {
    if (this._selected.size === 0) return;
    this._selected.clear();
    this._notify();
  }

  has(cardId) {
    return this._selected.has(cardId);
  }

  count() {
    return this._selected.size;
  }

  getSelectedIds() {
    return Array.from(this._selected);
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _notify() {
    const snapshot = this.getSelectedIds();
    for (const fn of this._listeners) fn(snapshot);
  }
}
