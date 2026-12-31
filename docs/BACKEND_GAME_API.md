# BIG TWO CLUB — Backend Game API & Public/Private State Structure (Phase 5 & Phase 6)

Reference: `backend/functions/src/game-engine/game-service.js`, `backend/functions/src/server.js`, and `database.rules.json`.

## Public vs. Private Game Data Separation

```text
games/
  {gameId}/
    publicState/        # gameId, roomId, status, currentTurnSeat, players (counts/conn/lastAction only), currentTrick, passStatus, winner, standings
    players/            # seatNumber, playerName, isAI, aiDifficulty, aiPersonality, remainingCards, connectionStatus, lastAction
    privateHands/
      {seatNumber}/     # Isolated server-side hand array — NEVER exposed to other seats or SSE streams
    currentTrick/       # trickNumber, isOpeningPlay, currentCombination, lastPlayedBySeat
    history/            # Publicly played combinations and pass logs
    configuration/      # RuleConfiguration snapshot
```

## HTTP & SSE Endpoints (`backend/functions/src/server.js`)
| Method & Path | Purpose | Security Boundary |
| --- | --- | --- |
| `POST /api/rooms/ai/add` | Host adds up to 3 AI seats (`EASY`/`NORMAL`/`HARD`) | Verified host `sessionToken` |
| `POST /api/rooms/ai/remove` | Host removes an AI seat before match start | Verified host `sessionToken` |
| `POST /api/rooms/start` | Transitions room to `in_game` & starts authoritative `BigTwoEngine` match | Host only, 4 online & ready seats |
| `GET /api/games/:gameId/state` | Returns `publicState` + caller's own `privateHand` + `canPass` | Verified seated `sessionToken` |
| `GET /api/games/:gameId/events` | Real-time SSE stream (`game_snapshot`, `game_update`) | Public state only; zero private hands |
| `POST /api/games/:gameId/play` | Submits `{ sessionId, sessionToken, cardIds, actionId }` | Turn, ownership, combo & replay checks |
| `POST /api/games/:gameId/pass` | Submits `{ sessionId, sessionToken, actionId }` | Turn, non-lead & replay checks |
| `POST /api/games/:gameId/disconnect` | Marks human disconnected while preserving match & private hand | Verified seated `sessionToken` |
| `POST /api/games/:gameId/reconnect` | Reconnects human and restores ONLY their private hand | Verified seated `sessionToken` |
| `POST /api/rooms/return-lobby` | Resets completed match back to waiting lobby preserving seats | Verified seated `sessionToken`, match finished |
| `POST /api/rooms/rematch` | Host starts a fresh authoritative rematch preserving seats | Host `sessionToken`, 4 online seats |
| `GET /api/games/:gameId/result` | Returns authoritative winner, standings & match summary | Verified seated `sessionToken`, match finished |
| `GET /api/rooms/:roomId/chat` | Returns active room chat + system notifications | Verified room member `sessionToken` |
| `GET /api/rooms/:roomId/chat/events` | Real-time SSE stream (`chat_snapshot`, `chat_message`) | Verified room member `sessionToken` |
| `POST /api/rooms/:roomId/chat/send` | Sends validated `text`, `quick_chat`, or `emote` message | Member token, anti-impersonation, rate limit |
| `POST /api/rooms/:roomId/chat/report` | Flags an existing non-system room message | Verified room member `sessionToken` |
| `POST /api/sessions/history-token` | Issues/verifies opaque token bound to guest `sessionId` | Prevents cross-session history theft |
| `GET /api/history` / `GET /api/history/:matchId` | Lists or inspects completed matches for guest session (max 50) | Verified session token |
| `POST /api/history/clear` / `DELETE /api/history` | Clears guest session match history | Verified session token |
| `POST /api/games/solo` | Direct 1 Human vs 3 AI solo match initializer | Valid `sessionId` |

## Authoritative Backend Operations (`AuthoritativeGameService`)
- `createGame({ players, roomId, ruleOverrides, thinkDelayMs, autoScheduleAI, existingTokenHashes })` — Server-shuffles deck with `crypto.randomInt`, deals 13 cards privately per seat, links existing room session tokens.
- `getAuthorizedGameView({ gameId, sessionId, sessionToken })` — Verifies token & returns `publicState` + ONLY caller's own hand.
- `submitHumanMove(...)` / `submitHumanPass(...)` — Enforces token auth, idempotent `actionId` (`409` on duplicate), turn ownership, card ownership, and Malaysian Big Two combination rules.
- `scheduleNextAITurn(gameId)` / `runPendingAITurns(gameId)` — Non-blocking server-side AI turn execution via `AITurnController`.
- `markPlayerDisconnected(...)` / `reconnectPlayer(...)` — Preserves seat and private hand without auto-replacing disconnected humans with AI.
