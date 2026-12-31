import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP_CONFIG, APP_ROUTES, THEME_COLORS, createAppConfig } from '../src/config/app-config.js';
import { readFirebaseConfig, validateFirebaseConfig } from '../src/config/firebase-config.js';
import { EventBus } from '../src/core/event-bus.js';
import { StateManager } from '../src/core/state-manager.js';
import { AppError, ERROR_CATEGORIES, ErrorHandler } from '../src/core/error-handler.js';
import { Logger } from '../src/core/logger.js';
import { GameModeRegistry, RESERVED_FUTURE_SLOTS } from '../src/game-modes/game-mode-registry.js';
import { GAME_MODE_STATUS } from '../src/game-modes/shared/game-mode-interface.js';
import { BIG_TWO_GAME_MODE } from '../src/game-modes/big-two/index.js';
import { FirebaseAppService, FIREBASE_INIT_STATUS } from '../src/services/firebase/firebase-app.js';
import { AssetManager } from '../src/assets/asset-manager.js';
import { BigTwoClubApp } from '../src/app/app.js';
import { generateId } from '../src/utils/id-generator.js';
import { validateRoomCode, validateUsername } from '../src/utils/validators.js';
import { detectDeviceProfile } from '../src/utils/device-detection.js';
import { backendHandlers } from '../backend/functions/src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// ============================================================================
// TEST 2 — MODULE ARCHITECTURE
// ============================================================================

test('TEST 2.1: EventBus supports subscribe, emit, unsubscribe, and clear', () => {
  const bus = new EventBus();
  const received = [];

  const unsubscribe = bus.subscribe('card:event', (payload) => received.push(payload));
  assert.equal(bus.listenerCount('card:event'), 1);

  assert.equal(bus.emit('card:event', { step: 1 }), 1);
  assert.deepEqual(received, [{ step: 1 }]);

  unsubscribe();
  assert.equal(bus.listenerCount('card:event'), 0);
  assert.equal(bus.emit('card:event', { step: 2 }), 0);

  bus.subscribe('a', () => {});
  bus.subscribe('b', () => {});
  bus.clear();
  assert.equal(bus.listenerCount('a'), 0);
  assert.equal(bus.listenerCount('b'), 0);
});

test('TEST 2.2: StateManager supports immutable reads, controlled updates, and subscriptions', () => {
  const store = new StateManager({ count: 0, mode: 'big-two' });
  const snapshot = store.getState();
  snapshot.count = 999; // Mutating snapshot must not corrupt store
  assert.equal(store.getState().count, 0);

  const updates = [];
  const unsub = store.subscribe((next, prev) => updates.push({ next, prev }));

  store.update((s) => ({ count: s.count + 1 }));
  assert.equal(store.select((s) => s.count), 1);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].prev.count, 0);
  assert.equal(updates[0].next.count, 1);

  unsub();
  store.update({ count: 2 });
  assert.equal(updates.length, 1);
  assert.throws(() => store.update('invalid'), /plain object/);
});

test('TEST 2.3: ErrorHandler categorizes Application, Firebase, Network, and Validation errors', () => {
  const bus = new EventBus();
  const emitted = [];
  bus.subscribe('error:reported', (e) => emitted.push(e));

  const silentSink = { debug() {}, info() {}, warn() {}, error() {} };
  const logger = new Logger({ sink: silentSink, level: 'debug' });
  const handler = new ErrorHandler({ logger, eventBus: bus });

  const fbErr = handler.handle({ code: 'auth/network-request-failed', message: 'Firebase auth error' }, { context: 'auth' });
  assert.equal(fbErr.category, ERROR_CATEGORIES.FIREBASE);

  const netErr = handler.handle(new Error('Network timeout while fetching'), { context: 'net' });
  assert.equal(netErr.category, ERROR_CATEGORIES.NETWORK);

  const valErr = handler.handle(
    new AppError('Bad room code', { category: ERROR_CATEGORIES.VALIDATION, userMessage: 'Invalid room code.' }),
    { context: 'room' }
  );
  assert.equal(valErr.category, ERROR_CATEGORIES.VALIDATION);
  assert.equal(valErr.userMessage, 'Invalid room code.');
  assert.equal(emitted.length, 3);
});

test('TEST 2.4: Logger supports all levels and disables debug output in production', () => {
  const captured = [];
  const sink = {
    debug: (...args) => captured.push(['debug', ...args]),
    info: (...args) => captured.push(['info', ...args]),
    warn: (...args) => captured.push(['warn', ...args]),
    error: (...args) => captured.push(['error', ...args]),
  };

  const devLogger = new Logger({ level: 'debug', isProduction: false, sink });
  assert.equal(devLogger.debug('dev debug'), true);
  assert.equal(devLogger.info('dev info'), true);

  const prodLogger = new Logger({ level: 'debug', isProduction: true, sink });
  assert.equal(prodLogger.debug('should be suppressed'), false);
  assert.equal(prodLogger.warn('prod warning'), true);
  assert.equal(prodLogger.error('prod error'), true);
  assert.equal(captured.filter((c) => c[0] === 'debug').length, 1);
});

test('TEST 2.5: BigTwoClubApp executes all 9 startup steps gracefully without Firebase credentials', async () => {
  const app = new BigTwoClubApp({ envOverrides: { VITE_APP_ENV: 'development', VITE_LOG_LEVEL: 'silent' } });
  const result = await app.start({ envOverrides: { VITE_APP_ENV: 'development' } });

  assert.equal(result.status, 'ready_local_foundation');
  assert.equal(result.firebaseStatus, FIREBASE_INIT_STATUS.NOT_CONFIGURED);
  assert.equal(result.steps.length, 9);
  assert.equal(app.gameModeRegistry.has('big-two'), true);
  assert.equal(app.stateManager.getState().activeRoute, APP_ROUTES.HOME);
  assert.match(generateId('req'), /^req_[a-z0-9]+$/);
  assert.equal(validateRoomCode('abc123').valid, true);
  assert.equal(validateUsername('CONTZ104').valid, true);
});

// ============================================================================
// TEST 3 — GAME MODE REGISTRY
// ============================================================================

test('TEST 3: GameModeRegistry registers Malaysian Big Two, lists modes, checks missing, and prevents duplicates', async () => {
  const registry = new GameModeRegistry();

  // Register Malaysian Big Two
  const registered = registry.register(BIG_TWO_GAME_MODE);
  assert.equal(registered.id, 'big-two');
  assert.equal(registered.name, 'Malaysian Big Two');
  assert.equal(registered.status, GAME_MODE_STATUS.PLANNED);
  assert.equal(registered.minPlayers, 4);
  assert.equal(registered.maxPlayers, 4);

  // Retrieve registered mode
  assert.equal(registry.get('big-two')?.name, 'Malaysian Big Two');
  assert.equal(registry.has('big-two'), true);

  // List available modes (none playable yet in Phase 1 since big-two is 'planned')
  assert.equal(registry.listAvailable().length, 0);
  assert.equal(registry.isAvailable('big-two'), false);
  assert.equal(registry.listWithReservedSlots().length, 1 + RESERVED_FUTURE_SLOTS.length);

  // Check missing game mode
  assert.equal(registry.get('poker'), null);
  assert.equal(registry.isAvailable('poker'), false);
  await assert.rejects(() => registry.load('poker'), /not registered/);

  // Duplicate registration prevention
  assert.throws(() => registry.register(BIG_TWO_GAME_MODE), /Duplicate game mode registration/);

  // Lifecycle init & cleanup
  const initRes = await registry.load('big-two', { env: 'test' });
  assert.equal(initRes.engine.implemented, false);
  assert.equal(registry.getActiveModeId(), 'big-two');
  await registry.unloadActive();
  assert.equal(registry.getActiveModeId(), null);
});

// ============================================================================
// TEST 4 — FIREBASE CONFIGURATION
// ============================================================================

test('TEST 4: FirebaseAppService handles missing config, initializes cleanly, and prevents duplicate initialization', () => {
  // Missing config
  const emptyConfig = readFirebaseConfig({});
  assert.equal(validateFirebaseConfig(emptyConfig).isConfigured, false);

  const unconfiguredService = new FirebaseAppService();
  const unconfiguredRes = unconfiguredService.initialize({ envOverrides: {} });
  assert.equal(unconfiguredRes.status, FIREBASE_INIT_STATUS.NOT_CONFIGURED);
  assert.equal(unconfiguredRes.app, null);
  assert.equal(unconfiguredRes.missingKeys.length, 5);

  // Valid config with injectable SDK verifies singleton & duplicate-init prevention
  let initCalls = 0;
  const mockApps = [];
  const mockSdk = {
    getApps: () => mockApps,
    initializeApp: (cfg, name) => {
      initCalls += 1;
      const appObj = { name, options: cfg };
      mockApps.push(appObj);
      return appObj;
    },
  };

  const validConfig = {
    apiKey: 'test-key',
    authDomain: 'test.firebaseapp.com',
    databaseURL: 'https://test-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'test-project',
    appId: '1:123:web:abc',
  };

  const fbService = new FirebaseAppService({ sdk: mockSdk });
  const first = fbService.initialize({ config: validConfig });
  assert.equal(first.status, FIREBASE_INIT_STATUS.INITIALIZED);
  assert.equal(first.reused, false);
  assert.equal(initCalls, 1);

  // Second initialize call on same service reuses instance
  const second = fbService.initialize({ config: validConfig });
  assert.equal(second.status, FIREBASE_INIT_STATUS.INITIALIZED);
  assert.equal(second.reused, true);
  assert.equal(initCalls, 1);

  // Second service instance seeing same appName in getApps() also avoids duplicate initializeApp
  const otherService = new FirebaseAppService({ sdk: mockSdk });
  const third = otherService.initialize({ config: validConfig });
  assert.equal(third.status, FIREBASE_INIT_STATUS.INITIALIZED);
  assert.equal(third.reused, true);
  assert.equal(initCalls, 1);
});

// ============================================================================
// TEST 5 — RESPONSIVE & ASSET FOUNDATION
// ============================================================================

test('TEST 5: Responsive viewport detection, CSS breakpoints, palette tokens, and pixel assets exist', async () => {
  // Verify exact theme colors
  assert.equal(THEME_COLORS.primaryBlack, '#0B0B0B');
  assert.equal(THEME_COLORS.darkBackground, '#121018');
  assert.equal(THEME_COLORS.gold, '#D6AD55');
  assert.equal(THEME_COLORS.mysticPurple, '#7137A8');
  assert.equal(THEME_COLORS.darkPurple, '#241535');
  assert.equal(THEME_COLORS.white, '#F5F2EA');
  assert.equal(THEME_COLORS.secondaryGrey, '#85818C');

  // Verify all 5 required viewport widths classify cleanly
  assert.equal(detectDeviceProfile({ innerWidth: 1920, innerHeight: 1080 }).category, 'desktop');
  assert.equal(detectDeviceProfile({ innerWidth: 1366, innerHeight: 768 }).category, 'laptop');
  assert.equal(detectDeviceProfile({ innerWidth: 768, innerHeight: 1024 }).category, 'tablet');
  assert.equal(detectDeviceProfile({ innerWidth: 390, innerHeight: 844 }).category, 'mobile');
  assert.equal(detectDeviceProfile({ innerWidth: 360, innerHeight: 800 }).category, 'mobile');

  // Verify responsive CSS contains overflow guard, mobile breakpoints, and reduced motion
  const responsiveCss = await fs.readFile(path.join(ROOT_DIR, 'src/styles/responsive.css'), 'utf8');
  const variablesCss = await fs.readFile(path.join(ROOT_DIR, 'src/styles/variables.css'), 'utf8');
  const resetCss = await fs.readFile(path.join(ROOT_DIR, 'src/styles/reset.css'), 'utf8');
  assert.match(resetCss, /overflow-x:\s*hidden/);
  assert.match(variablesCss, /prefers-reduced-motion/);
  assert.match(responsiveCss, /max-width:\s*1366px/);
  assert.match(responsiveCss, /max-width:\s*768px/);
  assert.match(responsiveCss, /max-width:\s*400px/);

  // Verify every asset in AssetManager manifest exists under public/
  const assets = new AssetManager();
  for (const key of assets.listAssets()) {
    const rel = assets.getPath(key).replace(/^\.\//, '');
    await assert.doesNotReject(() => fs.access(path.join(ROOT_DIR, 'public', rel)), `Missing public asset: ${rel}`);
  }
});

// ============================================================================
// TEST 6 — SECURITY FOUNDATION
// ============================================================================

test('TEST 6: Security rules deny by default, isolate privateHands, and protect env secrets', async () => {
  const rulesRaw = await fs.readFile(path.join(ROOT_DIR, 'database.rules.json'), 'utf8');
  const rules = JSON.parse(rulesRaw);

  assert.equal(rules.rules['.read'], false);
  assert.equal(rules.rules['.write'], false);
  assert.equal(rules.rules.privateHands.$matchId.$playerId['.read'], 'auth != null && auth.uid == $playerId');
  assert.equal(rules.rules.privateHands.$matchId.$playerId['.write'], false);
  assert.equal(rules.rules.rooms.$roomId['.write'], false);
  assert.equal(rules.rules.matches.$matchId['.write'], false);
  assert.equal(rules.rules.gameStates.$matchId['.write'], false);
  assert.equal(rules.rules.statistics.$userId['.write'], false);

  const envExample = await fs.readFile(path.join(ROOT_DIR, '.env.example'), 'utf8');
  for (const varName of [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_DATABASE_URL',
    'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_APP_ID',
  ]) {
    assert.match(envExample, new RegExp(`^${varName}=$`, 'm'));
  }

  const gitignore = await fs.readFile(path.join(ROOT_DIR, '.gitignore'), 'utf8');
  assert.match(gitignore, /^\.env\.local$/m);
  assert.match(gitignore, /serviceAccount/);

  // Backend auth guard rejects unauthenticated callers
  assert.throws(() => backendHandlers.rooms.validateCaller(null), /UNAUTHENTICATED/);
  assert.equal(backendHandlers.rooms.validateCaller({ uid: 'user_123' }), 'user_123');
  assert.equal(createAppConfig({ VITE_APP_ENV: 'production' }).isProduction, true);
  assert.equal(APP_CONFIG.maxPlayersPerRoom, 4);
});
