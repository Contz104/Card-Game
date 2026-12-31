# BIG TWO CLUB

**Play Live:** https://contz104.github.io/Card-Game/

Online multiplayer **Malaysian Big Two (Dai Di)** playing card game by **CONTZ104 / Starless Studio** in **2D Pixel Art (Black, Gold & Mystic Purple)**.

## Architecture (100% Free — Zero Paid Servers)
- **Hosting:** GitHub Pages (auto-deploys Vite static bundle via `.github/workflows/static.yml`)
- **Multiplayer Backend:** Firebase Spark Free Plan (**Realtime Database + Invisible Anonymous Auth** — no registration, no login screen, no billing, no Blaze plan)
- **Features:**
  - Instant 4-Player Rooms with 6-character shareable Room Codes
  - Play with friends (`4H`, `3H+1AI`, `2H+2AI`) or Solo vs 3 AI (`EASY`, `NORMAL`, `HARD`)
  - Complete Malaysian Big Two rules (`3♦` opening, `♦ < ♣ < ♥ < ♠`, `3 < ... < A < 2`, all 5-card combinations)
  - Real-time Room Chat, Quick Chat, Pixel Emotes & System Notifications
  - Post-Match Results, Play Again (Rematch), Return to Lobby & Guest Match History (max 50 matches)
  - Responsive Desktop, Tablet & Mobile (360px–1920px)

## Local Development
```bash
npm install
npm run dev
npm test
npm run build
```

## Firebase Spark Console Setup (One-Time, Free)
1. Enable **Anonymous** sign-in in Firebase Console → Authentication → Sign-in method.
2. Paste `database.rules.json` into Firebase Console → Realtime Database → Rules → **Publish**.
