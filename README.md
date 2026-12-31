# BIG TWO CLUB

Browser-based online multiplayer playing card platform by **CONTZ104 / Starless Studio** featuring **Malaysian Big Two (Dai Di)** in a **2D Pixel Art — Black & Gold + Mystic Purple** visual theme.

## Key Architectural Decision: Anonymous Guest System
BIG TWO CLUB has **no registration, no login/logout, no email/password authentication, no Firebase Authentication, and no permanent player accounts or profiles**. Players simply enter a temporary player name when creating or joining a room.

## Phase 1 Technical Foundation
- **Frontend:** HTML5, CSS3, ES Modules, Vite
- **Backend / Realtime:** Firebase Realtime Database + Trusted Backend Validation (`backend/functions/`)
- **Commands:** `npm run dev`, `npm run build`, `npm run preview`, `npm test`

## Documentation (`docs/`)
- [Project Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Firebase Setup Guide](docs/FIREBASE_SETUP.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Anonymous Session Architecture](docs/ANONYMOUS_SESSION.md)
- [Game Mode Registry](docs/GAME_MODE_REGISTRY.md)
- [Security Architecture](docs/SECURITY_ARCHITECTURE.md)
