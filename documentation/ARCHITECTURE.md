# BIG TWO CLUB — System Architecture

## Architectural Layers

BIG TWO CLUB separates responsibilities into five strict layers so UI, platform services, individual card games, and trusted server logic remain cleanly decoupled:

### 1. Application Core (`src/core/`, `src/app/`, `src/config/`)
- **`app-config.js` & `environment.js`:** Separate `development` and `production` configs, feature flags, and theme constants.
- **`event-bus.js`:** Pub/sub communication (`subscribe`, `unsubscribe`, `emit`, `clear`) to avoid tight cross-module coupling.
- **`state-manager.js`:** Controlled immutable state snapshots (`getState`, `select`, `update`, `subscribe`).
- **`error-handler.js`:** Normalizes `APPLICATION`, `FIREBASE`, `NETWORK`, and `VALIDATION` errors into safe user-facing messages.
- **`logger.js`:** Level-aware logging (`debug`, `info`, `warn`, `error`) that automatically suppresses verbose debug logs in production.
- **`app.js`, `navigation.js`, `lifecycle.js`:** Executes the deterministic 9-step startup sequence, manages SPA hash routes, and attaches global error/resize/network listeners.

### 2. UI Layer (`src/pages/`, `src/components/`, `src/styles/`, `src/assets/`)
- Responsible strictly for rendering views, managing modals/toasts, accessibility toggles, responsive layout adaptation, and pixel-art asset loading (`AssetManager`).
- Never performs authoritative game validation or writes directly to restricted match nodes.

### 3. Service Layer (`src/services/`)
- **`services/firebase/`:** Singleton `FirebaseAppService` (with duplicate initialization prevention), `FirebaseAuthAdapter`, and `FirebaseDatabaseAdapter`.
- **`authentication-service.js`, `room-service.js`, `match-service.js`:** Clean service boundaries insulating the UI from underlying database/transport details.

### 4. Game Mode Layer (`src/game-modes/`)
- **`shared/game-mode-interface.js`:** Enforces a uniform contract (`id`, `name`, `description`, `minPlayers`, `maxPlayers`, `status`, `config`, `init`, `cleanup`).
- **`game-mode-registry.js`:** Validates and registers modes, prevents duplicate IDs, lists available/reserved modes, and manages mode lifecycle transitions.
- **`big-two/`:** Self-contained Malaysian Big Two module (`index.js`, `config/`, `rules/`, `engine/`, `ui/`), registered as `planned` in Phase 1.

### 5. Trusted Backend Layer (`backend/functions/`, `database.rules.json`)
- Sole authority for room creation, room codes, player seat assignment, secure card shuffling, private hand dealing, turn/combination validation, win detection, and player statistics.

## Startup Data Flow

1. Load environment & application config (`environment.js`, `app-config.js`)
2. Initialize core modules (`Logger`, `EventBus`, `ErrorHandler`, `StateManager`, `LifecycleManager`)
3. Safely initialize Firebase if `VITE_FIREBASE_*` keys exist (otherwise stay cleanly in local foundation mode)
4. Instantiate Auth, Room, and Match services
5. Register `big-two` into `GameModeRegistry`
6. Initialize `AssetManager` and preload core pixel-art assets
7. Mount `NavigationManager` and route views
8. Render responsive shell into `#app`
9. Reflect accurate status (`Local Foundation` vs `Firebase Ready`) in UI state and header pill
