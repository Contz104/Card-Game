/**
 * BIG TWO CLUB — Pixel Art Asset Manager (asset-manager.js)
 * Centralizes asset paths, naming conventions, sprite/image preloading, and error handling.
 */

export const ASSET_MANIFEST = Object.freeze({
  logoMark: './assets/images/logo-mark.svg',
  favicon: './favicon/favicon.svg',
  cardBackPreview: './assets/cards/card-back-preview.svg',
  suitDiamond: './assets/icons/suit-diamond.svg',
  suitClub: './assets/icons/suit-club.svg',
  suitHeart: './assets/icons/suit-heart.svg',
  suitSpade: './assets/icons/suit-spade.svg',
});

export class AssetManager {
  constructor({ manifest = ASSET_MANIFEST, logger = null } = {}) {
    this._manifest = { ...manifest };
    this._cache = new Map();
    this._errors = new Map();
    this._logger = logger;
  }

  getPath(assetKey) {
    if (!(assetKey in this._manifest)) {
      throw new Error(`Unknown asset key: "${assetKey}".`);
    }
    return this._manifest[assetKey];
  }

  listAssets() {
    return Object.keys(this._manifest);
  }

  isLoaded(assetKey) {
    return this._cache.has(assetKey);
  }

  getErrors() {
    return Object.fromEntries(this._errors.entries());
  }

  async loadImage(assetKey) {
    const src = this.getPath(assetKey);
    if (this._cache.has(assetKey)) {
      return this._cache.get(assetKey);
    }

    if (typeof Image === 'undefined') {
      // Non-DOM test environment fallback
      const descriptor = { key: assetKey, src, loaded: true };
      this._cache.set(assetKey, descriptor);
      return descriptor;
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this._cache.set(assetKey, img);
        this._errors.delete(assetKey);
        resolve(img);
      };
      img.onerror = () => {
        const err = new Error(`Failed to load pixel-art asset "${assetKey}" from "${src}".`);
        this._errors.set(assetKey, err.message);
        this._logger?.warn(err.message);
        reject(err);
      };
      img.src = src;
    });
  }

  async preloadCoreAssets(keys = Object.keys(this._manifest)) {
    const results = await Promise.allSettled(keys.map((key) => this.loadImage(key)));
    const loaded = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.length - loaded;
    this._logger?.info(`Asset preload complete: ${loaded}/${results.length} loaded (${failed} failed).`);
    return { total: results.length, loaded, failed };
  }
}
