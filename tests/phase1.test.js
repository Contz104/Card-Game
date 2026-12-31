import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ConfigManager, THEME_PALETTE } from '../src/config/config-manager.js';
import { readFirebaseConfig, validateFirebaseConfig } from '../src/config/firebase-config.js';
import { EventBus } from '../src/core/event-bus.js';
import { StateManager } from '../src/core/state-manager.js';
import { ERROR_CATEGORIES, ErrorHandler } from '../src/core/error-handler.js';
import { Logger } from '../src/core/logger.js';
import { FirebaseAppService, FIREBASE_STATUS } from '../src/services/firebase/firebase-app.js';
import { CONNECTION_STATUS, SESSION_STORAGE_KEY, SessionManager } from '../src/services/session/session-manager.js';
import { GameModeRegistry, RESERVED_GAME_MODE_SLOTS } from '../src/game-modes/registry/game-mode-registry.js';
import { MALAYSIAN_BIG_TWO_MODE } from '../src/game-modes/big-two/index.js';
import { AssetManager } from '../src/assets/asset-manager.js';
import { NotificationManager } from '../src/components/notification-manager.js';
import { BigTwoClubApp } from '../src/app/app.js';
import { generateSessionId } from '../src/utils/id-generator.js';
import { isValidSessionId, validatePlayerName, validateRoomCode } from '../src/utils/validators.js';
import { backendService } from '../backend/functions/src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

async function listJsFiles(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await listJsFiles(full)));
    } else if (entry.name.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

test('Core systems load cleanly (ConfigManager, EventBus, StateManager, ErrorHandler, Logger, AssetManager, NotificationManager)', async () => {
  const cfg = new ConfigManager({ VITE_APP_ENV: 'production' });
  assert.equal(cfg.get('identityModel'), 'anonymous-guest');
  assert.equal(cfg.get('featureFlags').firebaseAuthEnabled, false);
  assert.equal(THEME_PALETTE.primaryBlack, '#0B0B0B');
  assert.equal(THEME_PALETTE.gold, '#D6AD55');
  assert.equal(THEME_PALETTE.mysticPurple, '#7137A8');

  const bus = new EventBus();
  let hits = 0;
  const unsub = bus.subscribe('ping', () => { hits += 1; });
  bus.emit('ping');
  unsub();
  bus.emit('ping');
  assert.equal(hits, 1);

  const state = new StateManager({ ready: false });
  state.update({ ready: true });
  assert.equal(state.getState().ready, true);

  const silentSink = { debug() {}, info() {}, warn() {}, error() {} };
  const prodLogger = new Logger({ level: 'debug', isProduction: true, sink: silentSink });
  assert.equal(prodLogger.debug('ignored'), false);
  assert.equal(prodLogger.warn('kept'), true);

  const errors = new ErrorHandler({ logger: prodLogger, eventBus: bus });
  const fbErr = errors.handle({ code: 'database/permission-denied', message: 'Denied' });
  assert.equal(fbErr.category, ERROR_CATEGORIES.FIREBASE);

  const assets = new AssetManager();
  assert.ok(assets.listKeys().length >= 6);
  const preload = await assets.preloadAll();
  assert.equal(preload.failed, 0);

  const notifier = new NotificationManager();
  assert.equal(notifier.info('Ready').variant, 'info');

  const sid = generateSessionId();
  assert.equal(isValidSessionId(sid), true);
  assert.equal(validatePlayerName('Ah Chong').valid, true);
  assert.equal(validateRoomCode('abc123').normalized, 'ABC123');
});

test('Anonymous SessionManager creates, restores, updates name, tracks connection, clears expired, and prepares reconnection', () => {
  let now = 1_700_000_000_000;
  const storage = createMockStorage();
  const ttlMs = 60_000;

  const sm1 = new SessionManager({ storage, ttlMs, nowProvider: () => now });
  const created = sm1.createSession();
  assert.equal(isValidSessionId(created.sessionId), true);
  assert.equal(created.playerName, '');
  assert.equal(created.currentRoom, null);
  assert.equal(created.connectionStatus, CONNECTION_STATUS.ONLINE);

  // Update temporary player name and room
  sm1.updatePlayerName('  CONTZ104  ');
  sm1.updateCurrentRoom('room_001');
  assert.equal(sm1.getSession().playerName, 'CONTZ104');
  assert.equal(sm1.getSession().currentRoom, 'room_001');

  // Restore valid local session in a new manager instance
  now += 10_000;
  const sm2 = new SessionManager({ storage, ttlMs, nowProvider: () => now });
  const restored = sm2.restoreSession();
  assert.equal(restored.sessionId, created.sessionId);
  assert.equal(restored.playerName, 'CONTZ104');
  assert.equal(restored.currentRoom, 'room_001');

  // Reconnection preparation
  const reconnect = sm2.prepareReconnection();
  assert.equal(reconnect.canReconnect, true);
  assert.equal(reconnect.payload.sessionId, created.sessionId);
  assert.equal(sm2.getSession().connectionStatus, CONNECTION_STATUS.RECONNECTING);

  // Expired session automatically cleared
  now += ttlMs + 5_000;
  const sm3 = new SessionManager({ storage, ttlMs, nowProvider: () => now });
  assert.equal(sm3.restoreSession(), null);
  assert.equal(storage.getItem(SESSION_STORAGE_KEY), null);
});

test('GameModeRegistry registers Malaysian Big Two, reserves 4 future slots, and rejects duplicates', async () => {
  const registry = new GameModeRegistry();
  registry.register(MALAYSIAN_BIG_TWO_MODE);

  assert.equal(registry.has('big-two'), true);
  assert.equal(registry.get('big-two').maxPlayers, 4);
  assert.equal(RESERVED_GAME_MODE_SLOTS.length, 4);
  assert.equal(registry.listAllWithReservedSlots().length, 5);
  assert.throws(() => registry.register(MALAYSIAN_BIG_TWO_MODE), /Duplicate game mode registration/);

  const loaded = await registry.load('big-two');
  assert.equal(loaded.engineImplemented, true);
  await registry.unload();
});

test('Firebase configuration handles missing env safely, initializes once when supplied, and prevents duplicates', () => {
  const empty = readFirebaseConfig({});
  assert.equal(validateFirebaseConfig(empty).isConfigured, false);

  const missingSvc = new FirebaseAppService();
  assert.equal(missingSvc.initialize({ envOverrides: {} }).status, FIREBASE_STATUS.NOT_CONFIGURED);

  let initCount = 0;
  const apps = [];
  const mockSdk = {
    getApps: () => apps,
    initializeApp: (cfg, name) => {
      initCount += 1;
      const app = { name, options: cfg };
      apps.push(app);
      return app;
    },
  };

  const validCfg = {
    apiKey: 'k',
    databaseURL: 'https://example-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'big-two-club',
    appId: '1:1:web:1',
  };

  const svc = new FirebaseAppService({ sdk: mockSdk });
  const r1 = svc.initialize({ config: validCfg });
  const r2 = svc.initialize({ config: validCfg });
  assert.equal(r1.status, FIREBASE_STATUS.INITIALIZED);
  assert.equal(r2.reused, true);
  assert.equal(initCount, 1);
});

test('BigTwoClubApp boots cleanly with anonymous session creation and restoration', async () => {
  const storage = createMockStorage();
  const app1 = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage });
  const res1 = await app1.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });
  assert.equal(res1.sessionRestored, false);
  assert.equal(isValidSessionId(res1.session.sessionId), true);

  const app2 = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage });
  const res2 = await app2.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });
  assert.equal(res2.sessionRestored, true);
  assert.equal(res2.session.sessionId, res1.session.sessionId);
});

test('NO email/password login or registration UI exist anywhere in src/ or backend/ (invisible Spark Anonymous Auth only)', async () => {
  const srcFiles = await listJsFiles(path.join(ROOT_DIR, 'src'));
  const backendFiles = await listJsFiles(path.join(ROOT_DIR, 'backend'));

  for (const file of [...srcFiles, ...backendFiles]) {
    const content = await fs.readFile(file, 'utf8');
    assert.doesNotMatch(
      content,
      /signInWithEmailAndPassword|createUserWithEmailAndPassword|signInWithPopup|GoogleAuthProvider/,
      `Forbidden account/login auth API in ${file}`
    );
  }

  const indexHtml = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.doesNotMatch(indexHtml, /type=["']password["']|sign.?in|log.?in|register/i);
});

test('Security foundation enforces deny-by-default RTDB rules and strict backend session-token validation', async () => {
  const rules = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'database.rules.json'), 'utf8'));
  assert.equal(rules.rules['.read'], false);
  assert.equal(rules.rules['.write'], false);
  assert.equal(rules.rules.privateHands.$matchId.$uid['.read'], 'auth != null && auth.uid === $uid');
  assert.ok(String(rules.rules.privateHands.$matchId.$uid['.write']).includes('hostUid'));

  const sid = generateSessionId();
  // Raw client sessionId without server-issued token MUST fail
  assert.throws(() => backendService.rooms.validateSession({ sessionId: sid }), /UNVERIFIED_SESSION/);

  // Valid token passes & private hand ownership blocks cross-session reads
  const validReq = { sessionId: sid, sessionToken: 'tok_server_issued_opaque_token_1234567890' };
  assert.equal(backendService.privateHands.assertHandOwner({ request: validReq, targetSessionId: sid }), true);
  assert.throws(
    () => backendService.privateHands.assertHandOwner({ request: validReq, targetSessionId: generateSessionId() }),
    /FORBIDDEN_PRIVATE_HAND/
  );
  assert.throws(
    () => backendService.rooms.assertHost({ hostSessionId: generateSessionId() }, sid),
    /FORBIDDEN_HOST_ACTION/
  );
});

test('All 6 required Phase 1 documentation files exist under docs/', async () => {
  for (const doc of [
    'PROJECT_ARCHITECTURE.md',
    'FIREBASE_SETUP.md',
    'DATABASE_SCHEMA.md',
    'ANONYMOUS_SESSION.md',
    'GAME_MODE_REGISTRY.md',
    'SECURITY_ARCHITECTURE.md',
  ]) {
    await assert.doesNotReject(() => fs.access(path.join(ROOT_DIR, 'docs', doc)), `Missing docs/${doc}`);
  }
});
