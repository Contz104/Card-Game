/**
 * BIG TWO CLUB — PassIndicator Component (src/components/game-table/pass-indicator.js)
 */

export function renderPassIndicator({ passed = false }) {
  if (!passed) return '';
  return `<span class="gt-pass-badge" role="status" aria-label="Player passed">PASS</span>`;
}
