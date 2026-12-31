/**
 * BIG TWO CLUB — PlayerCardCounter Component (src/components/game-table/player-card-counter.js)
 */

export function renderPlayerCardCounter({ count = 0 }) {
  const n = Math.max(0, Number(count) || 0);
  const dangerClass = n <= 2 && n > 0 ? 'gt-counter--low' : n === 0 ? 'gt-counter--zero' : '';
  return `
    <span class="gt-counter ${dangerClass}" aria-label="${n} cards remaining">
      <span class="gt-counter__icon" aria-hidden="true">🂠</span>
      <span class="gt-counter__num">${n}</span>
    </span>
  `;
}
