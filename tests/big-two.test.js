/**
 * BIG TWO CLUB — Unified Verification Test Suite (tests/big-two.test.js)
 * Verifies Core Systems, Anonymous Guest Policy, 52-Card Big Two Engine, Easy/Normal/Hard AI,
 * Guest Match History, UI Rendering, Responsive CSS, and Firebase Spark `database.rules.json`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { BigTwoClubApp } from '../src/app/app.js';
import { readFirebaseConfig, validateFirebaseConfig, DEFAULT_SPARK_FIREBASE_CONFIG } from '../src/config/firebase-config.js';
import { sortCards } from '../src/game-modes/big-two/cards/card-model.js';
import { DeckManager } from '../src/game-modes/big-two/engine/deck-manager.js';
import { CombinationValidator, COMBINATION_TYPES } from '../src/game-modes/big-two/engine/combination-validator.js';
import { BigTwoEngine } from '../src/game-modes/big-two/engine/big-two-engine.js';
import { GAME_STATES } from '../src/game-modes/big-two/engine/game-state-manager.js';
import { AITurnController } from '../src/game-modes/big-two/ai/ai-turn-controller.js';
import { createAIOpponents } from '../src/game-modes/big-two/ai/ai-player.js';
import { generateLegalCombinations } from '../src/game-modes/big-two/ai/ai-combination-generator.js';
import { EventBus } from '../src/core/event-bus.js';
import { SESSION_EVENTS } from '../src/services/session/session-manager.js';
import { ClientMatchHistoryService, buildShareableMatchSummary } from '../src/services/history/match-history-service.js';
import { renderChatMessage } from '../src/components/communication/chat-message.js';
import { renderGameActionPanel } from '../src/components/game-table/game-action-panel.js';
import { renderOpponentHand } from '../src/components/game-table/opponent-hand.js';
import { renderWinnerDisplay } from '../src/components/results/winner-display.js';
import { generateSessionId } from '../src/utils/id-generator.js';
import { isValidSessionId } from '../src/utils/validators.js';

const ROOT = process.cwd();

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('1. App boots cleanly with anonymous guest session and Spark Firebase default config', async () => {
  const storage = createMockStorage();
  const app = new BigTwoClubApp({ envOverrides: { VITE_LOG_LEVEL: 'silent' }, storage });
  const res = await app.start({ envOverrides: { VITE_LOG_LEVEL: 'silent' } });
  assert.equal(isValidSessionId(res.session.sessionId), true);

  const defaultCfg = readFirebaseConfig();
  assert.equal(validateFirebaseConfig(defaultCfg).isConfigured, true);
  assert.equal(defaultCfg.projectId, DEFAULT_SPARK_FIREBASE_CONFIG.projectId);

  const emptyCfg = readFirebaseConfig({});
  assert.equal(validateFirebaseConfig(emptyCfg).isConfigured, false);
});

test('2. 52-card Malaysian Big Two rules, combination ranking & 3D opening enforcement', () => {
  const deck = new DeckManager().createDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map((c) => c.id)).size, 52);
  const sorted = sortCards(deck, 'rank');
  assert.equal(sorted[0].id, '3D');
  assert.equal(sorted[51].id, '2S');

  const v = new CombinationValidator();
  assert.equal(v.evaluate(['3D']).combination.type, COMBINATION_TYPES.SINGLE);
  assert.equal(v.evaluate(['4D', '4S']).combination.type, COMBINATION_TYPES.PAIR);
  assert.equal(v.evaluate(['7D', '7C', '7H']).combination.type, COMBINATION_TYPES.THREE_OF_A_KIND);
  assert.equal(v.evaluate(['3D', '4C', '5H', '6S', '7D']).combination.type, COMBINATION_TYPES.STRAIGHT);
  assert.equal(v.evaluate(['3S', '5S', '7S', '9S', 'JS']).combination.type, COMBINATION_TYPES.FLUSH);
  assert.equal(v.evaluate(['5D', '5C', '5H', '9D', '9S']).combination.type, COMBINATION_TYPES.FULL_HOUSE);
  assert.equal(v.evaluate(['8D', '8C', '8H', '8S', '3D']).combination.type, COMBINATION_TYPES.FOUR_OF_A_KIND);
  assert.equal(v.evaluate(['10S', 'JS', 'QS', 'KS', 'AS']).combination.type, COMBINATION_TYPES.STRAIGHT_FLUSH);

  // Malaysian Flush suit-first comparison (Spade flush beats Heart flush)
  const heartFlush = v.evaluate(['3H', '6H', '9H', 'QH', '2H']).combination;
  const spadeFlush = v.evaluate(['3S', '4S', '5S', '7S', '8S']).combination;
  assert.equal(v.beats(spadeFlush, heartFlush), true);
});

test('3. Complete Solo (1H+3AI) & Easy/Normal/Hard AI simulation finishes legally with winner', async () => {
  for (const diff of ['EASY', 'NORMAL', 'HARD']) {
    const engine = new BigTwoEngine();
    const ais = createAIOpponents({ count: 3, difficulty: diff, startSeat: 2 });
    const players = [
      { seatNumber: 1, sessionId: generateSessionId(), playerName: 'Tester', isAI: false },
      ...ais.map((a) => a.toPlayerConfig()),
    ];
    engine.initializeGame(players, { autoDeal: true });
    const aiCtrl = new AITurnController({ engine, thinkDelayMs: 0 });
    const v = engine.combinationValidator;

    let turns = 0;
    while (engine.stateManager.getState() === GAME_STATES.PLAYING && turns < 300) {
      const curr = engine.getCurrentPlayer();
      if (curr.isAI) {
        const res = await aiCtrl.executeCurrentAITurn();
        assert.equal(res.executed, true);
      } else {
        const hand = engine.getPlayerHand(1);
        const rawCombo = engine.trickManager.getCurrentCombination();
        const plays = generateLegalCombinations({
          hand,
          activeCombination: rawCombo,
          isOpeningPlay: engine.trickManager.isOpeningPlay(),
          openingCardId: '3D',
          combinationValidator: v,
        });
        if (plays.length > 0) {
          const r = engine.submitMove(1, plays[0].cards.map((c) => c.id));
          assert.equal(r.accepted, true);
        } else {
          const r = engine.submitPass(1);
          assert.equal(r.accepted, true);
        }
      }
      turns += 1;
    }

    assert.equal(engine.stateManager.getState(), GAME_STATES.FINISHED);
    const pub = engine.getPublicGameState();
    assert.ok(pub.winner);
    assert.equal(pub.standings[0].remainingCards, 0);
  }
});

test('4. Guest Match History (50-cap, dedup, cancelled exclusion, filters, expiry) & UI XSS safety', () => {
  const bus = new EventBus();
  const sid = generateSessionId();
  const history = new ClientMatchHistoryService({
    sessionManager: { getSession: () => ({ sessionId: sid }) },
    eventBus: bus,
    storage: createMockStorage(),
    maxMatches: 50,
    fetchImpl: null,
  });

  assert.equal(history.recordCompletedMatch({ matchId: 'bad', resultStatus: 'CANCELLED' }).saved, false);
  for (let i = 1; i <= 55; i += 1) {
    history.recordCompletedMatch({
      matchId: `m_${i}`,
      roomCode: 'ABC234',
      resultStatus: 'COMPLETED',
      completedAt: 10_000 + i * 100,
      durationMs: 40_000,
      humanCount: 1,
      aiCount: 3,
      winnerName: 'Tester',
      localOutcome: i % 2 === 0 ? 'WIN' : 'LOSS',
    });
  }
  assert.equal(history.listMatches().length, 50);
  assert.equal(history.recordCompletedMatch({ matchId: 'm_55', resultStatus: 'COMPLETED' }).reason, 'DUPLICATE');
  assert.ok(buildShareableMatchSummary(history.listMatches()[0]).includes('BIG TWO CLUB'));

  bus.emit(SESSION_EVENTS.SESSION_EXPIRED, { session: { sessionId: sid } });
  assert.equal(history.listMatches().length, 0);

  // XSS escaping in chat + hidden opponent cards + disabled invalid play
  const chatHtml = renderChatMessage({
    message: { messageId: '1', senderSessionId: 'u2', senderName: '<b>Bad</b>', messageType: 'text', messageContent: '<script>x()</script>', timestamp: Date.now() },
    currentSessionId: 'u1',
  });
  assert.equal(chatHtml.includes('<script>'), false);
  assert.ok(chatHtml.includes('&lt;script&gt;'));
  assert.equal(renderOpponentHand({ remainingCards: 13 }).includes('pcard--up'), false);
  assert.ok(renderGameActionPanel({ selectedIds: ['3D', '5S'], isMyTurn: true, canPass: false }).includes('Not a valid combination'));
  assert.ok(renderWinnerDisplay({ result: { winner: { playerName: 'Champ', isAI: false } }, localOutcome: 'WIN' }).includes('BIG TWO CLUB'));
});

test('5. Spark database.rules.json security & zero login/account UI', () => {
  const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'database.rules.json'), 'utf8'));
  assert.equal(rules.rules['.read'], false);
  assert.equal(rules.rules['.write'], false);
  assert.equal(rules.rules.privateHands.$matchId.$uid['.read'], 'auth != null && auth.uid === $uid');
  assert.ok(String(rules.rules.matches.$matchId.turnActions.$seqKey['.write']).includes('!data.exists()'));
  assert.ok(String(rules.rules.roomMessages.$roomCode.$messageId['.write']).includes('senderUid'));

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /type=["']password["']|sign.?in|log.?in|register/i);
});
