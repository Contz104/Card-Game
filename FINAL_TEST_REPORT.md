# BIG TWO CLUB — Final Test & Verification Report

**Live URL:** https://contz104.github.io/Card-Game/  
**Stack:** GitHub Pages + Vite ES Modules + Firebase Spark (Free Plan: Realtime Database + Invisible Anonymous Auth)

## Verified Systems
- **Anonymous Guest Sessions:** Zero registration, zero login/logout UI, zero permanent profiles; silent `signInAnonymously()` for Firebase security rules.
- **52-Card Malaysian Big Two Engine:** Full deck integrity, `3♦` opening rule, Single / Pair / Three of a Kind / Straight / Flush (suit-first tiebreak) / Full House / Four of a Kind / Straight Flush, 3-pass trick reset, winner detection.
- **AI Player System:** Easy, Normal, and Hard AI personalities (`Shadow`, `Phantom`, `Raven`, `Eclipse`, `Specter`, `Viper`) validated across Solo (`1H+3AI`) and Mixed (`2H+2AI`, `3H+1AI`) matches.
- **4-Seat Multiplayer Rooms & Live Sync:** Atomic room code creation & seat join transactions, Ready toggle, Add/Remove AI, Host transfer, Rematch, Return to Lobby, and `onDisconnect()` presence tracking.
- **Results, Guest Match History & Room Chat:** Authoritative standings, 50-match guest session history cap with filters/sort/expiry cleanup, XSS-escaped Room Chat, Quick Chat, Pixel Emotes & System Notifications.
- **Security Rules (`database.rules.json`):** Default-deny root (`.read: false, .write: false`), `auth != null`, strict `privateHands/$matchId/$uid` owner-only reads (`auth.uid === $uid`), immutable `turnActions`, and room-member-only anti-impersonation chat rules.
- **Responsive UI Audit:** Verified `0px` horizontal overflow across `1440×900`, `768×1024`, `390×844`, and `360×800` viewports with zero console errors.
