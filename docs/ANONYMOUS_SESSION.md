# BIG TWO CLUB — Anonymous Guest Session Architecture

## Design Philosophy
BIG TWO CLUB has **no registration, no login/logout, no email/password authentication, no Firebase Authentication, and no permanent player accounts or profile editing**. Players simply enter a temporary `playerName` when creating or joining a room.

## Session Data Model (`src/services/session/session-manager.js`)

| Field | Type | Description |
| --- | --- | --- |
| `sessionId` | `string` | Unique client-generated anonymous identifier (`sess_<uuid>`) |
| `playerName` | `string` | Temporary display name (empty until entered for a room) |
| `createdAt` | `number` | Epoch ms timestamp when the guest session was created |
| `lastActiveAt` | `number` | Epoch ms timestamp of latest activity (used for TTL expiry) |
| `currentRoom` | `string \| null` | Active room ID if participating in a room |
| `connectionStatus` | `string` | `"online"`, `"reconnecting"`, or `"offline"` |

## Supported SessionManager Operations
1. **`createSession({ playerName })`** — Generates a fresh guest session and stores it locally.
2. **`restoreSession()`** — Loads a valid, non-expired session from `localStorage`; automatically purges expired or malformed records.
3. **`initializeSession()`** — Restores an existing valid session or creates a new one transparently on startup.
4. **`updatePlayerName(rawName)`** — Validates (2–20 safe chars) and updates temporary player name.
5. **`setConnectionStatus(status)`** — Tracks online, reconnecting, and offline transitions.
6. **`clearExpiredSession()`** — Cleans up expired local session data past the configured TTL (default 24h).
7. **`prepareReconnection()`** — Marks status as `reconnecting` and returns `{ canReconnect, payload }` for trusted backend verification.

## Security Boundary
A client-generated `sessionId` in `localStorage` is **NOT proof of identity**. When online rooms and matches are wired in later phases, the trusted backend issues an opaque **session token** upon room join/create and verifies that token on every host action, card play, pass, reconnection, and private hand fetch.
