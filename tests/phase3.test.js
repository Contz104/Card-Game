import test from 'node:test';
import assert from 'node:assert/strict';

import { EventBus } from '../src/core/event-bus.js';
import { SessionStorage, SESSION_STORAGE_KEY } from '../src/services/session/session-storage.js';
import {
  CONNECTION_STATUS,
  GuestSessionManager,
  SESSION_EVENTS,
  SESSION_STATES,
} from '../src/services/session/session-manager.js';
import { PlayerNameManager } from '../src/services/session/player-name-manager.js';
import {
  FirebaseSessionSyncService,
  buildFirebaseSessionPayload,
  validateFirebaseSessionData,
} from '../src/services/session/firebase-session-sync.js';
import { renderGuestSessionStatus } from '../src/components/guest-session-status.js';
import { renderSessionLoadingIndicator } from '../src/components/session-loading-indicator.js';
import { BigTwoClubApp } from '../src/app/app.js';
import { validateSessionSchemaRecord } from '../backend/functions/src/shared/session-validator.js';

function createMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createBlockedStorage() {
  return {
    getItem() { throw new Error('SecurityError: storage disabled'); },
    setItem() { throw new Error('SecurityError: storage disabled'); },
    removeItem() { throw new Error('SecurityError: storage disabled'); },
  };
}

test('Phase 3 SESSION: creation, restoration after refresh, all 6 lifecycle states, events, expiration & clearing', () => {
  let now = 1_700_000_000_000;
  const ttlMs = 30_000;
  const storage = createMemStorage();
  const bus = new EventBus();
  const events = [];

  for (const evt of Object.values(SESSION_EVENTS)) {
    bus.subscribe(evt, (payload) => events.push({ evt, payload }));
  }

  // 1. New guest session creation
  const mgr1 = new GuestSessionManager({ storage, ttlMs, nowProvider: () => now, eventBus: bus });
  const init1 = mgr1.initializeSession();
  assert.equal(init1.restored, false);
  assert.equal(init1.session.sessionStatus, SESSION_STATES.GUEST_READY);
  assert.equal(mgr1.getState(), SESSION_STATES.GUEST_READY);
  assert.equal(events.some((e) => e.evt === SESSION_EVENTS.SESSION_CREATED), true);

  // 2. Enter room & transition states
  mgr1.setSessionStatus(SESSION_STATES.ENTERING_ROOM);
  assert.equal(mgr1.getState(), SESSION_STATES.ENTERING_ROOM);
  mgr1.updateCurrentRoom('room_malaysia_01');
  assert.equal(mgr1.getState(), SESSION_STATES.IN_ROOM);

  // 3. Simulated page refresh restores session and marks RECONNECTING since currentRoom was active
  now += 5_000;
  const mgr2 = new GuestSessionManager({ storage, ttlMs, nowProvider: () => now, eventBus: bus });
  const restored = mgr2.restoreSession();
  assert.equal(restored.sessionId, init1.session.sessionId);
  assert.equal(restored.currentRoom, 'room_malaysia_01');
  assert.equal(restored.sessionStatus, SESSION_STATES.RECONNECTING);
  assert.equal(events.some((e) => e.evt === SESSION_EVENTS.SESSION_RESTORED), true);
  assert.equal(events.some((e) => e.evt === SESSION_EVENTS.SESSION_RECONNECTING), true);

  // 4. Offline & online transitions
  mgr2.setConnectionStatus(CONNECTION_STATUS.OFFLINE);
  assert.equal(mgr2.getSession().connectionStatus, CONNECTION_STATUS.OFFLINE);
  mgr2.setConnectionStatus(CONNECTION_STATUS.ONLINE);
  assert.equal(mgr2.getSession().connectionStatus, CONNECTION_STATUS.ONLINE);

  // 5. Expiration clears storage and emits SESSION_EXPIRED
  now += ttlMs + 10_000;
  const mgr3 = new GuestSessionManager({ storage, ttlMs, nowProvider: () => now, eventBus: bus });
  assert.equal(mgr3.restoreSession(), null);
  assert.equal(mgr3.getState(), SESSION_STATES.EXPIRED);
  assert.equal(events.some((e) => e.evt === SESSION_EVENTS.SESSION_EXPIRED), true);

  // 6. Corrupted / invalid storage data is cleared cleanly
  storage.setItem(SESSION_STORAGE_KEY, '{not-valid-json');
  const mgr4 = new GuestSessionManager({ storage, ttlMs, nowProvider: () => now, eventBus: bus });
  assert.equal(mgr4.restoreSession(), null);
  assert.equal(storage.getItem(SESSION_STORAGE_KEY), null);
  assert.equal(events.some((e) => e.evt === SESSION_EVENTS.SESSION_CLEARED), true);
});

test('Phase 3 STORAGE: handles unavailable browser storage gracefully and refuses sensitive/card data', () => {
  const blocked = createBlockedStorage();
  const mgr = new GuestSessionManager({ storage: blocked });
  assert.equal(mgr.isStorageAvailable(), false);
  const created = mgr.createSession({ playerName: 'GuestOne' });
  assert.equal(created.playerName, 'GuestOne');

  const store = new SessionStorage({ storage: createMemStorage() });
  assert.throws(() => store.save({ sessionId: created.sessionId, cards: ['3D', '2S'] }), /SECURITY_VIOLATION/);
  assert.throws(() => store.save({ sessionId: created.sessionId, sessionToken: 'secret_tok' }), /SECURITY_VIOLATION/);
});

test('Phase 3 PLAYER NAME: validates spaces, lengths, special chars, blocks HTML injection, and preserves across navigation', () => {
  const bus = new EventBus();
  const updatedEvents = [];
  bus.subscribe(SESSION_EVENTS.PLAYER_NAME_UPDATED, (p) => updatedEvents.push(p));

  const sessions = new GuestSessionManager({ storage: createMemStorage(), eventBus: bus });
  sessions.createSession();
  const names = new PlayerNameManager({ sessionManager: sessions, eventBus: bus });

  // Valid names including internal spaces
  assert.equal(names.validate('CONTZ104').valid, true);
  assert.equal(names.validate('  Ah   Chong  ').normalized, 'Ah Chong');

  // Invalid lengths & empty
  assert.equal(names.validate('').valid, false);
  assert.equal(names.validate('   ').valid, false);
  assert.equal(names.validate('A').valid, false);
  assert.equal(names.validate('ThisNameIsWayTooLong17').valid, false);

  // Special chars & HTML injection attempts
  assert.equal(names.validate('Player@123!').valid, false);
  assert.equal(names.validate('<script>alert(1)</script>').valid, false);
  assert.equal(names.validate('<img src=x onerror=alert(1)>').valid, false);
  assert.equal(names.validate('javascript:alert(1)').valid, false);
  assert.equal(names.validate('bob onclick=evil()').valid, false);

  // Draft persistence across Create Room <-> Join Room navigation
  names.setDraftName('Mei Ling');
  assert.equal(names.getCurrentName(), 'Mei Ling');

  // Apply to session emits PLAYER_NAME_UPDATED
  const applied = names.applyPlayerName('  Mei  Ling  ');
  assert.equal(applied.playerName, 'Mei Ling');
  assert.equal(sessions.getSession().playerName, 'Mei Ling');
  assert.equal(updatedEvents.length, 1);
  assert.equal(updatedEvents[0].playerName, 'Mei Ling');
});

test('Phase 3 FIREBASE SESSION SYNC & BACKEND SCHEMA: validates full sessions/{sessionId} record without auth', () => {
  const sessions = new GuestSessionManager({ storage: createMemStorage() });
  const created = sessions.createSession({ playerName: 'Wei Jie' });

  const payload = buildFirebaseSessionPayload(created);
  const check = validateFirebaseSessionData(created.sessionId, payload);
  assert.equal(check.valid, true);
  assert.equal(payload.sessionStatus, SESSION_STATES.GUEST_READY);
  assert.equal(validateSessionSchemaRecord(payload), true);

  const syncSvc = new FirebaseSessionSyncService({ databaseService: { isAvailable: () => true } });
  const env = syncSvc.prepareSyncEnvelope(created);
  assert.equal(env.path, `sessions/${created.sessionId}`);
  assert.equal(env.syncedRemotely, false);
  assert.equal(env.requiresTrustedBackend, true);

  // Invalid backend schema rejected
  assert.throws(
    () => validateSessionSchemaRecord({ ...payload, sessionStatus: 'ADMIN_MODE' }),
    /INVALID_SESSION_STATUS/
  );
  assert.throws(
    () => validateSessionSchemaRecord({ ...payload, playerName: '<script>' }),
    /INVALID_PLAYER_NAME/
  );
});

test('Phase 3 UI & INTEGRATION: GuestSessionStatus & App wire PlayerNameManager with zero account UI', async () => {
  const storage = createMemStorage();
  const app = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage });
  await app.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });

  app.playerNameManager.applyPlayerName('Kai Wen');
  const statusHtml = renderGuestSessionStatus({
    session: app.sessionManager.getSession(),
    storageAvailable: true,
  });
  assert.ok(statusHtml.includes('Guest Ready'));
  assert.ok(statusHtml.includes('Kai Wen'));
  assert.doesNotMatch(statusHtml, /login|logout|register|profile/i);

  const loaderHtml = renderSessionLoadingIndicator({ message: 'Restoring guest session...' });
  assert.ok(loaderHtml.includes('Restoring guest session...'));
});
