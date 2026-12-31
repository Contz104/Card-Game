/**
 * BIG TWO CLUB — Phase 7 Comprehensive Automated Test Suite (tests/phase7.test.js)
 * Covers Section 12:
 * 1. Match -> Results Screen -> Play Again (Rematch), Return to Lobby & Shareable Summary.
 * 2. Match History: Save completed match, deduplicate, reject cancelled, enforce 50-match limit,
 *    filter/sort, clear history, session expiry cleanup, and block unauthorized cross-session access.
 * 3. Communication: Text, Quick Chat, Pixel Emotes, trusted System Notifications, real-time SSE.
 * 4. Communication Security: Empty rejection, length limit, rate limiting, XSS escaping,
 *    anti-impersonation, unauthorized room member rejection, and report message.
 * 5. UI Components, ClientChatService mute/dedup, Responsive CSS & strict Phase 7 boundaries.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

import { startRoomServer } from '../backend/functions/src/server.js';
import { MatchHistoryService } from '../backend/functions/src/matches/match-history-service.js';
import { generateSessionId } from '../src/utils/id-generator.js';
import { generateLegalCombinations } from '../src/game-modes/big-two/ai/ai-combination-generator.js';
import { CombinationValidator } from '../src/game-modes/big-two/engine/combination-validator.js';
import { GAME_STATES } from '../src/game-modes/big-two/engine/game-state-manager.js';
import { EventBus } from '../src/core/event-bus.js';
import { SESSION_EVENTS } from '../src/services/session/session-manager.js';
import {
  ClientMatchHistoryService,
  buildShareableMatchSummary,
  formatMatchDuration,
} from '../src/services/history/match-history-service.js';
import { ClientChatService } from '../src/services/communication/chat-service.js';

import { renderWinnerDisplay } from '../src/components/results/winner-display.js';
import { renderPlayerStandings } from '../src/components/results/player-standings.js';
import { renderMatchSummary } from '../src/components/results/match-summary.js';
import { renderMatchHistoryCard } from '../src/components/history/match-history-card.js';
import { renderChatMessage } from '../src/components/communication/chat-message.js';
import { renderSystemNotification } from '../src/components/communication/system-notification.js';
import { renderQuickChatPanel } from '../src/components/communication/quick-chat-panel.js';
import { renderEmotePicker } from '../src/components/communication/emote-picker.js';
import { renderChatInput } from '../src/components/communication/chat-input.js';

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

function chooseLegalMove(hand, publicState) {
  const rawCombo = publicState.currentTrick?.currentCombination || null;
  const activeCombination = rawCombo?.cardIds ? comboValidator.evaluate(rawCombo.cardIds).combination : null;
  const plays = generateLegalCombinations({
    hand,
    activeCombination,
    isOpeningPlay: Boolean(publicState.currentTrick?.isOpeningPlay),
    openingCardId: '3D',
    combinationValidator: comboValidator,
  });
  if (plays.length === 0) return null;
  const first = plays[0];
  return first.cardIds || first.cards.map((c) => c.id);
}

async function waitForCondition(fn, timeoutMs = 4000, intervalMs = 15) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return false;
}

function openChatSse(url) {
  const events = [];
  let req;
  let resStream;

  const ready = new Promise((resolve, reject) => {
    req = http.get(url, (res) => {
      resStream = res;
      if (res.statusCode !== 200) {
        reject(new Error(`Chat SSE failed: HTTP ${res.statusCode}`));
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
            events.push({ event: eventName, data: JSON.parse(dataLine) });
            if (eventName === 'chat_snapshot') resolve();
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

async function finishSoloRoomMatch(baseUrl, { sessionId, sessionToken, gameId }) {
  let guard = 0;
  let state = null;
  while (guard < 120) {
    const ok = await waitForCondition(async () => {
      const res = await getJson(
        baseUrl,
        `/api/games/${gameId}/state?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`
      );
      state = res.data;
      return state.publicState.status === GAME_STATES.FINISHED || state.publicState.currentTurnSeat === 1;
    }, 3000);
    assert.equal(ok, true, 'Match turn loop should not stall');
    if (state.publicState.status === GAME_STATES.FINISHED) break;

    const cardIds = chooseLegalMove(state.privateHand, state.publicState);
    if (cardIds) {
      const p = await postJson(baseUrl, `/api/games/${gameId}/play`, {
        sessionId,
        sessionToken,
        cardIds,
        actionId: `p7_play_${gameId}_${guard}`,
      });
      assert.equal(p.status, 200);
    } else {
      const ps = await postJson(baseUrl, `/api/games/${gameId}/pass`, {
        sessionId,
        sessionToken,
        actionId: `p7_pass_${gameId}_${guard}`,
      });
      assert.equal(ps.status, 200);
    }
    guard += 1;
  }
  assert.equal(state.publicState.status, GAME_STATES.FINISHED);
  return state;
}

test('Phase 7 — 1. Results Screen Flow, Rematch (Play Again), Return to Lobby & Share Summary', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 2, autoScheduleAI: true });
  try {
    const hostSession = generateSessionId();
    const guestSession = generateSessionId();

    const created = await postJson(srv.baseUrl, '/api/rooms/create', {
      sessionId: hostSession,
      playerName: 'HostAce',
    });
    const roomId = created.data.room.roomId;
    const roomCode = created.data.room.roomCode;
    const hostToken = created.data.sessionToken;

    const joined = await postJson(srv.baseUrl, '/api/rooms/join', {
      sessionId: guestSession,
      playerName: 'GuestTwo',
      roomCode,
    });
    const guestToken = joined.data.sessionToken;

    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: hostSession, sessionToken: hostToken, difficulty: 'NORMAL' });
    await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: hostSession, sessionToken: hostToken, difficulty: 'HARD' });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: hostSession, sessionToken: hostToken, ready: true });
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: guestSession, sessionToken: guestToken, ready: true });

    const started = await postJson(srv.baseUrl, '/api/rooms/start', {
      roomId,
      sessionId: hostSession,
      sessionToken: hostToken,
    });
    const gameId1 = started.data.gameId;

    // Result endpoint must reject while match is still PLAYING
    const earlyRes = await getJson(
      srv.baseUrl,
      `/api/games/${gameId1}/result?sessionId=${encodeURIComponent(hostSession)}&token=${encodeURIComponent(hostToken)}`
    );
    assert.equal(earlyRes.status, 409);

    // Finish the 2H+2AI match cleanly
    const humans = [
      { seat: 1, sessionId: hostSession, token: hostToken },
      { seat: 2, sessionId: guestSession, token: guestToken },
    ];
    let step = 0;
    let pub = null;
    while (step < 200) {
      let active = null;
      const reached = await waitForCondition(async () => {
        const s = await getJson(
          srv.baseUrl,
          `/api/games/${gameId1}/state?sessionId=${encodeURIComponent(hostSession)}&token=${encodeURIComponent(hostToken)}`
        );
        pub = s.data.publicState;
        if (pub.status === GAME_STATES.FINISHED) return true;
        active = humans.find((h) => h.seat === pub.currentTurnSeat) || null;
        return Boolean(active);
      }, 3000);
      assert.equal(reached, true);
      if (pub.status === GAME_STATES.FINISHED) break;

      const view = await getJson(
        srv.baseUrl,
        `/api/games/${gameId1}/state?sessionId=${encodeURIComponent(active.sessionId)}&token=${encodeURIComponent(active.token)}`
      );
      const cardIds = chooseLegalMove(view.data.privateHand, view.data.publicState);
      if (cardIds) {
        await postJson(srv.baseUrl, `/api/games/${gameId1}/play`, {
          sessionId: active.sessionId,
          sessionToken: active.token,
          cardIds,
          actionId: `r1_p_${step}`,
        });
      } else {
        await postJson(srv.baseUrl, `/api/games/${gameId1}/pass`, {
          sessionId: active.sessionId,
          sessionToken: active.token,
          actionId: `r1_ps_${step}`,
        });
      }
      step += 1;
    }

    // Fetch authoritative result for host
    const resultRes = await getJson(
      srv.baseUrl,
      `/api/games/${gameId1}/result?sessionId=${encodeURIComponent(hostSession)}&token=${encodeURIComponent(hostToken)}`
    );
    assert.equal(resultRes.status, 200);
    const { result, localSeatNumber, localOutcome, localPlacement } = resultRes.data;
    assert.equal(result.matchId, gameId1);
    assert.equal(result.resultStatus, 'COMPLETED');
    assert.equal(result.roomCode, roomCode);
    assert.equal(result.humanCount, 2);
    assert.equal(result.aiCount, 2);
    assert.equal(result.standings.length, 4);
    assert.equal(result.standings[0].placement, 1);
    assert.equal(result.standings[0].remainingCards, 0);
    assert.ok(result.totalCardsPlayed >= 13);
    assert.equal(localSeatNumber, 1);
    assert.ok(localOutcome === 'WIN' || localOutcome === 'LOSS');
    assert.ok(localPlacement >= 1 && localPlacement <= 4);

    // Shareable summary must never contain private hands or session tokens
    const shareText = buildShareableMatchSummary(result);
    assert.ok(shareText.includes('BIG TWO CLUB'));
    assert.ok(shareText.includes(roomCode));
    assert.equal(shareText.includes(hostToken), false);
    assert.equal(shareText.includes('privateHand'), false);

    // Non-host cannot trigger rematch
    const badRematch = await postJson(srv.baseUrl, '/api/rooms/rematch', {
      roomId,
      sessionId: guestSession,
      sessionToken: guestToken,
    });
    assert.equal(badRematch.status, 403);

    // Host starts Play Again (Rematch) -> fresh gameId, same 4 seats preserved!
    const rematchRes = await postJson(srv.baseUrl, '/api/rooms/rematch', {
      roomId,
      sessionId: hostSession,
      sessionToken: hostToken,
    });
    assert.equal(rematchRes.status, 200);
    assert.ok(rematchRes.data.gameId && rematchRes.data.gameId !== gameId1);
    assert.equal(rematchRes.data.room.playerCount, 4);
    assert.equal(rematchRes.data.room.status, 'in_game');

    // Return to lobby rejected while rematch is still active
    const earlyLobby = await postJson(srv.baseUrl, '/api/rooms/return-lobby', {
      roomId,
      sessionId: hostSession,
      sessionToken: hostToken,
    });
    assert.equal(earlyLobby.status, 409);

    // Cancel rematch game and test Return to Lobby
    srv.gameService.cancelGame(rematchRes.data.gameId, 'test_cleanup');
    const backLobby = await postJson(srv.baseUrl, '/api/rooms/return-lobby', {
      roomId,
      sessionId: hostSession,
      sessionToken: hostToken,
    });
    assert.equal(backLobby.status, 200);
    assert.equal(backLobby.data.room.status, 'waiting');
    assert.equal(backLobby.data.room.players[1].ready, false);
    assert.equal(backLobby.data.room.players[3].ready, true); // AI stays ready

    // Confirm backend MatchHistory recorded ONLY gameId1 (completed) and NOT the cancelled rematch!
    const histRes = await getJson(
      srv.baseUrl,
      `/api/history?sessionId=${encodeURIComponent(hostSession)}&token=${encodeURIComponent(hostToken)}`
    );
    assert.equal(histRes.status, 200);
    assert.equal(histRes.data.matches.length, 1);
    assert.equal(histRes.data.matches[0].matchId, gameId1);

    // Unauthorized cross-session history access blocked!
    const attacker = generateSessionId();
    const hijackHist = await getJson(
      srv.baseUrl,
      `/api/history?sessionId=${encodeURIComponent(hostSession)}&token=rtok_wrong_token`
    );
    assert.equal(hijackHist.status, 403);
    const hijackTokenBind = await postJson(srv.baseUrl, '/api/sessions/history-token', {
      sessionId: hostSession,
      existingToken: 'rtok_wrong',
    });
    assert.equal(hijackTokenBind.status, 403);
    assert.notEqual(attacker, hostSession);
  } finally {
    srv.server.close();
  }
});

test('Phase 7 — 2. Match History: 50-Match Limit, Deduplication, Cancelled Exclusion, Filters, Sort & Session Expiry', async () => {
  const backendHistory = new MatchHistoryService({ maxMatchesPerSession: 50 });
  const sid = generateSessionId();
  const { historyToken } = backendHistory.issueOrVerifyHistoryToken(sid);

  // Reject cancelled/incomplete match
  const cancelledRes = backendHistory.recordCompletedMatch(
    { matchId: 'game_cancelled', resultStatus: 'CANCELLED', winner: { seatNumber: 1, playerName: 'A', isAI: false } },
    [{ sessionId: sid, seatNumber: 1 }]
  );
  assert.equal(cancelledRes.recorded, false);

  // Record 60 completed matches -> verify 50-match cap keeps 50 newest
  const baseTime = 1_700_000_000_000;
  for (let i = 1; i <= 60; i += 1) {
    backendHistory.recordCompletedMatch(
      {
        matchId: `game_${String(i).padStart(3, '0')}`,
        roomCode: `RM${String(i).padStart(4, '0')}`,
        gameMode: 'big-two',
        resultStatus: 'COMPLETED',
        completedAt: baseTime + i * 1000,
        durationMs: 45_000 + i * 100,
        totalCardsPlayed: 40,
        humanCount: i % 2 === 0 ? 4 : 1,
        aiCount: i % 2 === 0 ? 0 : 3,
        playerCount: 4,
        winner: { seatNumber: i % 3 === 0 ? 2 : 1, playerName: i % 3 === 0 ? 'Bot' : 'Me', isAI: i % 3 === 0 },
        playerSummaries: [],
        standings: [],
      },
      [{ sessionId: sid, seatNumber: 1 }]
    );
  }

  // Duplicate matchId must NOT create duplicate entry
  const dup = backendHistory.recordCompletedMatch(
    {
      matchId: 'game_060',
      resultStatus: 'COMPLETED',
      completedAt: baseTime + 999_999,
      winner: { seatNumber: 1, playerName: 'Me', isAI: false },
    },
    [{ sessionId: sid, seatNumber: 1 }]
  );
  assert.equal(dup.recorded, false);

  const stored = backendHistory.getSessionHistory({ sessionId: sid, token: historyToken });
  assert.equal(stored.length, 50);
  assert.equal(stored[0].matchId, 'game_060');
  assert.equal(stored[49].matchId, 'game_011');

  // ClientMatchHistoryService: filters, sort, clear, and session-expiry cleanup
  const eventBus = new EventBus();
  const memStore = new Map();
  const fakeStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => memStore.set(k, String(v)),
    removeItem: (k) => memStore.delete(k),
  };

  const clientHistory = new ClientMatchHistoryService({
    sessionManager: { getSession: () => ({ sessionId: sid }) },
    eventBus,
    storage: fakeStorage,
    maxMatches: 50,
    fetchImpl: null,
  });

  // Save 3 distinct matches (human win, AI win, AI loss) + 1 cancelled (ignored) + 1 dup (ignored)
  assert.equal(clientHistory.recordCompletedMatch({ matchId: 'c1', resultStatus: 'CANCELLED' }).saved, false);
  assert.equal(
    clientHistory.recordCompletedMatch({
      matchId: 'm1',
      resultStatus: 'COMPLETED',
      completedAt: 1000,
      durationMs: 62_000,
      humanCount: 4,
      aiCount: 0,
      winnerName: 'Me',
      localOutcome: 'WIN',
    }).saved,
    true
  );
  assert.equal(
    clientHistory.recordCompletedMatch({
      matchId: 'm1',
      resultStatus: 'COMPLETED',
      completedAt: 1000,
    }).reason,
    'DUPLICATE'
  );
  assert.equal(
    clientHistory.recordCompletedMatch({
      matchId: 'm2',
      resultStatus: 'COMPLETED',
      completedAt: 2000,
      durationMs: 95_000,
      humanCount: 1,
      aiCount: 3,
      winnerName: 'Shadow (AI)',
      localOutcome: 'LOSS',
    }).saved,
    true
  );
  assert.equal(
    clientHistory.recordCompletedMatch({
      matchId: 'm3',
      resultStatus: 'COMPLETED',
      completedAt: 3000,
      durationMs: 30_000,
      humanCount: 1,
      aiCount: 3,
      winnerName: 'Me',
      localOutcome: 'WIN',
    }).saved,
    true
  );

  assert.equal(clientHistory.listMatches({ filter: 'all', sort: 'recent' })[0].matchId, 'm3');
  assert.equal(clientHistory.listMatches({ filter: 'all', sort: 'oldest' })[0].matchId, 'm1');
  assert.equal(clientHistory.listMatches({ filter: 'human' }).length, 1);
  assert.equal(clientHistory.listMatches({ filter: 'ai' }).length, 2);
  assert.equal(clientHistory.listMatches({ filter: 'wins' }).length, 2);
  assert.equal(clientHistory.listMatches({ filter: 'losses' }).length, 1);
  assert.equal(formatMatchDuration(62_000), '1m 02s');

  // Guest session expiration automatically clears stale session history
  eventBus.emit(SESSION_EVENTS.SESSION_EXPIRED, { session: { sessionId: sid } });
  assert.equal(clientHistory.listMatches().length, 0);
});

test('Phase 7 — 3. Real-Time Room Communication, Quick Chat, Emotes, System Messages & Security', async () => {
  const srv = await startRoomServer({
    port: 0,
    aiThinkDelayMs: 0,
    autoScheduleAI: false,
    chatRateLimitMax: 4,
    chatRateLimitWindowMs: 5000,
  });
  let sse1 = null;
  let sse2 = null;

  try {
    const p1 = generateSessionId();
    const p2 = generateSessionId();
    const outsider = generateSessionId();

    const c = await postJson(srv.baseUrl, '/api/rooms/create', { sessionId: p1, playerName: 'HostOne' });
    const roomId = c.data.room.roomId;
    const roomCode = c.data.room.roomCode;
    const t1 = c.data.sessionToken;

    const j = await postJson(srv.baseUrl, '/api/rooms/join', { sessionId: p2, playerName: 'FriendTwo', roomCode });
    const t2 = j.data.sessionToken;

    // Open SSE chat streams for both members
    sse1 = openChatSse(`${srv.baseUrl}/api/rooms/${roomId}/chat/events?sessionId=${p1}&token=${t1}`);
    sse2 = openChatSse(`${srv.baseUrl}/api/rooms/${roomId}/chat/events?sessionId=${p2}&token=${t2}`);
    await Promise.all([sse1.ready, sse2.ready]);

    // Verify trusted backend system notifications already exist in snapshot
    const initialMsgs = sse1.events[0].data.messages;
    assert.ok(initialMsgs.some((m) => m.messageType === 'system' && m.messageContent.includes('created room')));
    assert.ok(initialMsgs.some((m) => m.messageType === 'system' && m.messageContent.includes('FriendTwo joined')));

    // 1. Normal text message (also tests anti-impersonation: client supplies bogus senderName -> server ignores!)
    const textRes = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p1,
      sessionToken: t1,
      senderName: 'SPOOFED_ADMIN',
      messageType: 'text',
      content: '  Hello <script>alert(1)</script> friends!  ',
    });
    assert.equal(textRes.status, 201);
    assert.equal(textRes.data.message.senderName, 'HostOne', 'Server must enforce authoritative seat name');
    assert.equal(textRes.data.message.messageContent, 'Hello <script>alert(1)</script> friends!');

    // Render message -> verify script injection is HTML-escaped!
    const safeHtml = renderChatMessage({ message: textRes.data.message, currentSessionId: p2 });
    assert.equal(safeHtml.includes('<script>'), false, 'Raw <script> tag must NEVER appear in rendered HTML');
    assert.ok(safeHtml.includes('&lt;script&gt;'));

    // 2. Quick Chat
    const qcRes = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p2,
      sessionToken: t2,
      messageType: 'quick_chat',
      quickChatId: 'qc_gg',
    });
    assert.equal(qcRes.status, 201);
    assert.equal(qcRes.data.message.messageContent, 'Good game!');

    // 3. Pixel-Art Emote
    const emoteRes = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p2,
      sessionToken: t2,
      messageType: 'emote',
      emoteId: 'crown',
    });
    assert.equal(emoteRes.status, 201);
    assert.equal(emoteRes.data.message.emoteId, 'crown');

    // Verify P1 received P2's real-time SSE messages
    const synced = await waitForCondition(
      () => sse1.events.filter((e) => e.event === 'chat_message').length >= 3
    );
    assert.equal(synced, true, 'Real-time SSE chat messages should arrive for room members');

    // 4. Security checks: empty, too long, system impersonation, unauthorized outsider, rate limiting, report
    const emptyRes = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p1,
      sessionToken: t1,
      messageType: 'text',
      content: '    ',
    });
    assert.equal(emptyRes.status, 400);

    const longRes = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p1,
      sessionToken: t1,
      messageType: 'text',
      content: 'x'.repeat(200),
    });
    assert.equal(longRes.status, 400);

    const sysSpoof = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p1,
      sessionToken: t1,
      messageType: 'system',
      content: 'Fake system announcement',
    });
    assert.equal(sysSpoof.status, 403);

    const outsiderSend = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: outsider,
      sessionToken: 'rtok_not_member',
      messageType: 'text',
      content: 'Sneaky outsider',
    });
    assert.equal(outsiderSend.status, 403);

    const outsiderRead = await getJson(
      srv.baseUrl,
      `/api/rooms/${roomId}/chat?sessionId=${outsider}&token=rtok_not_member`
    );
    assert.equal(outsiderRead.status, 403);

    // Rate limit check (limit = 4 in 5s; p2 already sent 2 messages, next 2 succeed, 5th returns 429)
    await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, { sessionId: p2, sessionToken: t2, messageType: 'quick_chat', quickChatId: 'qc_nice' });
    await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, { sessionId: p2, sessionToken: t2, messageType: 'quick_chat', quickChatId: 'qc_thanks' });
    const rateLimited = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/send`, {
      sessionId: p2,
      sessionToken: t2,
      messageType: 'text',
      content: 'Spam burst!',
    });
    assert.equal(rateLimited.status, 429);

    // Report message
    const rep = await postJson(srv.baseUrl, `/api/rooms/${roomId}/chat/report`, {
      sessionId: p1,
      sessionToken: t1,
      messageId: qcRes.data.message.messageId,
      reason: 'spam',
    });
    assert.equal(rep.status, 200);
    assert.equal(rep.data.reported, true);
  } finally {
    sse1?.close();
    sse2?.close();
    srv.server.close();
  }
});

test('Phase 7 — 4. UI Components, ClientChatService Mute/Dedup, Responsive CSS & Strict Boundaries', async () => {
  const srv = await startRoomServer({ port: 0, aiThinkDelayMs: 2, autoScheduleAI: true });
  try {
    const sid = generateSessionId();
    const c = await postJson(srv.baseUrl, '/api/rooms/create', { sessionId: sid, playerName: 'SoloTester' });
    const roomId = c.data.room.roomId;
    const token = c.data.sessionToken;

    // ClientChatService connect, send, dedup & mute
    const eventBus = new EventBus();
    const chatClient = new ClientChatService({
      apiBaseUrl: srv.baseUrl,
      sessionManager: { getSession: () => ({ sessionId: sid }) },
      roomService: { getSessionToken: () => token, getCurrentRoom: () => c.data.room },
      eventBus,
      eventSourceFactory: null,
    });
    await chatClient.connect(roomId);
    const sent = await chatClient.sendQuickChat('qc_gl');
    assert.equal(sent.messageContent, 'Good luck!');
    const countBefore = chatClient.getMessages().length;
    assert.equal(chatClient._pushMessage(sent), false, 'Duplicate messageId must be ignored');
    assert.equal(chatClient.getMessages().length, countBefore);
    chatClient.disconnect();

    // Finish a quick solo match to verify full Results UI rendering
    for (let i = 0; i < 3; i += 1) {
      await postJson(srv.baseUrl, '/api/rooms/ai/add', { roomId, sessionId: sid, sessionToken: token, difficulty: 'EASY' });
    }
    await postJson(srv.baseUrl, '/api/rooms/ready', { roomId, sessionId: sid, sessionToken: token, ready: true });
    const started = await postJson(srv.baseUrl, '/api/rooms/start', { roomId, sessionId: sid, sessionToken: token });
    await finishSoloRoomMatch(srv.baseUrl, { sessionId: sid, sessionToken: token, gameId: started.data.gameId });

    const resData = await getJson(
      srv.baseUrl,
      `/api/games/${started.data.gameId}/result?sessionId=${sid}&token=${token}`
    );
    const { result, localOutcome, localPlacement } = resData.data;

    const winnerHtml = renderWinnerDisplay({ result, localOutcome, localPlacement });
    assert.ok(winnerHtml.includes('BIG TWO CLUB'));
    assert.ok(winnerHtml.includes(result.winner.playerName));

    const standingsHtml = renderPlayerStandings({
      standings: result.standings,
      localSeatNumber: 1,
      standingRuleNote: result.standingRuleNote,
    });
    assert.ok(standingsHtml.includes('Final Standings'));
    assert.ok(standingsHtml.includes('AI ·'));

    const summaryHtml = renderMatchSummary({ result });
    assert.ok(summaryHtml.includes('CARDS PLAYED'));
    assert.ok(summaryHtml.includes('DURATION'));

    const histCardHtml = renderMatchHistoryCard({
      match: {
        matchId: result.matchId,
        roomCode: result.roomCode,
        gameModeName: result.gameModeName,
        completedAt: result.completedAt,
        durationMs: result.durationMs,
        winnerName: result.winner.playerName,
        winnerType: result.winner.winnerType,
        humanCount: 1,
        aiCount: 3,
        playerCount: 4,
        localOutcome,
      },
    });
    assert.ok(histCardHtml.includes(result.winner.playerName));
    assert.ok(histCardHtml.includes('Details'));

    const sysHtml = renderSystemNotification({ message: { messageId: 'm_sys', messageContent: 'Game started!', timestamp: Date.now() } });
    assert.ok(sysHtml.includes('SYS'));
    assert.ok(renderQuickChatPanel().includes('Good game!'));
    assert.ok(renderEmotePicker().includes('Crown'));
    assert.ok(renderChatInput().includes('chat-text-input'));

    // Responsive CSS & database rules verification
    const p7Css = fs.readFileSync(path.join(ROOT, 'src/styles/phase7.css'), 'utf8');
    const respCss = fs.readFileSync(path.join(ROOT, 'src/styles/responsive.css'), 'utf8');
    const rulesJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8'));
    assert.ok(p7Css.includes('.res-actions-grid') && p7Css.includes('.chat-panel'));
    assert.ok(respCss.includes('.res-actions-grid') && respCss.includes('.chat-feed'));
    assert.equal(rulesJson.rules.matchHistory['$sessionId']['.read'], false);
    assert.ok(String(rulesJson.rules.roomMessages['$roomCode']['$messageId']['.write']).includes('senderUid'));
  } finally {
    srv.server.close();
  }
});
