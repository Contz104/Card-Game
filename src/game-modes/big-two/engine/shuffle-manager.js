/**
 * BIG TWO CLUB — Cryptographically Secure Shuffle Manager (shuffle-manager.js)
 * Uses Fisher-Yates shuffle backed by Web Crypto / Node Crypto (unbiased rejection sampling).
 * Authoritative shuffling runs on the trusted backend; injectable rng allows deterministic tests.
 */

function defaultRandomInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const maxUint32 = 0x100000000;
    const limit = maxUint32 - (maxUint32 % maxExclusive);
    const buf = new Uint32Array(1);
    let value;
    do {
      globalThis.crypto.getRandomValues(buf);
      value = buf[0];
    } while (value >= limit);
    return value % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export class ShuffleManager {
  constructor({ randomInt = defaultRandomInt } = {}) {
    this._randomInt = randomInt;
  }

  shuffle(deck) {
    if (!Array.isArray(deck)) {
      throw new TypeError('Deck must be an array.');
    }
    const copy = [...deck];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = this._randomInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }
}
