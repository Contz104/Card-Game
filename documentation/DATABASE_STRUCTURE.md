# BIG TWO CLUB — Firebase Realtime Database Structure & Security

Reference: `database.rules.json` at project root.

## Schema Overview

```text
users/
  {userId}/
    username            # string (2–24 chars)
    avatar              # string (avatar asset ID)
    createdAt           # server timestamp
    statistics          # read-only to client; server-written only

statistics/
  {userId}/
    totalMatches        # number (server-written)
    totalWins           # number (server-written)
    totalLosses         # number (server-written)
    winRate             # number (server-written)
    bestWinningStreak   # number (server-written)
    totalCardsPlayed    # number (server-written)
    favouriteGameMode   # string (server-written)

rooms/
  {roomId}/
    roomCode            # 6-char uppercase code
    hostId              # Firebase UID of room host
    gameMode            # e.g. "big-two"
    status              # waiting | ready | starting | in_progress | completed | closed
    createdAt           # server timestamp
    settings            # { isPrivate, hasPassword, rulesetId }
    players/
      {userId}/
        username
        avatar
        seatPosition    # 0..3
        readyStatus
        connectionStatus

roomCodes/
  {roomCode}: "{roomId}"

matches/
  {matchId}/
    roomId
    gameMode
    status              # active | completed | aborted
    startedAt
    endedAt
    winnerId
    participants/
      {userId}: true

gameStates/
  {matchId}/
    currentTurn         # seat index 0..3
    currentPlayerId     # Firebase UID
    currentCombination  # sanitized public play object
    passCount           # 0..3
    cardCounts/         # { [userId]: remainingCount } — NEVER card identities
    status

privateHands/
  {matchId}/
    {playerId}/
      cards             # array of card IDs visible ONLY to auth.uid == $playerId
```

## Public vs. Private Data Ownership

| Node | Client Read | Client Write | Authoritative Owner |
| --- | --- | --- | --- |
| Root (`/`) | **Denied** | **Denied** | Backend |
| `/users/{userId}` | Authenticated users | Only `auth.uid == $userId` (excluding `statistics`) | Player (profile) / Backend (stats) |
| `/statistics/{userId}` | Authenticated users | **Denied** | Trusted Backend |
| `/rooms/{roomId}` | Room members or waiting rooms | **Denied** | Trusted Backend |
| `/matches/{matchId}` | Match participants only | **Denied** | Trusted Backend |
| `/gameStates/{matchId}` | Match participants only | **Denied** | Trusted Backend |
| `/privateHands/{matchId}/{playerId}` | **ONLY `auth.uid == $playerId`** | **Denied** | Trusted Backend |

## Operations Requiring Trusted Backend Execution

1. Generating unique room codes and validating room capacity (max 4 players).
2. Shuffling the 52-card deck securely (deck order is never written to any public node).
3. Dealing 13 cards privately to `/privateHands/{matchId}/{playerId}`.
4. Validating card ownership, Malaysian Big Two combinations, turn order, pass resets, and win conditions.
5. Recording completed matches and updating `/statistics/{userId}`.
