/**
 * BIG TWO CLUB — Phase 8 Security Hardening, Concurrency Stress, AI Reliability & Deployment Tests
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { startRoomServer } from '../backend/functions/src/server.js';
import { RoomManagerBackend } from '../backend/functions/src/rooms/room-manager-backend.js';
import { AuthoritativeGameService } from '../backend/functions/src/game-engine/game-service.js';
import { GAME_STATES } from '../src/game-modes/big-two/engine/game-state-manager.js';
import { generateLegalCombinations } from '../src/game-modes/big-two/ai/ai-combination-generator.js';
import { CombinationValidator } from '../src/game-modes/big-two/engine/combination-validator.js';
import { generateSessionId } from '../src/utils/id-generator.js';

const ROOT = process.cwd();
const comboValidator = new CombinationValidator();

async function postJson(baseUrl, route, body, headers = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
}

test('Phase 8 — 1. Security Hardening: Headers, CORS Allowlist, API Rate Limit, Malformed JSON & Size Limit', async () => {
  const srv = await startRoomServer({
    port: 0,
    corsAllowedOrigins: 'https://contz104.github.io,https://big-two-club.web.app',
    apiRateLimitMax: 6,
    apiRateLimitWindowMs: 5000,
  });

  try {
    // 1. Security headers on allowed origin
    const health = await fetch(`${srv.baseUrl}/api/health`, {
      headers: { Origin: 'https://contz104.github.io' },
    });
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.equal(health.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(health.headers.get('access-control-allow-origin'), 'https://contz104.github.io');

    // 2. Disallowed origin rejected (403 CORS_FORBIDDEN)
    const blockedOrigin = await fetch(`${srv.baseUrl}/api/health`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    assert.equal(blockedOrigin.status, 403);

    // 3. Malformed JSON rejected (400 INVALID_JSON)
    const badJson = await fetch(`${srv.baseUrl}/api/rooms/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-valid-json',
    });
    assert.equal(badJson.status, 400);

    // 4. Oversized body rejected (413 PAYLOAD_TOO_LARGE)
    const hugeRes = await fetch(`${srv.baseUrl}/api/rooms/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pad: 'a'.repeat(20_000) }),
    });
    assert.equal(hugeRes.status, 413);

    // 5. General API write rate limit triggers 429 on burst
    let saw429 = false;
    for (let i = 0; i < 8; i += 1) {
      const r = await postJson(srv.baseUrl, '/api/rooms/create', {
        sessionId: generateSessionId(),
        playerName: `Burst${i}`,
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true, 'API rate limiter must reject excessive write bursts with 429');
  } finally {
    srv.server.close();
  }
});

test('Phase 8 — 2. Multiplayer Stability: Concurrent Joins, Seat Integrity & Abandoned Room Cleanup', async () => {
  const srv = await startRoomServer({ port: 0, apiRateLimitMax: 200 });
  try {
    const hostSid = generateSessionId();
    const created = await postJson(srv.baseUrl, '/api/rooms/create', {
      sessionId: hostSid,
      playerName: 'HostStable',
    });
    assert.equal(created.status, 201);
    const roomCode = created.data.room.roomCode;

    // 6 players race simultaneously to join the remaining 3 seats
    const racers = Array.from({ length: 6 }, (_, i) =>
      postJson(srv.baseUrl, '/api/rooms/join', {
        sessionId: generateSessionId(),
        playerName: `Racer${i + 1}`,
        roomCode,
      })
    );
    const results = await Promise.all(racers);
    const okJoins = results.filter((r) => r.status === 200);
    const fullRejects = results.filter((r) => r.status === 409 && r.data?.error?.code === 'ROOM_FULL');

    assert.equal(okJoins.length, 3, 'Exactly 3 concurrent racers should claim seats 2–4');
    assert.equal(fullRejects.length, 3, 'Remaining 3 racers must receive ROOM_FULL');
    const seats = new Set(okJoins.map((r) => r.data.seatNumber));
    assert.deepEqual([...seats].sort(), [2, 3, 4], 'Zero duplicate seat assignments');
  } finally {
    srv.server.close();
  }

  // Test configurable abandoned room & expired session cleanup policy
  let fakeNow = 1_700_000_000_000;
  const gameSvc = new AuthoritativeGameService();
  const roomMgr = new RoomManagerBackend({
    gameService: gameSvc,
    nowProvider: () => fakeNow,
  });

  const s1 = generateSessionId();
  const created = roomMgr.createRoom({ sessionId: s1, playerName: 'IdleHost' });
  const roomId = created.room.roomId;

  // Before TTL expires -> room remains active
  fakeNow += 5 * 60 * 1000;
  let sweep = roomMgr.cleanupAbandonedRooms({ waitingTtlMs: 30 * 60 * 1000 });
  assert.equal(sweep.closedWaiting, 0);

  // After waiting TTL -> room closed cleanly
  fakeNow += 30 * 60 * 1000;
  sweep = roomMgr.cleanupAbandonedRooms({ waitingTtlMs: 30 * 60 * 1000, closedRetentionMs: 5 * 60 * 1000 });
  assert.equal(sweep.closedWaiting, 1);

  // After closedRetentionMs -> room record purged cleanly from memory
  fakeNow += 6 * 60 * 1000;
  sweep = roomMgr.cleanupAbandonedRooms({ waitingTtlMs: 30 * 60 * 1000, closedRetentionMs: 5 * 60 * 1000 });
  assert.equal(sweep.purgedClosed, 1);
  assert.equal(roomMgr._store.getRoom(roomId), null);
});

test('Phase 8 — 3. AI Reliability Stress Test: 12 Complete Matches Across Easy/Normal/Hard & All Mixes', async () => {
  const gameSvc = new AuthoritativeGameService({ defaultThinkDelayMs: 0, autoScheduleAI: false });
  const diffs = ['EASY', 'NORMAL', 'HARD'];

  for (let run = 0; run < 12; run += 1) {
    const diff = diffs[run % diffs.length];
    const sid = generateSessionId();
    const solo = gameSvc.createSoloGame({
      sessionId: sid,
      playerName: `StressP${run}`,
      aiDifficulty: diff,
    });

    let turns = 0;
    let pub = solo.publicState;
    while (pub.status === GAME_STATES.PLAYING && turns < 250) {
      if (pub.currentTurnSeat !== 1) {
        const aiRes = await gameSvc.runPendingAITurns(solo.gameId);
        pub = aiRes.publicState;
      } else {
        const hand = gameSvc.getAuthorizedPlayerHand({
          gameId: solo.gameId,
          sessionId: sid,
          sessionToken: solo.sessionToken,
        });
        const rawCombo = pub.currentTrick?.currentCombination || null;
        const activeCombination = rawCombo?.cardIds ? comboValidator.evaluate(rawCombo.cardIds).combination : null;
        const plays = generateLegalCombinations({
          hand,
          activeCombination,
          isOpeningPlay: Boolean(pub.currentTrick?.isOpeningPlay),
          openingCardId: '3D',
          combinationValidator: comboValidator,
        });
        if (plays.length > 0) {
          const cardIds = plays[0].cardIds || plays[0].cards.map((c) => c.id);
          pub = gameSvc.submitHumanMove({
            gameId: solo.gameId,
            sessionId: sid,
            sessionToken: solo.sessionToken,
            cardIds,
            actionId: `stress_${run}_${turns}`,
          }).publicState;
        } else {
          pub = gameSvc.submitHumanPass({
            gameId: solo.gameId,
            sessionId: sid,
            sessionToken: solo.sessionToken,
            actionId: `stress_p_${run}_${turns}`,
          }).publicState;
        }
      }
      turns += 1;
    }

    assert.equal(pub.status, GAME_STATES.FINISHED, `Match #${run + 1} (${diff}) must complete cleanly without stalling`);
    assert.ok(pub.matchResult?.winner, 'Winner must be present in authoritative matchResult');
    assert.equal(pub.matchResult.standings[0].remainingCards, 0);
  }
});

test('Phase 8 — 4. Production Config, Hosting Headers, Database Rules & Zero Secret Exposure', () => {
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8'));
  const rulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8'));
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');

  // Hosting headers & caching
  const headersBlock = firebaseJson.hosting.headers.find((h) => h.source === '**');
  const headerKeys = headersBlock.headers.map((h) => h.key);
  assert.ok(headerKeys.includes('Content-Security-Policy'));
  assert.ok(headerKeys.includes('X-Content-Type-Options'));
  assert.ok(headerKeys.includes('X-Frame-Options'));
  assert.ok(headerKeys.includes('Referrer-Policy'));
  assert.ok(firebaseJson.hosting.headers.some((h) => h.source === '/assets/**'));
  assert.ok(firebaseJson.hosting.rewrites.some((r) => r.destination === '/index.html'));

  // Deny-by-default DB rules across every collection
  assert.equal(rulesJson.rules['.read'], false);
  assert.equal(rulesJson.rules['.write'], false);
  for (const col of ['sessions', 'roomCodes', 'rooms', 'games', 'privateHands', 'matchHistory', 'roomMessages']) {
    assert.ok(rulesJson.rules[col], `database.rules.json must define ${col}`);
  }

  // .env.example documents keys without real secrets
  assert.ok(envExample.includes('VITE_FIREBASE_DATABASE_URL='));
  assert.ok(envExample.includes('VITE_ROOM_API_URL='));
  assert.ok(envExample.includes('CORS_ALLOWED_ORIGINS='));
  assert.equal(envExample.includes('AIzaSy'), false, '.env.example must never contain real API keys');
  assert.equal(envExample.includes('BEGIN PRIVATE KEY'), false, '.env.example must never contain private keys');

  // Confirm unused Phase 4 placeholder was removed cleanly
  assert.equal(fs.existsSync(path.join(ROOT, 'src/pages/game-placeholder-page.js')), false);
});
