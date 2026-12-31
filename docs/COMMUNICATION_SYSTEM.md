# BIG TWO CLUB — Room Communication & Chat Security (Phase 7)

## 1. Architecture
In-room communication is strictly **room-scoped** (no cross-room global chat) and operates across both the **Multiplayer Lobby** (`#lobby`) and the **Game Table** (`#game`).
- **Backend Service:** `backend/functions/src/communication/chat-service.js` (`RoomChatService`)
- **Frontend Service:** `src/services/communication/chat-service.js` (`ClientChatService`)
- **Reusable UI (`src/components/communication/`):** `ChatPanel`, `ChatMessage`, `ChatInput`, `QuickChatPanel`, `EmotePicker`, `SystemNotification`.
- **Unobtrusive Mobile UX:** Inside `#game`, `ChatPanel` starts collapsed with a live unread badge so it never covers cards or Play/Pass buttons on desktop, tablet, or `360px–430px` mobile viewports.

## 2. Supported Message Types
1. **Text Messages (`text`):** Plain text up to `160` characters, trimmed and stripped of control characters.
2. **Predefined Quick Chat (`quick_chat`):** Server-validated whitelist (`Good game!`, `Nice move!`, `Your turn!`, `Well played!`, `Good luck!`, `Thanks!`, `Let's play again!`).
3. **Original Pixel-Art Emotes (`emote`):** Non-offensive predefined pixel emotes (`Crown`, `Ace Spade`, `Hot Hand`, `Well Played`, `Starless`, `Close Call`) — custom image uploads are disallowed.
4. **Trusted System Notifications (`system`):** Generated strictly by backend room & game events (player joined/left/disconnected/reconnected, game started, game finished, winner announced, rematch started).

## 3. Chat Security & Moderation Controls
- **Room Membership Authorization:** Every `/api/rooms/:roomId/chat*` request verifies `sessionId` + `sessionToken` via `RoomManagerBackend.verifyRoomMember()`. Non-members receive `403`.
- **Anti-Impersonation:** Sender display name (`senderName`) and seat number are always pulled from the authoritative backend seat record. Any client request attempting `messageType: 'system'` is rejected with `403 SYSTEM_MESSAGE_FORBIDDEN`.
- **XSS / Script Injection Defense:** All rendered chat names and text pass through `escapeHtml()`.
- **Rate Limiting:** Sliding-window per-session limit (default `5` messages per `5` seconds; returns `429 RATE_LIMITED`).
- **Moderation Primitives:** Players can **Mute** another player locally for the room session or **Flag/Report** a message (`POST /api/rooms/:roomId/chat/report`). Clients cannot delete other players' messages.
- **Audio Notification Mute:** Chat ping & victory sounds strictly obey `SettingsManager` (`muteAll` & `sfxVolume`).

## 4. Database Schema (`roomMessages/`)
```text
roomMessages/
  {roomId}/
    {messageId}/
      senderSessionId
      senderName
      messageType       # "text" | "quick_chat" | "emote" | "system"
      messageContent
      emoteId
      timestamp         # server-generated timestamp
```
Direct client reads/writes to `roomMessages/` remain denied by default in `database.rules.json`.
