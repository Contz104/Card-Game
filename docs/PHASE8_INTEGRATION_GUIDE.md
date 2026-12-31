# BIG TWO CLUB — Phase 8 Integration Guide (Polish, Production Hardening & Release QA)

With Phases 1–7 complete, BIG TWO CLUB now supports the entire end-to-end anonymous multiplayer Malaysian Big Two loop:
- Main Menu & Pixel-Art UI (`#home`, `#game-modes`, `#help`, Settings)
- Anonymous Guest Sessions (`SessionManager` + `PlayerNameManager`)
- 4-Seat Multiplayer Rooms & Lobby with 0–3 AI Opponents (`#lobby`)
- Live Authoritative Malaysian Big Two Game Table (`#game`)
- Post-Match Results, Rematch & Return to Lobby (`#results`)
- Anonymous Guest Match History (`#history`, max 50 matches, filters/sort/details)
- Real-Time Room Chat, Quick Chat, Pixel Emotes & System Notifications

## Recommended Phase 8 Focus Areas
1. **Production Deployment & Hosting:**
   - Deploy static frontend (`dist/`) to GitHub Pages / Firebase Hosting (free tier).
   - Deploy `backend/functions/src/server.js` to a free-tier Node.js host and configure `VITE_ROOM_API_URL` for live internet play.
   - Optionally wire Firebase Admin SDK persistence in `backend/functions/src/` for durable RTDB storage under the existing Locked Mode security rules (`database.rules.json`).
2. **Accessibility, Performance & Final Polish:**
   - Keyboard shortcuts on the Game Table (`Enter` to Play, `P` to Pass, `Escape` to Clear selection).
   - Cross-browser live visual QA (Chrome, Edge, Firefox, Safari, iOS/Android mobile).
   - Final Lighthouse & bundle audit.
