# BIG TWO CLUB — Performance, Stability, AI & Compatibility Report (Phase 8)

## 1. Frontend Performance & Bundle Optimization
- **Manual Vendor Chunk Splitting (`vite.config.js`):** Separated `firebase` SDK into its own cacheable `vendor-firebase` chunk so the core BIG TWO CLUB app bundle stays lightweight and caches independently across releases.
- **Asset Efficiency:** All 18 original 2D pixel-art graphics are crisp vector SVGs (`0.5 KB – 3 KB` each) with `image-rendering: pixelated` — zero heavy raster images, instant load on mobile networks.
- **Caching Strategy (`firebase.json`):** Immutable 1-year caching (`max-age=31536000, immutable`) on hashed `/assets/**` and `no-cache` on `/index.html`.
- **Memory Leak Prevention:** Route cleanup hooks (`_activeRouteCleanup`) tear down `EventBus` listeners, keyboard listeners, and SSE connections cleanly when navigating away from `#lobby` or `#game`.
- **Dead Code Cleanup:** Removed unused `src/pages/game-placeholder-page.js` superseded by `src/pages/game-table-page.js`.

## 2. Multiplayer Stability & Cleanup Policies
- **Race-Safe Seat Allocation:** Verified via concurrent 6-player join stress test — exactly 3 players claim Seats 2–4 and 3 receive `409 ROOM_FULL` with zero duplicate seats.
- **Request Timeout Protection:** `RoomService` and `GameService` enforce `12s` `AbortController` timeouts so network hangs never freeze UI buttons.
- **Configurable Abandoned Room Cleanup (`RoomManagerBackend.cleanupAbandonedRooms`):**
  - Idle waiting rooms expire cleanly after `30 min` (configurable).
  - All-human-offline abandoned games close after `60 min` without disrupting active online games.
  - Closed room records purge after `5 min` retention; expired unseated sessions prune after `12 hr`.

## 3. AI System Verification
- Verified across **12 consecutive automated full matches** covering Easy, Normal, and Hard difficulties plus mixed configurations (`1H+3AI`, `2H+2AI`, `3H+1AI`, `4H`).
- 100% legal moves validated through the identical `MoveValidator`, zero stalls, zero double turns (`AITurnController._inFlight`), zero private opponent card access.

## 4. Accessibility, Browser Compatibility & Responsive Audit
- **Keyboard Accessibility:** Visible gold `:focus-visible` outlines, skip-to-content link, Escape-to-close modals, and Game Table shortcuts (`Enter` to Play, `P` to Pass, `Escape` to Clear selection — ignored while typing in chat).
- **No Hover-Only Controls:** Every card selection, Play, Pass, Quick Chat, Emote, Ready, and Modal action works via single click/tap or keyboard.
- **Target Viewports Verified:** `1920px`, `1440px`, `1366px`, `1024px`, `768px`, `430px`, `390px`, `360px` + mobile landscape (`max-height: 520px`).
- **Browser Support:** Built to standard `ES2022` + standard CSS Grid/Flexbox/Custom Properties + native `EventSource` + Web Audio API (graceful no-op fallback), compatible with modern Chrome, Edge, Firefox, and Safari (desktop & mobile).
