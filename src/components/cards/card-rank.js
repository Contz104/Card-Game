/**
 * BIG TWO CLUB — CardRank Component (card-rank.js)
 */

import { escapeHtml } from '../../utils/formatters.js';

export function renderCardRank({ rank, color = 'black' }) {
  return `<span class="pcard__rank pcard__rank--${color === 'red' ? 'red' : 'black'}">${escapeHtml(rank)}</span>`;
}
