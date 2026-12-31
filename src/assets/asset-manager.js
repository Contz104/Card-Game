/**
 * BIG TWO CLUB — Pixel Art Asset Manager (asset-manager.js)
 * Resolves original 2D pixel-art SVG URLs via ESM `import.meta.url`.
 */

export const ASSET_MANIFEST = Object.freeze({
  logoMark: new URL('./images/logo-mark.svg', import.meta.url).href,
  logoMain: new URL('./images/logo-main.svg', import.meta.url).href,
  cardBackPreview: new URL('./cards/card-back-preview.svg', import.meta.url).href,
  modeBigTwo: new URL('./cards/mode-big-two.svg', import.meta.url).href,
  modeSlot02: new URL('./cards/mode-slot-02.svg', import.meta.url).href,
  modeSlot03: new URL('./cards/mode-slot-03.svg', import.meta.url).href,
  modeSlot04: new URL('./cards/mode-slot-04.svg', import.meta.url).href,
  modeSlot05: new URL('./cards/mode-slot-05.svg', import.meta.url).href,
  suitDiamond: new URL('./icons/suit-diamond.svg', import.meta.url).href,
  suitClub: new URL('./icons/suit-club.svg', import.meta.url).href,
  suitHeart: new URL('./icons/suit-heart.svg', import.meta.url).href,
  suitSpade: new URL('./icons/suit-spade.svg', import.meta.url).href,
  loadingCard: new URL('./pixel-art/loading-card.svg', import.meta.url).href,
  menuOrnament: new URL('./pixel-art/menu-ornament.svg', import.meta.url).href,
  seat1: new URL('./pixel-art/seat-1.svg', import.meta.url).href,
  seat2: new URL('./pixel-art/seat-2.svg', import.meta.url).href,
  seat3: new URL('./pixel-art/seat-3.svg', import.meta.url).href,
  seat4: new URL('./pixel-art/seat-4.svg', import.meta.url).href,
});

export class AssetManager {
  constructor({ manifest = ASSET_MANIFEST, logger = null } = {}) {
    this._manifest = { ...manifest };
    this._cache = new Map();
    this._logger = logger;
  }

  getUrl(assetKey) {
    if (!(assetKey in this._manifest)) {
      throw new Error(`Unknown asset key: "${assetKey}".`);
    }
    return this._manifest[assetKey];
  }

  listKeys() {
    return Object.keys(this._manifest);
  }

  async load(assetKey) {
    const src = this.getUrl(assetKey);
    if (this._cache.has(assetKey)) return this._cache.get(assetKey);

    if (typeof Image === 'undefined') {
      const stub = { key: assetKey, src, loaded: true };
      this._cache.set(assetKey, stub);
      return stub;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this._cache.set(assetKey, img);
        resolve(img);
      };
      img.onerror = () => {
        const err = new Error(`Failed to load asset "${assetKey}" (${src}).`);
        this._logger?.warn(err.message);
        reject(err);
      };
      img.src = src;
    });
  }

  async preloadAll(keys = Object.keys(this._manifest)) {
    const results = await Promise.allSettled(keys.map((k) => this.load(k)));
    const loaded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.length - loaded;
    this._logger?.info(`Asset preload complete: ${loaded}/${results.length} loaded (${failed} failed).`);
    return { total: results.length, loaded, failed };
  }
}
