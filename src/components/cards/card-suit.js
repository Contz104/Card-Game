/**
 * BIG TWO CLUB — CardSuit Component (card-suit.js)
 * Uses original pixel-art SVG suit icons from AssetManager (with clean symbol fallback).
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderCardSuit({ card, assetManager = null, size = 16 }) {
  if (assetManager) {
    try {
      const url = assetManager.getUrl(card.assetRef);
      return `<img src="${url}" alt="${escapeHtml(card.suitName)}" class="pcard__suit-img pixel-art" width="${size}" height="${size}" />`;
    } catch {
      // Fallback to crisp symbol
    }
  }
  return `<span class="pcard__suit-sym pcard__rank--${card.color}" aria-hidden="true">${escapeHtml(card.suitSymbol)}</span>`;
}
