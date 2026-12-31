/**
 * Match History Preparation Page (Phase 1)
 */

export function renderHistoryPage() {
  return `
    <section class="pixel-panel btc-stack">
      <span class="pixel-badge">Future Phase</span>
      <h1 class="pixel-heading">Game History &amp; Statistics</h1>
      <p class="text-muted" style="margin: 0;">
        Completed match records (<code>/matches/{matchId}</code>) and server-written statistics (<code>/statistics/{userId}</code>) will populate here once online matches are enabled.
      </p>
    </section>
  `;
}
