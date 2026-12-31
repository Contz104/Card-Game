/**
 * BIG TWO CLUB — Phase 6 Comprehensive Multiplayer, AI, Reconnection, Security & UI Tests
 * Covers Section 14:
 * 1. Human-only 4-player live HTTP + SSE full match (deal, 3♦ opening, turns, passes, trick reset, finish).
 * 2. Solo mode (1 Human + 3 AI) via Room Lobby AI seats + automatic server-side AI scheduling.
 * 3. Mixed matches (2 Humans + 2 AI & 3 Humans + 1 AI).
 * 4. Disconnection & Reconnection mid-match with private hand restoration and seat protection.
 * 5. Security & Anti-Cheat (unauthorized tokens, out-of-turn, fake cards, private hand isolation, duplicate actionId).
 * 6. Game Table UI components, Play/Pass button states, GameService sync, Responsive CSS & Phase 6 boundaries.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

import { startRoomServer } from '../backend/functions/src/server.js';
import { generateSessionId } from '../src/utils/id-generator.js';
import { generateLegalCombinations } from '../src/game-modes/big-two/ai/ai-combination-generator.js';
import { CombinationValidator } from '../src/game-modes/big-two/engine/combination-validator.js';
import { GAME_STATES } from '../src/game-modes/big-two/engine/game-state-manager.js';
import { GameService } from '../src/services/game/game-service.js';
import { EventBus } from '../src/core/event-bus.js';

import { renderGameHeader } from '../src/components/game-table/game-header.js';
import { renderGameStatusPanel } from '../src/components/game-table/game-status-panel.js';
import { renderPlayerSeat } from '../src/components/game-table/player-seat.js';
import { renderOpponentHand } from '../src/components/game-table/opponent-hand.js';
import { renderCurrentTrickDisplay } from '../src/components/game-table/current-trick-display.js';
import { renderTurnIndicator } from '../src/components/game-table/turn-indicator.js';
import { renderGameActionPanel } from '../src/components/game-table/game-action-panel.js';
import { renderGameNotification } from '../src/components/game-table/game-notification.js';

const ROOT = process.cwd();
const comboValidator = new CombinationValidator();

async function postJson(baseUrl, route, body) {
  const res = await fetch(`${baseUrl}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, ok: res.ok, data };
}

async function getJson(baseUrl, route) {
  const res = await fetch(`${baseUrl}${route}`);
  const data = await res.json();
  return { status: res.status, ok: res.ok, data };
}

/**
 * Lightweight Node HTTP SSE client for real-time stream verification.
 */
function openSseClient(url) {
  const events = [];
  let req;
  let resStream;

  const ready = new Promise((resolve, reject) => {
    req = http.get(url, (res) => {
      resStream = res;
      if (res.statusCode !== 200) {
        reject(new Error(`SSE failed with HTTP ${res.statusCode}`));
        return;
      }
      let buf = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        buf += chunk;
        const blocks = buf.split('\n\n');
        buf = blocks.pop() || '';
        for (const block of blocks) {
          if (!block.trim() || block.startsWith(':')) continue;
          let eventName = 'message';
          let dataLine = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            if (line.startsWith('data:')) dataLine += line.slice(5).trim();
          }
          if (dataLine) {
            events.push({ event: eventName, data: JSON.parse(dataLine), raw: dataLine });
            if (eventName === 'game_snapshot') resolve();
          }
        }
      });
    });
    req.on('error', reject);
  });

  return {
    ready,
    events,
    close() {
      try {
        resStream?.destroy();
        req?.destroy();
      } catch {
        // Ignore
      }
    },
  };
}

async function waitForCondition(fn, timeoutMs = 4000, intervalMs = 15) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

function chooseSimpleLegalMove(hand, publicState) {
  const rawCombo = publicState.currentTrick?.currentCombination || null;
  const activeCombination = rawCombo?.cardIds
    ? comboValidator.evaluate(rawCombo.cardIds).combination
    : null;
  const plays = generateLegalCombinations({
    hand,
    activeCombination,
    isOpeningPlay: Boolean(publicState.currentTrick?.isOpeningPlay),
    openingCardId: '3D',
    combinationValidator: comboValidator,
  });
  if (plays.length === 0) return null;
  const first = plays[0];
  return {
    ...first,
    cardIds: first.cardIds || first.cards.map((c) => c.id),
  };
}

test('Phase 6 — 1. Human-Only 4-Player Live Multiplayer Match over HTTP + SSE', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 0, autoScheduleAI: true });
  const sseClients = [];

  try {
    const players = [
      { name: 'Alice', sessionId: generateSessionId() },
      { name: 'Bala', sessionId: generateSessionId() },
      { name: 'Chong', sessionId: generateSessionId() },
      { name: 'Devi', sessionId: generateSessionId() },
    ];

    // Create & join 4-player room
    const created = await postJson(srv.baseUrl, '/api/rooms/create', {
      sessionId: players[0].sessionId,
      playerName: players[0].name,
      gameMode: 'big-two',
      visibility: 'private',
    });
    assert.equal(created.status, 201);
    const roomId = created.data.room.roomId;
    const roomCode = created.data.room.roomCode;
    players[0].token = created.data.sessionToken;
    players[0].seat = created.data.seatNumber;

    for (let i = 1; i < 4; i += 1) {
      const joined = await postJson(srv.baseUrl, '/api/rooms/join', {
        sessionId: players[i].sessionId,
        playerName: players[i].name,
        roomCode,
      });
      assert.equal(joined.status, 200);
      players[i].token = joined.data.sessionToken;
      players[i].seat = joined.data.seatNumber;
    }

    // All 4 ready -> Host starts game
    for (const p of players) {
      const r = await postJson(srv.baseUrl, '/api/rooms/ready', {
        roomId,
        sessionId: p.sessionId,
        sessionToken: p.token,
        ready: true,
      });
      assert.equal(r.status, 200);
    }

    const started = await postJson(srv.baseUrl, '/api/rooms/start', {
      roomId,
      sessionId: players[0].sessionId,
      sessionToken: players[0].token,
    });
    assert.equal(started.status, 200);
    assert.equal(started.data.room.status, 'in_game');
    const gameId = started.data.gameId;
    assert.ok(gameId && gameId.startsWith('game_'));

    // Fetch each player's authorized state & verify 52 unique cards (13 each, zero leakage)
    const allDealtIds = new Set();
    let openerSeat = null;
    for (const p of players) {
      const viewRes = await getJson(
        srv.baseUrl,
        `/api/games/${gameId}/state?sessionId=${encodeURIComponent(p.sessionId)}&token=${encodeURIComponent(p.token)}`
      );
      assert.equal(viewRes.status, 200);
      assert.equal(viewRes.data.seatNumber, p.seat);
      assert.equal(viewRes.data.privateHand.length, 13);
      assert.equal(viewRes.data.publicState.status, GAME_STATES.PLAYING);
      p.hand = viewRes.data.privateHand;
      openerSeat = viewRes.data.publicState.currentTurnSeat;
      for (const c of p.hand) {
        assert.equal(allDealtIds.has(c.id), false);
        allDealtIds.add(c.id);
      }

      // Open SSE stream for every player
      const sse = openSseClient(
        `${srv.baseUrl}/api/games/${gameId}/events?sessionId=${encodeURIComponent(p.sessionId)}&token=${encodeURIComponent(p.token)}`
      );
      await sse.ready;
      sseClients.push(sse);
      // Verify SSE snapshot NEVER leaks private hands
      assert.equal(sse.events[0].raw.includes('privateHand'), false);
    }
    assert.equal(allDealtIds.size, 52);

    // Confirm opener actually holds 3D
    const opener = players.find((p) => p.seat === openerSeat);
    assert.ok(opener.hand.some((c) => c.id === '3D'), 'Opener must hold 3 of Diamonds');

    // Opening play with 3D single, then 3 consecutive passes -> trick completes and opener leads again!
    const openPlay = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
      sessionId: opener.sessionId,
      sessionToken: opener.token,
      cardIds: ['3D'],
      actionId: 'act_open_3d',
    });
    assert.equal(openPlay.status, 200);
    assert.equal(openPlay.data.privateHand.length, 12);
    opener.hand = openPlay.data.privateHand;

    let pubState = openPlay.data.publicState;
    for (let k = 0; k < 3; k += 1) {
      const curr = players.find((p) => p.seat === pubState.currentTurnSeat);
      const passRes = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
        sessionId: curr.sessionId,
        sessionToken: curr.token,
        actionId: `act_pass_${k}`,
      });
      assert.equal(passRes.status, 200);
      pubState = passRes.data.publicState;
    }

    // After 3 passes, trick resets and opener leads Trick #2!
    assert.equal(pubState.currentTurnSeat, openerSeat);
    assert.equal(pubState.currentTrick.trickNumber, 2);
    assert.equal(pubState.currentTrick.currentCombination, null);

    // Play out the rest of the 4-human match to completion
    let turns = 0;
    while (pubState.status === GAME_STATES.PLAYING && turns < 300) {
      const curr = players.find((p) => p.seat === pubState.currentTurnSeat);
      const move = chooseSimpleLegalMove(curr.hand, pubState);
      if (move) {
        const res = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
          sessionId: curr.sessionId,
          sessionToken: curr.token,
          cardIds: move.cardIds,
          actionId: `act_h_${turns}`,
        });
        assert.equal(res.status, 200);
        curr.hand = res.data.privateHand;
        pubState = res.data.publicState;
      } else {
        const res = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
          sessionId: curr.sessionId,
          sessionToken: curr.token,
          actionId: `act_hp_${turns}`,
        });
        assert.equal(res.status, 200);
        pubState = res.data.publicState;
      }
      turns += 1;
    }

    assert.equal(pubState.status, GAME_STATES.FINISHED);
    assert.ok(pubState.winner, 'Winner must be detected');
    assert.equal(pubState.standings.length, 4);
    assert.equal(pubState.standings[0].remainingCards, 0);

    // Verify all 4 SSE clients received GAME_FINISHED broadcast
    const syncedAll = await waitForCondition(() =>
      sseClients.every((c) => c.events.some((e) => e.data?.event?.event === 'GAME_FINISHED'))
    );
    assert.equal(syncedAll, true, 'All 4 SSE clients should receive GAME_FINISHED');

    // Post-finish move must be rejected
    const afterFinish = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
      sessionId: players[0].sessionId,
      sessionToken: players[0].token,
      actionId: 'act_after_finish',
    });
    assert.equal(afterFinish.status, 400);
  } finally {
    for (const c of sseClients) c.close();
    srv.server.close();
  }
});

test('Phase 6 — 2. Solo Mode (1 Human + 3 AI) via Room Lobby + Auto AI Turn Scheduler', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 5, autoScheduleAI: true });

  try {
    const humanSession = generateSessionId();
    const created = await postJson(srv.baseUrl, '/api/rooms/create', {
      sessionId: humanSession,
      playerName: 'SoloHero',
      gameMode: 'big-two',
    });
    assert.equal(created.status, 201);
    const { room, sessionToken } = created.data;

    // Add 3 AI opponents (Easy, Normal, Hard)
    for (const diff of ['EASY', 'NORMAL', 'HARD']) {
      const addRes = await postJson(srv.baseUrl, '/api/rooms/ai/add', {
        roomId: room.roomId,
        sessionId: humanSession,
        sessionToken,
        difficulty: diff,
      });
      assert.equal(addRes.status, 200);
    }

    await postJson(srv.baseUrl, '/api/rooms/ready', {
      roomId: room.roomId,
      sessionId: humanSession,
      sessionToken,
      ready: true,
    });

    const startRes = await postJson(srv.baseUrl, '/api/rooms/start', {
      roomId: room.roomId,
      sessionId: humanSession,
      sessionToken,
    });
    assert.equal(startRes.status, 200);
    const gameId = startRes.data.gameId;

    // Complete match: wait whenever server AI scheduler is taking turns, play when Seat 1's turn!
    let guard = 0;
    let finalState = null;
    while (guard < 120) {
      const ok = await waitForCondition(async () => {
        const st = await getJson(
          srv.baseUrl,
          `/api/games/${gameId}/state?sessionId=${encodeURIComponent(humanSession)}&token=${encodeURIComponent(sessionToken)}`
        );
        finalState = st.data;
        return (
          finalState.publicState.status === GAME_STATES.FINISHED ||
          finalState.publicState.currentTurnSeat === 1
        );
      }, 3000);
      assert.equal(ok, true, 'AI turns should never stall');

      if (finalState.publicState.status === GAME_STATES.FINISHED) break;

      const move = chooseSimpleLegalMove(finalState.privateHand, finalState.publicState);
      if (move) {
        const playRes = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
          sessionId: humanSession,
          sessionToken,
          cardIds: move.cardIds,
          actionId: `solo_play_${guard}`,
        });
        assert.equal(playRes.status, 200);
      } else {
        const passRes = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
          sessionId: humanSession,
          sessionToken,
          actionId: `solo_pass_${guard}`,
        });
        assert.equal(passRes.status, 200);
      }
      guard += 1;
    }

    assert.equal(finalState.publicState.status, GAME_STATES.FINISHED);
    assert.equal(finalState.publicState.players.filter((p) => p.isAI).length, 3);
    assert.ok(finalState.publicState.winner);
  } finally {
    srv.server.close();
  }
});

test('Phase 6 — 3. Mixed Human + AI Matches (2H+2AI and 3H+1AI)', async () => {
  for (const humanCount of [2, 3]) {
    const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 2, autoScheduleAI: true });
    try {
      const humans = Array.from({ length: humanCount }, (_, i) => ({
        sessionId: generateSessionId(),
        name: `Human${i + 1}`,
      }));

      const created = await postJson(srv.baseUrl, '/api/rooms/create', {
        sessionId: humans[0].sessionId,
        playerName: humans[0].name,
      });
      const roomId = created.data.room.roomId;
      const roomCode = created.data.room.roomCode;
      humans[0].token = created.data.sessionToken;
      humans[0].seat = created.data.seatNumber;

      for (let i = 1; i < humanCount; i += 1) {
        const j = await postJson(srv.baseUrl, '/api/rooms/join', {
          sessionId: humans[i].sessionId,
          playerName: humans[i].name,
          roomCode,
        });
        humans[i].token = j.data.sessionToken;
        humans[i].seat = j.data.seatNumber;
      }

      const aiCount = 4 - humanCount;
      for (let a = 0; a < aiCount; a += 1) {
        const add = await postJson(srv.baseUrl, '/api/rooms/ai/add', {
          roomId,
          sessionId: humans[0].sessionId,
          sessionToken: humans[0].token,
          difficulty: a === 0 ? 'HARD' : 'NORMAL',
        });
        assert.equal(add.status, 200);
      }

      for (const h of humans) {
        await postJson(srv.baseUrl, '/api/rooms/ready', {
          roomId,
          sessionId: h.sessionId,
          sessionToken: h.token,
          ready: true,
        });
      }

      const started = await postJson(srv.baseUrl, '/api/rooms/start', {
        roomId,
        sessionId: humans[0].sessionId,
        sessionToken: humans[0].token,
      });
      const gameId = started.data.gameId;

      let steps = 0;
      let pubState = null;
      while (steps < 200) {
        let activeHuman = null;
        const reached = await waitForCondition(async () => {
          const st = await getJson(
            srv.baseUrl,
            `/api/games/${gameId}/state?sessionId=${encodeURIComponent(humans[0].sessionId)}&token=${encodeURIComponent(humans[0].token)}`
          );
          pubState = st.data.publicState;
          if (pubState.status === GAME_STATES.FINISHED) return true;
          activeHuman = humans.find((h) => h.seat === pubState.currentTurnSeat) || null;
          return Boolean(activeHuman);
        }, 3000);
        assert.equal(reached, true);
        if (pubState.status === GAME_STATES.FINISHED) break;

        const view = await getJson(
          srv.baseUrl,
          `/api/games/${gameId}/state?sessionId=${encodeURIComponent(activeHuman.sessionId)}&token=${encodeURIComponent(activeHuman.token)}`
        );
        const move = chooseSimpleLegalMove(view.data.privateHand, view.data.publicState);
        if (move) {
          await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
            sessionId: activeHuman.sessionId,
            sessionToken: activeHuman.token,
            cardIds: move.cardIds,
            actionId: `mix_${humanCount}_${steps}`,
          });
        } else {
          await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
            sessionId: activeHuman.sessionId,
            sessionToken: activeHuman.token,
            actionId: `mixp_${humanCount}_${steps}`,
          });
        }
        steps += 1;
      }

      assert.equal(pubState.status, GAME_STATES.FINISHED);
      assert.equal(pubState.players.filter((p) => p.isAI).length, aiCount);
    } finally {
      srv.server.close();
    }
  }
});

test('Phase 6 — 4. Disconnection, Reconnection, Private Hand Restoration & Anti-Takeover', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 0, autoScheduleAI: false });
  try {
    const p1 = generateSessionId();
    const p2 = generateSessionId();
    const attacker = generateSessionId();

    const c = await postJson(srv.baseUrl, '/api/rooms/create', { sessionId: p1, playerName: 'HostOne' });
    const roomId = c.data.room.roomId;
    const roomCode = c.data.room.roomCode;
    const t1 = c.data.sessionToken;

    const j2 = await postJson(srv.baseUrl, '/api/rooms/join', { sessionId: p2, playerName: 'GuestTwo', roomCode });
    const t2 = j2.data.sessionToken;

    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: p1, sessionToken: t1, difficulty: 'NORMAL' });
    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: p1, sessionToken: t1, difficulty: 'NORMAL' });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: p1, sessionToken: t1, ready: true });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: p2, sessionToken: t2, ready: true });

    const startRes = await postJson(srv.baseUrl, '/api/rooms/start', { roomId, sessionId: p1, sessionToken: t1 });
    const gameId = startRes.data.gameId;

    const beforeView = await getJson(
      srv.baseUrl,
      `/api/games/${gameId}/state?sessionId=${encodeURIComponent(p2)}&token=${encodeURIComponent(t2)}`
    );
    const originalHandIds = beforeView.data.privateHand.map((card) => card.id);

    // P2 disconnects
    const disc = await postJson(srv.baseUrl, `/api/games/${gameId}/disconnect`, {
      sessionId: p2,
      sessionToken: t2,
    });
    assert.equal(disc.status, 200);
    const seat2State = disc.data.publicState.players.find((p) => p.seatNumber === 2);
    assert.equal(seat2State.connectionStatus, 'disconnected');
    assert.equal(seat2State.isAI, false, 'Disconnected human must NOT be auto-replaced by AI');

    // Attacker tries to hijack P2's seat with wrong session or wrong token
    const spoof1 = await postJson(srv.baseUrl, `/api/games/${gameId}/reconnect`, {
      sessionId: attacker,
      sessionToken: t2,
    });
    assert.equal(spoof1.status, 403);

    const spoof2 = await postJson(srv.baseUrl, `/api/games/${gameId}/reconnect`, {
      sessionId: p2,
      sessionToken: 'rtok_fake_token_attempt',
    });
    assert.equal(spoof2.status, 403);

    // Legitimate P2 reconnects and restores exact private hand
    const rec = await postJson(srv.baseUrl, `/api/games/${gameId}/reconnect`, {
      sessionId: p2,
      sessionToken: t2,
    });
    assert.equal(rec.status, 200);
    assert.equal(rec.data.seatNumber, 2);
    assert.deepEqual(rec.data.privateHand.map((card) => card.id), originalHandIds);
    assert.equal(rec.data.publicState.players.find((p) => p.seatNumber === 2).connectionStatus, 'online');
  } finally {
    srv.server.close();
  }
});

test('Phase 6 — 5. Security & Anti-Cheat Validation (Unauthorized, Out-of-Turn, Fake Cards, Replay)', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 0, autoScheduleAI: false });
  try {
    const p1 = generateSessionId();
    const p2 = generateSessionId();
    const outsider = generateSessionId();

    const c = await postJson(srv.baseUrl, '/api/rooms/create', { sessionId: p1, playerName: 'Alpha' });
    const roomId = c.data.room.roomId;
    const roomCode = c.data.room.roomCode;
    const t1 = c.data.sessionToken;

    const j2 = await postJson(srv.baseUrl, '/api/rooms/join', { sessionId: p2, playerName: 'Beta', roomCode });
    const t2 = j2.data.sessionToken;

    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: p1, sessionToken: t1 });
    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: p1, sessionToken: t1 });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: p1, sessionToken: t1, ready: true });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: p2, sessionToken: t2, ready: true });

    const startRes = await postJson(srv.baseUrl, '/api/rooms/start', { roomId, sessionId: p1, sessionToken: t1 });
    const gameId = startRes.data.gameId;

    // 1. Unauthorized private hand fetch
    const unauthState = await getJson(
      srv.baseUrl,
      `/api/games/${gameId}/state?sessionId=${encodeURIComponent(outsider)}&token=rtok_invalid`
    );
    assert.equal(unauthState.status, 403);

    // 2. Wrong token for seated player
    const badTokState = await getJson(
      srv.baseUrl,
      `/api/games/${gameId}/state?sessionId=${encodeURIComponent(p1)}&token=${encodeURIComponent(t2)}`
    );
    assert.equal(badTokState.status, 403);

    // Advance AI turns if opener is AI so a human has the turn
    await srv.gameService.runPendingAITurns(gameId);

    const v1 = await getJson(srv.baseUrl, `/api/games/${gameId}/state?sessionId=${p1}&token=${t1}`);
    const v2 = await getJson(srv.baseUrl, `/api/games/${gameId}/state?sessionId=${p2}&token=${t2}`);
    const activeSeat = v1.data.publicState.currentTurnSeat;
    const activeCred = activeSeat === 1
      ? { sid: p1, tok: t1, own: v1.data.privateHand, opp: v2.data.privateHand }
      : { sid: p2, tok: t2, own: v2.data.privateHand, opp: v1.data.privateHand };
    const offTurnCred = activeSeat === 1
      ? { sid: p2, tok: t2, own: v2.data.privateHand }
      : { sid: p1, tok: t1, own: v1.data.privateHand };

    // 3. Out-of-turn move rejected
    const outOfTurn = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
      sessionId: offTurnCred.sid,
      sessionToken: offTurnCred.tok,
      cardIds: [offTurnCred.own[0].id],
      actionId: 'sec_out_of_turn',
    });
    assert.equal(outOfTurn.status, 400);

    // 4. Fake card ownership (trying to play opponent's card!) rejected
    const fakeCard = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
      sessionId: activeCred.sid,
      sessionToken: activeCred.tok,
      cardIds: [activeCred.opp[0].id],
      actionId: 'sec_fake_card',
    });
    assert.equal(fakeCard.status, 400);

    // 5. Duplicate actionId rejected (409) — works whether a play or a pass is legal on this turn
    const legal = chooseSimpleLegalMove(activeCred.own, v1.data.publicState);
    if (legal) {
      const firstSubmit = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
        sessionId: activeCred.sid,
        sessionToken: activeCred.tok,
        cardIds: legal.cardIds,
        actionId: 'sec_dup_id',
      });
      assert.equal(firstSubmit.status, 200);

      const dupSubmit = await postJson(srv.baseUrl, `/api/games/${gameId}/play`, {
        sessionId: activeCred.sid,
        sessionToken: activeCred.tok,
        cardIds: legal.cardIds,
        actionId: 'sec_dup_id',
      });
      assert.equal(dupSubmit.status, 409);
    } else {
      const firstPass = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
        sessionId: activeCred.sid,
        sessionToken: activeCred.tok,
        actionId: 'sec_dup_id',
      });
      assert.equal(firstPass.status, 200);

      const dupPass = await postJson(srv.baseUrl, `/api/games/${gameId}/pass`, {
        sessionId: activeCred.sid,
        sessionToken: activeCred.tok,
        actionId: 'sec_dup_id',
      });
      assert.equal(dupPass.status, 409);
    }
  } finally {
    srv.server.close();
  }
});

test('Phase 6 — 6. Game Table UI Components, GameService Client, Responsive CSS & Boundaries', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 0, autoScheduleAI: false });
  try {
    const p1 = generateSessionId();
    const created = await postJson(srv.baseUrl, '/api/rooms/create', { sessionId: p1, playerName: 'TableTester' });
    const roomId = created.data.room.roomId;
    const token = created.data.sessionToken;
    for (let i = 0; i < 3; i += 1) {
      await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: p1, sessionToken: token, difficulty: 'NORMAL' });
    }
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: p1, sessionToken: token, ready: true });
    const started = await postJson(srv.baseUrl, '/api/rooms/start', { roomId, sessionId: p1, sessionToken: token });
    const gameId = started.data.gameId;

    // Verify GameService client loads view and cleans up cleanly
    const eventBus = new EventBus();
    const notes = [];
    eventBus.subscribe('game:notification', (n) => notes.push(n));

    const gameService = new GameService({
      apiBaseUrl: srv.baseUrl,
      sessionManager: { getSession: () => ({ sessionId: p1 }) },
      roomService: { getSessionToken: () => token },
      eventBus,
      eventSourceFactory: null,
    });

    const view = await gameService.loadGameState(gameId);
    assert.equal(view.privateHand.length, 13);
    assert.equal(gameService.getSeatNumber(), 1);
    assert.ok(notes.some((n) => n.code === 'GAME_STARTED'));

    const pub = gameService.getPublicState();

    // Render all core Game Table components and verify outputs
    const headerHtml = renderGameHeader({ roomCode: created.data.room.roomCode, publicState: pub, streamConnected: true });
    assert.ok(headerHtml.includes('Malaysian Big Two'));
    assert.ok(headerHtml.includes('data-open-modal="settings"'));

    const statusHtml = renderGameStatusPanel({ publicState: pub });
    assert.ok(statusHtml.includes('TRICK'));
    assert.ok(statusHtml.includes('PASSES'));

    const aiSeatHtml = renderPlayerSeat({
      player: pub.players.find((p) => p.isAI),
      positionClass: 'gt-seat--top',
      isCurrentTurn: true,
      hasPassed: true,
    });
    assert.ok(aiSeatHtml.includes('AI · NORMAL'));
    assert.ok(aiSeatHtml.includes('PASS'));
    assert.ok(aiSeatHtml.includes('gt-seat--active'));

    // OpponentHand must NEVER render face-up card ranks/suits
    const oppHandHtml = renderOpponentHand({ remainingCards: 13 });
    assert.ok(oppHandHtml.includes('pcard--down'));
    assert.equal(oppHandHtml.includes('pcard--up'), false);

    const trickHtml = renderCurrentTrickDisplay({ publicState: pub });
    assert.ok(trickHtml.includes('Opening Trick'));

    const turnHtml = renderTurnIndicator({ publicState: pub, localSeatNumber: pub.currentTurnSeat });
    assert.ok(turnHtml.includes('YOUR TURN'));

    // Play disabled when 0 selected, enabled when valid selection on your turn; Pass disabled when canPass=false
    const actionDisabled = renderGameActionPanel({ selectedIds: [], isMyTurn: true, canPass: false });
    assert.ok(actionDisabled.includes('id="gt-btn-play"'));
    assert.ok(actionDisabled.match(/id="gt-btn-play"[\s\S]*?disabled/));
    assert.ok(actionDisabled.match(/id="gt-btn-pass"[\s\S]*?disabled/));

    const actionEnabled = renderGameActionPanel({ selectedIds: ['3D', '3C'], isMyTurn: true, canPass: true });
    assert.ok(actionEnabled.includes('Pair'));
    assert.equal(/id="gt-btn-play"[\s\S]*?disabled/.test(actionEnabled), false);

    const bannerHtml = renderGameNotification({ notification: { type: 'success', message: 'Trick completed!' } });
    assert.ok(bannerHtml.includes('Trick completed!'));

    gameService.leaveGame();
    assert.equal(gameService.getGameId(), null);

    // Responsive CSS & strict boundaries check
    const gameCss = fs.readFileSync(path.join(ROOT, 'src/styles/game-table.css'), 'utf8');
    const respCss = fs.readFileSync(path.join(ROOT, 'src/styles/responsive.css'), 'utf8');
    assert.ok(gameCss.includes('.gt-table-grid'));
    assert.ok(respCss.includes('@media (max-width: 1024px)'));
    assert.ok(respCss.includes('@media (max-width: 768px)'));
    assert.ok(respCss.includes('@media (max-width: 440px)'));
    assert.ok(respCss.includes('orientation: landscape'));
    assert.ok(respCss.includes('.gt-table-grid'));
  } finally {
    srv.server.close();
  }
});
