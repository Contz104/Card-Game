# BIG TWO CLUB — Phase 6 Integration Guide (Game Table & Real-Time Gameplay)

Phase 5 delivers every engine, AI, card model, and reusable pixel-card building block needed for **Phase 6**:

## 1. Engine & Backend Wiring
- On `RoomManagerBackend.startGame()`, create an authoritative match via `AuthoritativeGameService.createGame({ players, existingTokenHashes })` using the seated humans and AI players from the Phase 4 lobby.
- Expose authenticated gameplay HTTP endpoints (`POST /api/games/:gameId/play`, `POST /api/games/:gameId/pass`, `GET /api/games/:gameId/hand`) and stream `BigTwoEngine` `GAME_EVENTS` (`TURN_CHANGED`, `PLAYER_PLAYED`, `PLAYER_PASSED`, `TRICK_COMPLETED`, `AI_MOVE_STARTED`, `AI_MOVE_COMPLETED`, `GAME_FINISHED`) over the existing SSE stream!

## 2. Frontend Table UI Wiring
- Mount `createCardHand({ cards: privateHand, assetManager })` in the local player's bottom tray.
- Render the center trick using `renderCardCollection({ cards: activeComboCards, assetManager })`.
- Render opponent seats using face-down `renderPlayingCard({ faceDown: true })` counts + `renderAIPlayerBadge(...)` for AI seats.
- Enable the **Play Cards** button using client-side preview via `CombinationValidator.evaluate(selectedIds)` while always relying on `AuthoritativeGameService.submitHumanMove()` as final authority!

## 3. Automated Test Coverage (`tests/phase5.test.js`)
Run `npm test` to verify all 52 cards, deck/deal integrity, all 8 combination categories, Malaysian comparison rules, turn/pass/trick reset, Easy/Normal/Hard AI full-match simulations (1H+3AI, 2H+2AI, 3H+1AI, 4AI-free mixed), and backend security/privacy guards.
