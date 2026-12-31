# BIG TWO CLUB — Phase 7 Integration Guide (Results, Rematch, Sound & Polish)

Phase 6 completes the full playable Malaysian Big Two multiplayer and AI match loop, ending at a clean **Match Finish Transition** ready for Phase 7.

## 1. Preserved Match Completion Payload
When any player reaches `0` cards:
- `WinnerDetector` computes `{ hasWinner: true, winner, standings }`, where `standings` ranks all 4 seats by `remainingCards` ascending (with tie-safe ordering).
- `BigTwoEngine` transitions to `GAME_STATES.FINISHED`, records `endedAt`, locks all subsequent `submitMove` / `submitPass` requests, and emits `GAME_EVENTS.GAME_FINISHED`.
- `GameService` emits `game:finished` on `EventBus` with:
  ```js
  {
    gameId,
    winner: { seatNumber, playerName, isAI, remainingCards: 0 },
    standings: [{ rank, seatNumber, playerName, isAI, remainingCards }, ...],
    publicState,
  }
  ```

## 2. Phase 7 Extension Seams
- **Full Results Screen:** Subscribe to `game:finished` in `src/app/app.js` (or replace `renderFinishTransitionPanel` inside `src/components/game-table/game-table.js`) to render detailed round summaries, card-count penalties (if configured), and celebratory pixel-art banners.
- **Rematch Flow:** Add a `POST /api/rooms/rematch` endpoint on `RoomManagerBackend` resetting `room.status` from `in_game` back to `waiting` (preserving seated humans/AIs and requiring ready confirmation) before calling `startGame()` again.
- **Audio & Visual Effects:** Subscribe to `game:notification` and `GAME_EVENTS` (`PLAYER_PLAYED`, `PLAYER_PASSED`, `TRICK_COMPLETED`, `GAME_FINISHED`) using `SettingsManager` volumes (`sfxVolume`, `musicVolume`, `muteAll`) and `animationPreference`.
- **In-Match Quick Messages / Chat (Optional Phase 7):** Keep modular and strictly sanitized (`escapeHtml`), separate from authoritative card-play endpoints.
