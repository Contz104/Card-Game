# BIG TWO CLUB — Backend Game API & Public/Private State Structure

Reference: `backend/functions/src/game-engine/game-service.js` and `database.rules.json`.

## Public vs. Private Game Data Separation

```text
games/
  {gameId}/
    publicState/        # gameId, status, currentTurnSeat, players (counts only), currentTrick, passStatus, winner
    players/            # seatNumber, playerName, isAI, aiDifficulty, aiPersonality, remainingCards
    privateHands/
      {seatNumber}/     # Isolated server-side hand array — NEVER exposed to other seats
    currentTrick/       # trickNumber, isOpeningPlay, currentCombination, lastPlayedBySeat
    history/            # Publicly played combinations and pass logs
    configuration/      # RuleConfiguration snapshot
```

## Authoritative Backend Operations (`AuthoritativeGameService`)
- `createGame({ players, ruleOverrides })` — Server-shuffles deck with `crypto.randomInt`, deals 13 cards privately per seat, issues per-human `sessionToken`.
- `createSoloGame({ sessionId, playerName, aiDifficulty })` — Starts a 1 Human vs 3 AI match immediately.
- `getPublicGameState(gameId)` — Returns sanitized public state (zero private card faces).
- `getAuthorizedPlayerHand({ gameId, sessionId, sessionToken })` — Verifies token & returns ONLY caller's own hand.
- `submitHumanMove({ gameId, sessionId, sessionToken, cardIds, actionId })` — Enforces token auth, idempotent `actionId` duplicate-action rejection, turn ownership, card ownership, and Big Two combination rules.
- `submitHumanPass({ gameId, sessionId, sessionToken, actionId })` — Validates pass legality and 3-pass trick reset.
- `executeNextAITurn(gameId)` / `runPendingAITurns(gameId)` — Server-side AI turn execution.

## Room AI Configuration Endpoints (`backend/functions/src/server.js`)
- `POST /api/rooms/ai/add` — Host adds up to 3 AI seats (`difficulty`, optional `personality`) to a waiting room.
- `POST /api/rooms/ai/remove` — Host removes an AI seat from a waiting room.
