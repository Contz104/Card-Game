# BIG TWO CLUB — Anonymous Guest Session Architecture (Phase 3)

## Design Philosophy
BIG TWO CLUB uses an **Anonymous Guest System**:
- **No registration, no login, no logout, no email/password, no Firebase Auth, and no permanent player profile.**
- Players simply enter a temporary display name (`2–16` characters) when creating or joining a room.

## Guest Session Data Model (`src/services/session/session-manager.js`)

| Field | Type | Description |
| --- | --- | --- |
| `sessionId` | `string` | Cryptographically random anonymous ID (`sess_<uuid>`) |
| `playerName` | `string` | Temporary room display name (preserved between Create Room & Join Room) |
| `createdAt` | `number` | Epoch ms timestamp when created |
| `lastActiveAt` | `number` | Epoch ms timestamp of latest activity (checked against 24h TTL) |
| `currentRoom` | `string \| null` | Last known room ID (prepared for Phase 4 reconnection) |
| `connectionStatus` | `string` | `"online"`, `"reconnecting"`, or `"offline"` |
| `sessionStatus` | `string` | `INITIALIZING`, `GUEST_READY`, `ENTERING_ROOM`, `IN_ROOM`, `RECONNECTING`, or `EXPIRED` |

## Event Bus Lifecycle Events (`SESSION_EVENTS`)
- `SESSION_CREATED`
- `SESSION_RESTORED`
- `PLAYER_NAME_UPDATED`
- `SESSION_EXPIRED`
- `SESSION_CLEARED`
- `SESSION_RECONNECTING`

## Storage & Security Rules (`session-storage.js` + `player-name-manager.js`)
- `SessionStorage` persists only the 7 whitelisted non-sensitive session fields in `localStorage` and falls back gracefully to in-memory storage if browser storage is blocked.
- Sensitive keys (`cards`, `privateHand`, `token`, `sessionToken`, `password`, `secret`, `apiKey`) are explicitly rejected from local storage.
- `PlayerNameManager` trims whitespace, allows internal spaces, enforces `2–16` characters, blocks control characters and HTML injection (`<`, `>`, `javascript:`, `on*=`), and renders names via `textContent` / escaped strings only.
- A client-generated `sessionId` is **never** trusted as authorization for room access; Phase 4 adds server-issued session tokens verified by `backend/functions/src/shared/session-validator.js`.
