# BIG TWO CLUB — Firebase Realtime Database Schema (Phase 3)

Reference: `database.rules.json` (deny-by-default).

## Public & Session Data Nodes

```text
sessions/
  {sessionId}/
    playerName          # Temporary guest name (2–16 chars, sanitized)
    createdAt           # Epoch timestamp (ms)
    lastActiveAt        # Epoch timestamp (ms)
    currentRoom         # Active roomId or null
    connectionStatus    # "online" | "reconnecting" | "offline"
    sessionStatus       # "INITIALIZING" | "GUEST_READY" | "ENTERING_ROOM" | "IN_ROOM" | "RECONNECTING" | "EXPIRED"

rooms/
  {roomId}/
    roomCode            # 6-character uppercase shareable code
    status              # "waiting" | "ready" | "in_progress" | "completed" | "closed"
    createdAt           # Epoch timestamp (ms)
    hostSessionId       # Authoritative host session ID
    players/
      {sessionId}/
        playerName
        seatPosition    # 0..3
        readyStatus
        connectionStatus
        cardCount       # Public count only — NEVER actual card identities
    gameState/
      currentTurn
      currentCombination
      passCount
      status
```

## Isolated Private Player Hands Node

```text
privateHands/
  {roomId}/
    {sessionId}/
      cards             # Private 13-card array — strictly separated from rooms/
```

## Separation Rule
- **Public room state** (`rooms/{roomId}`) NEVER stores card faces belonging to individual players or the shuffled deck order.
- **Private hands** (`privateHands/{roomId}/{sessionId}`) are blocked from direct client RTDB reads/writes (`".read": false, ".write": false`) and delivered strictly per verified session token through the trusted backend.
