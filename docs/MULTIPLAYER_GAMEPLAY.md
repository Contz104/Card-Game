# BIG TWO CLUB — Multiplayer Gameplay, Real-Time Sync & Reconnection (Phase 6)

## 1. Authoritative Architecture
All gameplay state transitions run exclusively on the trusted backend (`AuthoritativeGameService` in `backend/functions/src/game-engine/game-service.js` + `BigTwoEngine` from Phase 5). The browser UI is a strictly non-authoritative view and input layer (`src/services/game/game-service.js`).

### End-to-End Match Lifecycle
1. Host creates a room (`/api/rooms/create`), optionally adds 1–3 AI opponents (`/api/rooms/ai/add`), or invites human friends via the 6-character room code (`/api/rooms/join`).
2. All 4 seated players mark **Ready** (`/api/rooms/ready`; AI seats are automatically Ready).
3. Host clicks **Start Game** (`/api/rooms/start`). `RoomManagerBackend` verifies 4 online & ready seats, transitions `waiting → starting → in_game`, and invokes `AuthoritativeGameService.createGame(...)` using the room's existing server-issued session token hashes.
4. `AuthoritativeGameService` shuffles the 52-card deck via Node `crypto.randomInt`, deals 13 cards to each seat, identifies the `3♦` opener, and schedules AI turns automatically if Seat `openerSeat` is an AI.
5. Each human browser client loads `GET /api/games/:gameId/state?sessionId=...&token=...` (receiving `publicState` + ONLY its own `privateHand`) and opens an authorized Server-Sent Events (SSE) stream at `GET /api/games/:gameId/events`.

## 2. Public vs Private Game State Separation
- **Public State (Shared via HTTP & SSE):** `gameId`, `roomId`, `status`, `currentTurnSeat`, `turnCount`, `players` (names, seat numbers, `isAI`, `aiDifficulty`, `aiPersonality`, `remainingCards`, `connectionStatus`, `lastAction`, `isThinking`), `cardCounts`, `currentTrick` (publicly played combination, trick number, leader seat, opening flag), `passStatus`, `winner`, `standings`, `recentEvents`.
- **Private State (Server-Only / Single-Seat Authorized Endpoint):** Individual player hands (`privateHands`), AI internal decision state, undealt deck order, and `tokenHash` records. SSE frames **never** include any player's private hand.

## 3. Gameplay Events (`GAME_EVENTS` & Connection Events)
| Event | Payload Summary | Client Behavior |
| --- | --- | --- |
| `GAME_INITIALIZED` | Players + rule configuration | Initializes match state |
| `CARDS_DEALT` | Opener seat + public card counts (13 each) | Announces match start & 3♦ opener |
| `TURN_CHANGED` | `currentSeat`, `player`, `newTrick` | Updates active seat glow & `"Your Turn"` toast |
| `PLAYER_PLAYED` | `seatNumber`, `playerName`, `combinationType`, `cardIds`, `remainingCards` | Updates center play area & seat card counter |
| `PLAYER_PASSED` | `seatNumber`, `playerName`, `consecutivePasses` | Displays `PASS` badge beside passed seat |
| `TRICK_COMPLETED` | `nextLeaderSeat`, completed trick info | Clears previous trick & highlights new leader |
| `AI_MOVE_STARTED` | `seatNumber`, `playerName`, `aiDifficulty` | Shows `"AI is thinking..."` indicator |
| `AI_MOVE_COMPLETED` | `seatNumber`, `action`, `cardCountPlayed` | Clears thinking indicator |
| `PLAYER_DISCONNECTED` | `seatNumber`, `playerName` | Marks seat Offline without altering private hands |
| `PLAYER_RECONNECTED` | `seatNumber`, `playerName` | Marks seat Online and resumes normal display |
| `GAME_FINISHED` | `winner`, `standings` | Locks Play/Pass controls & opens Finish Transition panel |

## 4. AI Gameplay Integration
- Supported match mixes: **1 Human + 3 AI (Solo)**, **2 Humans + 2 AI**, **3 Humans + 1 AI**, and **4 Humans**.
- Server-side `AuthoritativeGameService.scheduleNextAITurn()` runs non-blocking AI turns through `AITurnController` + `AIDecisionEngine` with a configurable short `thinkDelayMs` (default `550ms` in live server, `0ms` in deterministic tests).
- AI players receive ONLY their own private hand and `publicState`, submit moves through the exact same `MoveValidator` as humans, are guarded against concurrent double-execution (`aiLoopRunning` + `AITurnController._inFlight`), and halt immediately once the match enters `FINISHED` or `CANCELLED`.

## 5. Disconnection & Reconnection Policy (Section 10)
- **During an active match (`IN_GAME`):**
  - If a human player loses connection or refreshes the browser, `markPlayerDisconnected` updates `connectionStatus: 'disconnected'` and broadcasts `PLAYER_DISCONNECTED`.
  - **Seat & Hand Preservation:** The player's seat, token hash, and private hand are preserved intact on the server. Another session can **never** claim or take over their seat.
  - **Disconnected Human on Their Turn:** Because no room setting enables automatic bot takeover, **the server never silently replaces a disconnected human player with an AI**. The table clearly displays `<Player> (Disconnected) — Waiting for player to reconnect...` until the player reconnects (or leaves/cancels).
  - **Verified Reconnection:** Upon reload or network recovery, `RoomService.attemptReconnect()` + `GameService.reconnectGame(gameId)` authenticate using the player's `sessionId` + tab-scoped `sessionToken`, mark the seat `online`, re-subscribe to SSE, and restore **only** that player's exact private hand and latest `publicState`.

## 6. Firebase Configuration Note (100% Free Tier)
- The Firebase project `big-two-club` (`asia-southeast1`) runs on the free **Spark Plan** with Locked Mode (`".read": false, ".write": false`) in `database.rules.json`.
- Real-time multiplayer rooms and matches run through the zero-dependency Node.js HTTP + SSE backend (`npm run server`, proxied via Vite `/api`) at **\$0 cost**, while `AuthoritativeGameService.exportDatabaseSnapshot(gameId)` maintains full Firebase RTDB schema compatibility (`rooms/`, `matches/`, `gameStates/`, `privateHands/`).
