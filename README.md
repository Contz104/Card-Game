# BIG TWO CLUB

**Play Live:** https://contz104.github.io/Card-Game/

Browser-based online multiplayer playing card platform by **CONTZ104 / Starless Studio** featuring **Malaysian Big Two (Dai Di)** in a **2D Pixel Art — Black & Gold + Mystic Purple** visual theme.

## Key Architectural Decision: Anonymous Guest System
BIG TWO CLUB has **no registration, no login/logout, no email/password authentication, no Firebase Authentication, and no permanent player accounts or profiles**. Players simply enter a temporary player name when creating or joining a room.

## Technology Stack & Commands
- **Frontend:** HTML5, CSS3, ES Modules, Vite
- **Backend / Realtime:** Node.js Authoritative Room & Game Engine + Firebase Realtime Database
- **Local Commands:**
  - `npm run server` — Start authoritative room/game server (`http://127.0.0.1:8787`)
  - `npm run dev` — Start Vite dev server (`http://127.0.0.1:5173`)
  - `npm test` — Run all automated unit, integration, engine, and AI tests
  - `npm run build` — Build production bundle (`dist/`)
  - `npm run preview` — Preview compiled production bundle

## Documentation (`docs/`)
- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Firebase Setup Guide](docs/FIREBASE_SETUP.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Anonymous Session Architecture](docs/ANONYMOUS_SESSION.md)
- [Game Mode Registry](docs/GAME_MODE_REGISTRY.md)
- [Security Architecture](docs/SECURITY_ARCHITECTURE.md)
- [Pixel Card System](docs/CARD_SYSTEM.md)
- [Malaysian Big Two Rules](docs/BIG_TWO_RULES.md)
- [Game Engine Architecture](docs/GAME_ENGINE_ARCHITECTURE.md)
- [AI Player System & Difficulties](docs/AI_PLAYER_SYSTEM.md)
- [Backend Game API](docs/BACKEND_GAME_API.md)
- [Game Table & Responsive UI](docs/GAME_TABLE.md)
- [Multiplayer Gameplay, Real-Time Sync & Reconnection](docs/MULTIPLAYER_GAMEPLAY.md)
- [Phase 6 Integration Guide](docs/PHASE6_INTEGRATION_GUIDE.md)
- [Results System & Match History](docs/RESULTS_AND_HISTORY.md)
- [Room Communication & Chat Security](docs/COMMUNICATION_SYSTEM.md)
- [Phase 7 Integration Guide](docs/PHASE7_INTEGRATION_GUIDE.md)
- [Phase 8 Integration Guide](docs/PHASE8_INTEGRATION_GUIDE.md)
- [Security Audit & Data Privacy Report](docs/SECURITY_AUDIT_REPORT.md)
- [Performance, Stability, AI & Compatibility Report](docs/PERFORMANCE_AND_STABILITY_REPORT.md)
- [Production Deployment & Troubleshooting Guide](docs/DEPLOYMENT_AND_OPERATIONS_GUIDE.md)
