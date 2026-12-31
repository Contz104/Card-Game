import test from 'node:test';
import assert from 'node:assert/strict';

import { GuestSessionManager } from '../src/services/session/session-manager.js';
import { RoomService } from '../src/services/room/room-service.js';
import { RoomManagerBackend, ROOM_STATUS } from '../backend/functions/src/rooms/room-manager-backend.js';
import { ROOM_CODE_ALPHABET, generateRandomRoomCode } from '../backend/functions/src/rooms/room-code-generator.js';
import { startRoomServer } from '../backend/functions/src/server.js';
import { ASSET_MANIFEST } from '../src/assets/asset-manager.js';

function createMemStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function createGuestClient(apiBaseUrl) {
  const storage = createMemStorage();
  const tabStorage = createMemStorage();
  const sessionManager = new GuestSessionManager({ storage });
  sessionManager.createSession();
  const roomService = new RoomService({
    apiBaseUrl,
    sessionManager,
    tabStorage,
    eventSourceFactory: null, // SSE tested explicitly in dedicated test
  });
  return { sessionManager, roomService, tabStorage };
}

test('Phase 4 ROOM CODES: cryptographically random 6-char codes exclude confusing characters (0, O, 1, I, L)', () => {
  assert.doesNotMatch(ROOM_CODE_ALPHABET, /[0O1IL]/);
  const generated = new Set();
  for (let i = 0; i < 40; i += 1) {
    const code = generateRandomRoomCode();
    assert.equal(code.length, 6);
    assert.doesNotMatch(code, /[0O1IL]/);
    generated.add(code);
  }
  assert.ok(generated.size >= 38, 'Room codes must be non-sequential and well-distributed');
  assert.equal(Object.keys(ASSET_MANIFEST).length, 18); // 14 Phase 2 + 4 pixel seat icons
});

test('Phase 4 END-TO-END 4-PLAYER HTTP FLOW: create, private passcode, join, ready, security, and start game', async () => {
  const { server, baseUrl } = await startRoomServer({ port: 0 });
  try {
    const p1 = createGuestClient(baseUrl);
    const p2 = createGuestClient(baseUrl);
    const p3 = createGuestClient(baseUrl);
    const p4 = createGuestClient(baseUrl);
    const p5 = createGuestClient(baseUrl);

    // 1. P1 creates a private passcode-protected Malaysian Big Two room
    const created = await p1.roomService.createRoom({
      playerName: 'Ah Chong',
      gameMode: 'big-two',
      visibility: 'private',
      passcode: 'starless88',
    });
    assert.equal(created.seatNumber, 1);
    assert.equal(created.room.status, ROOM_STATUS.WAITING);
    assert.equal(created.room.playerCount, 1);
    assert.equal(created.room.hasPasscode, true);
    assert.equal('passcodeHash' in created.room, false);
    assert.equal(JSON.stringify(created.room).includes('starless88'), false);

    const code = created.room.roomCode;

    // 2. Reject invalid room code, unknown room, and wrong passcode
    await assert.rejects(() => p2.roomService.joinRoom({ playerName: 'Mei Ling', roomCode: '12' }), /6 letters/);
    await assert.rejects(() => p2.roomService.joinRoom({ playerName: 'Mei Ling', roomCode: 'ZZZZZZ' }), /not found/i);
    await assert.rejects(
      () => p2.roomService.joinRoom({ playerName: 'Mei Ling', roomCode: code, passcode: 'wrong' }),
      /passcode/i
    );

    // 3. Reject duplicate seat by P1
    await assert.rejects(
      () => p1.roomService.joinRoom({ playerName: 'Ah Chong', roomCode: code, passcode: 'starless88' }),
      /already occupies/i
    );

    // 4. P2, P3 join cleanly
    const j2 = await p2.roomService.joinRoom({ playerName: 'Mei Ling', roomCode: code, passcode: 'starless88' });
    const j3 = await p3.roomService.joinRoom({ playerName: 'Wei Jie', roomCode: code, passcode: 'starless88' });
    assert.equal(j2.seatNumber, 2);
    assert.equal(j3.seatNumber, 3);

    // Host cannot start with only 3 players
    await assert.rejects(() => p1.roomService.startGame(), /4 players/i);

    // P4 joins (4/4 full)
    const j4 = await p4.roomService.joinRoom({ playerName: 'Siti Nur', roomCode: code, passcode: 'starless88' });
    assert.equal(j4.seatNumber, 4);
    assert.equal(j4.room.playerCount, 4);

    // 5th player rejected (ROOM_FULL)
    await assert.rejects(
      () => p5.roomService.joinRoom({ playerName: 'Extra Guest', roomCode: code, passcode: 'starless88' }),
      /full/i
    );

    // Non-host cannot start or close room
    await assert.rejects(() => p2.roomService.startGame(), /Only the room host/i);
    await assert.rejects(() => p2.roomService.closeRoom(), /Only the room host/i);

    // Host cannot start while players are not ready
    await p1.roomService.setReady(true);
    await p2.roomService.setReady(true);
    await p3.roomService.setReady(true);
    await assert.rejects(() => p1.roomService.startGame(), /Ready/i);

    // P4 readies up -> all 4 online & ready -> Host starts game!
    await p4.roomService.setReady(true);
    const started = await p1.roomService.startGame();
    assert.equal(started.status, ROOM_STATUS.IN_GAME);
    assert.ok(started.gameState.startedAt > 0);

    // Joining an already-started room fails
    await assert.rejects(
      () => p5.roomService.joinRoom({ playerName: 'Late Guest', roomCode: code, passcode: 'starless88' }),
      /already started/i
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Phase 4 DISCONNECT, HOST AUTO-TRANSFER, RECONNECT, GRACE PERIOD EXPIRY & READY RESET', () => {
  let now = 1_700_000_000_000;
  const backend = new RoomManagerBackend({ gracePeriodMs: 10_000, nowProvider: () => now });

  const s1 = 'sess_aaaaaaaaaaaaaaaaaaaaaaaa0001';
  const s2 = 'sess_bbbbbbbbbbbbbbbbbbbbbbbb0002';
  const s3 = 'sess_cccccccccccccccccccccccc0003';

  const c1 = backend.createRoom({ sessionId: s1, playerName: 'Host One', visibility: 'public' });
  const c2 = backend.joinRoom({ sessionId: s2, playerName: 'Player Two', roomCode: c1.room.roomCode });
  const c3 = backend.joinRoom({ sessionId: s3, playerName: 'Player Three', roomCode: c1.room.roomCode });

  // Ready up P2 and P3
  backend.setReady({ roomId: c1.room.roomId, sessionId: s2, sessionToken: c2.sessionToken, ready: true });
  backend.setReady({ roomId: c1.room.roomId, sessionId: s3, sessionToken: c3.sessionToken, ready: true });

  // Host (P1) disconnects -> seat held during grace period, host auto-transfers to earliest connected player (P2)!
  const afterDisc = backend.markDisconnected({ roomId: c1.room.roomId, sessionId: s1, sessionToken: c1.sessionToken });
  assert.equal(afterDisc.room.players[1].connectionStatus, 'disconnected');
  assert.equal(afterDisc.room.hostSessionId, s2);

  // Spoofed reconnect without server token MUST fail!
  assert.throws(
    () => backend.reconnectRoom({ roomId: c1.room.roomId, sessionId: s1, sessionToken: 'fake_spoofed_token_1234567890' }),
    /Invalid or expired room credential/
  );

  // Valid reconnect before grace period restores P1 online cleanly
  now += 4_000;
  const rec = backend.reconnectRoom({ roomId: c1.room.roomId, sessionId: s1, sessionToken: c1.sessionToken });
  assert.equal(rec.room.players[1].connectionStatus, 'online');

  // P3 disconnects and exceeds grace period -> Seat 3 released & remaining ready states reset!
  backend.markDisconnected({ roomId: c1.room.roomId, sessionId: s3, sessionToken: c3.sessionToken });
  now += 12_000;
  const expired = backend.processExpiredGracePeriods();
  assert.equal(expired.length, 1);
  assert.equal(expired[0].seatNumber, 3);

  const afterSweep = backend.getPublicRoomAuthorized({ roomId: c1.room.roomId, sessionId: s2, sessionToken: c2.sessionToken });
  assert.equal(afterSweep.playerCount, 2);
  assert.equal(afterSweep.players[3], null);
  assert.equal(afterSweep.players[2].ready, false);

  // Host (P2) transfers host back to P1 and P1 closes room
  backend.transferHost({ roomId: c1.room.roomId, sessionId: s2, sessionToken: c2.sessionToken, targetSeatNumber: 1 });
  const closed = backend.closeRoom({ roomId: c1.room.roomId, sessionId: s1, sessionToken: c1.sessionToken });
  assert.equal(closed.room.status, ROOM_STATUS.CLOSED);
});

test('Phase 4 REAL-TIME SSE STREAM: authorized player receives initial snapshot and live join updates', async () => {
  const { server, baseUrl } = await startRoomServer({ port: 0 });
  const ac = new AbortController();
  try {
    const p1 = createGuestClient(baseUrl);
    const p2 = createGuestClient(baseUrl);
    const created = await p1.roomService.createRoom({ playerName: 'Stream Host', visibility: 'public' });

    const streamUrl = `${baseUrl}/api/rooms/${created.room.roomId}/events?sessionId=${encodeURIComponent(
      p1.sessionManager.getSession().sessionId
    )}&token=${encodeURIComponent(created.sessionToken)}`;

    const res = await fetch(streamUrl, { signal: ac.signal });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    // Read initial snapshot event
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    assert.ok(firstText.includes('event: snapshot'));
    assert.ok(firstText.includes(created.room.roomCode));

    // P2 joins -> P1's SSE stream receives live `room_update`
    await p2.roomService.joinRoom({ playerName: 'Live Friend', roomCode: created.room.roomCode });
    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    assert.ok(secondText.includes('event: room_update'));
    assert.ok(secondText.includes('Live Friend'));
  } finally {
    ac.abort();
    await new Promise((r) => server.close(r));
  }
});
