# BIG TWO CLUB — Database & Security Architecture

Reference: Master GDD Section 16 & `backend/security/database.rules.json`.

## Data Collections (Firebase Realtime Database)

### `/users/{userId}`
- `userId` (string — Firebase Auth UID)
- `username` (string)
- `avatarId` (string)
- `accountStatus` (`"anonymous"` | `"linked"`)
- `createdAt` (timestamp)
- `stats` *(server-written only)*:
  - `totalMatches`, `totalWins`, `totalLosses`, `winRate`, `bestWinningStreak`, `totalCardsPlayed`, `favouriteGameMode`

### `/rooms/{roomId}`
- `roomId` (string)
- `roomCode` (string — 6-character uppercase code)
- `hostId` (string)
- `gameMode` (string — e.g. `"malaysian-big-two"`)
- `status` (`"waiting"` | `"ready"` | `"starting"` | `"in_progress"` | `"completed"` | `"closed"`)
- `createdAt` (timestamp)
- `settings` (`isPrivate`, `hasPassword`, `allowSpectators`, `rulesetId`)

### `/roomCodes/{roomCode}`
- Maps shareable room code → `roomId` for O(1) lookup without exposing the full room directory.

### `/players/{roomId}/{playerId}`
- `playerId`, `username`, `avatarId`, `seatPosition` (`0`–`3`), `readyStatus`, `connectionStatus`, `lastSeenAt`

### `/matches/{matchId}`
- `matchId`, `roomId`, `gameMode`, `status`, `startedAt`, `endedAt`, `winnerId`, `participants` (`{ [uid]: true }`)

### `/gameStates/{matchId}` *(Public Sanitized State)*
- `currentTurnSeat`, `currentPlayerId`, `leadPlayerId`, `currentCombination`, `passCount`, `matchStatus`, `roundNumber`
- `cardCounts`: `{ [playerId]: number }` *(never contains card identities)*

### `/privateHands/{matchId}/{playerId}` *(Strict Private Node)*
- `cards`: array of card codes (e.g. `["3D", "7C", "2S", ...]`)
- **Security Rule:** `.read: "auth != null && auth.uid == $playerId"`, `.write: false` (server-admin writes only).
- Opponents and non-participants can never read or infer another player's cards.
