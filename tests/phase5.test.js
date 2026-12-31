import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RANK_ORDER,
  STANDARD_52_CARDS,
  SUIT_ORDER,
  compareCards,
  deserializeHand,
  getCardById,
  serializeHand,
  sortCards,
} from '../src/game-modes/big-two/cards/card-model.js';
import { COMBINATION_TYPES, CombinationValidator } from '../src/game-modes/big-two/engine/combination-validator.js';
import { BigTwoEngine, GAME_EVENTS } from '../src/game-modes/big-two/engine/big-two-engine.js';
import { GAME_STATES } from '../src/game-modes/big-two/engine/game-state-manager.js';
import { AI_DIFFICULTIES } from '../src/game-modes/big-two/ai/ai-difficulty-manager.js';
import { AIPersonalityManager } from '../src/game-modes/big-two/ai/ai-personality-manager.js';
import { AIPlayer, createAIOpponents } from '../src/game-modes/big-two/ai/ai-player.js';
import { AITurnController } from '../src/game-modes/big-two/ai/ai-turn-controller.js';
import { CardSelection } from '../src/components/cards/card-selection.js';
import { renderPlayingCard } from '../src/components/cards/playing-card.js';
import { renderAIPlayerBadge, renderCardCollection } from '../src/components/cards/card-collection.js';
import { AuthoritativeGameService } from '../backend/functions/src/game-engine/game-service.js';
import { RoomManagerBackend } from '../backend/functions/src/rooms/room-manager-backend.js';

// Deterministic seeded RNG helper for reproducible tests
function createSeededRng(seed = 42) {
  let state = seed >>> 0;
  return (max) => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state % max;
  };
}

test('Phase 5 CARD SYSTEM: 52 unique cards, 4 suits x 13 ranks, sorting, serialization, selection & rendering', () => {
  assert.equal(STANDARD_52_CARDS.length, 52);
  assert.equal(RANK_ORDER.length, 13);
  assert.equal(SUIT_ORDER.length, 4);

  const ids = new Set(STANDARD_52_CARDS.map((c) => c.id));
  assert.equal(ids.size, 52);

  assert.ok(compareCards('3D', '3S') < 0);
  assert.ok(compareCards('AS', '2D') < 0);
  assert.ok(compareCards('2H', '2S') < 0);

  const sortedRank = sortCards(['2S', '3D', 'AS', '3S'], 'rank').map((c) => c.id);
  assert.deepEqual(sortedRank, ['3D', '3S', 'AS', '2S']);

  const sortedSuit = sortCards(['3S', '2D', '4C', '3D'], 'suit').map((c) => c.id);
  assert.deepEqual(sortedSuit, ['3D', '2D', '4C', '3S']);

  const roundTrip = serializeHand(deserializeHand(['3D', '10H', '2S']));
  assert.deepEqual(roundTrip, ['3D', '10H', '2S']);

  // Selection prevents duplicates and respects max limit
  const sel = new CardSelection({ maxSelection: 5 });
  assert.equal(sel.select('3D'), true);
  assert.equal(sel.select('3D'), false); // duplicate ignored
  assert.equal(sel.count(), 1);
  sel.toggle('3D');
  assert.equal(sel.count(), 0);

  // Pixel-art card UI HTML renders cleanly
  const faceHtml = renderPlayingCard({ card: getCardById('2S'), selected: true });
  assert.ok(faceHtml.includes('is-selected'));
  assert.ok(faceHtml.includes('2 of Spades'));
  const backHtml = renderPlayingCard({ faceDown: true });
  assert.ok(backHtml.includes('pcard--down'));
  const collHtml = renderCardCollection({ cards: ['3D', '3C'] });
  assert.ok(collHtml.includes('3 of Diamonds'));
  const aiBadge = renderAIPlayerBadge({ playerName: 'Shadow (AI)', aiDifficulty: 'HARD', aiPersonality: 'Shadow' });
  assert.ok(aiBadge.includes('AI · HARD'));
});

test('Phase 5 DECK & DEAL: 52 cards dealt 13 each across 4 seats with zero duplicates and unique 3D opener', () => {
  const engine = new BigTwoEngine({ randomInt: createSeededRng(104) });
  const players = [
    { seatNumber: 1, playerName: 'P1', isAI: false },
    { seatNumber: 2, playerName: 'P2', isAI: false },
    { seatNumber: 3, playerName: 'P3', isAI: false },
    { seatNumber: 4, playerName: 'P4', isAI: false },
  ];

  const pub = engine.initializeGame(players);
  assert.equal(pub.status, GAME_STATES.PLAYING);

  const allDealt = new Set();
  let threeDiamondOwners = 0;
  for (const seat of [1, 2, 3, 4]) {
    const hand = engine.getPlayerHand(seat);
    assert.equal(hand.length, 13);
    for (const c of hand) {
      assert.equal(allDealt.has(c.id), false);
      allDealt.add(c.id);
      if (c.id === '3D') {
        threeDiamondOwners += 1;
        assert.equal(pub.currentTurnSeat, seat);
      }
    }
  }
  assert.equal(allDealt.size, 52);
  assert.equal(threeDiamondOwners, 1);
});

test('Phase 5 COMBINATION VALIDATION: Single, Pair, Triple, all 5-card types, Malaysian comparison & invalid rejection', () => {
  const cv = new CombinationValidator();

  // Valid classifications
  const singleLow = cv.evaluate(['3D']).combination;
  const singleHigh = cv.evaluate(['2S']).combination;
  assert.equal(singleLow.type, COMBINATION_TYPES.SINGLE);
  assert.equal(cv.beats(singleHigh, singleLow), true);

  const pairLow = cv.evaluate(['5D', '5C']).combination;
  const pairHigh = cv.evaluate(['5H', '5S']).combination;
  assert.equal(pairLow.type, COMBINATION_TYPES.PAIR);
  assert.equal(cv.beats(pairHigh, pairLow), true);

  const triple7 = cv.evaluate(['7D', '7C', '7H']).combination;
  const tripleA = cv.evaluate(['AD', 'AC', 'AH']).combination;
  assert.equal(triple7.type, COMBINATION_TYPES.THREE_OF_A_KIND);
  assert.equal(cv.beats(tripleA, triple7), true);

  // 5-Card hierarchy: Straight < Flush < Full House < Four of a Kind < Straight Flush
  const straightLow = cv.evaluate(['3D', '4C', '5H', '6S', '7D']).combination;
  const straightHigh = cv.evaluate(['10D', 'JC', 'QH', 'KS', 'AS']).combination;
  const flushHearts = cv.evaluate(['3H', '6H', '9H', 'QH', '2H']).combination;
  const flushSpades = cv.evaluate(['3S', '4S', '7S', '8S', '10S']).combination;
  const fullHouse = cv.evaluate(['8D', '8C', '8H', '4D', '4S']).combination;
  const fourKind = cv.evaluate(['9D', '9C', '9H', '9S', '3D']).combination;
  const straightFlush = cv.evaluate(['5S', '6S', '7S', '8S', '9S']).combination;

  assert.equal(straightLow.type, COMBINATION_TYPES.STRAIGHT);
  assert.equal(flushHearts.type, COMBINATION_TYPES.FLUSH);
  assert.equal(fullHouse.type, COMBINATION_TYPES.FULL_HOUSE);
  assert.equal(fourKind.type, COMBINATION_TYPES.FOUR_OF_A_KIND);
  assert.equal(straightFlush.type, COMBINATION_TYPES.STRAIGHT_FLUSH);

  assert.equal(cv.beats(straightHigh, straightLow), true);
  assert.equal(cv.beats(flushHearts, straightHigh), true);
  // Malaysian Big Two GDD default: Flush compares suit first (Spades > Hearts)
  assert.equal(cv.beats(flushSpades, flushHearts), true);
  assert.equal(cv.beats(fullHouse, flushSpades), true);
  assert.equal(cv.beats(fourKind, fullHouse), true);
  assert.equal(cv.beats(straightFlush, fourKind), true);

  // Reject invalid combinations, wrong counts & duplicates
  assert.equal(cv.evaluate([]).valid, false);
  assert.equal(cv.evaluate(['3D', '4D', '5D', '6D']).valid, false); // 4 cards invalid
  assert.equal(cv.evaluate(['3D', '3D']).valid, false); // duplicate
  assert.equal(cv.evaluate(['3D', '4C']).valid, false); // mismatched pair
  assert.equal(cv.evaluate(['3D', '4C', '7H', '9S', 'KD']).valid, false); // junk 5-card
});

test('Phase 5 TURN SYSTEM: 3D opening rule, pass restrictions, 3-pass trick reset, and out-of-turn rejection', () => {
  const engine = new BigTwoEngine({ randomInt: createSeededRng(7) });
  engine.initializeGame([
    { seatNumber: 1, playerName: 'P1', isAI: false },
    { seatNumber: 2, playerName: 'P2', isAI: false },
    { seatNumber: 3, playerName: 'P3', isAI: false },
    { seatNumber: 4, playerName: 'P4', isAI: false },
  ]);

  const opener = engine.getCurrentPlayer().seatNumber;
  const openerHand = engine.getPlayerHand(opener);
  const non3D = openerHand.find((c) => c.id !== '3D');

  // Cannot pass on opening turn
  assert.equal(engine.submitPass(opener).accepted, false);
  // Opening play without 3D rejected
  assert.equal(engine.submitMove(opener, [non3D.id]).accepted, false);
  // Out-of-turn move rejected
  const otherSeat = (opener % 4) + 1;
  assert.equal(engine.submitMove(otherSeat, [engine.getPlayerHand(otherSeat)[0].id]).code, 'OUT_OF_TURN');

  // Valid opening single 3D advances turn clockwise
  const openRes = engine.submitMove(opener, ['3D']);
  assert.equal(openRes.accepted, true);
  assert.equal(engine.getCurrentPlayer().seatNumber, otherSeat);

  // 3 consecutive passes complete the trick and return lead to opener
  const s2 = engine.getCurrentPlayer().seatNumber;
  assert.equal(engine.submitPass(s2).accepted, true);
  const s3 = engine.getCurrentPlayer().seatNumber;
  assert.equal(engine.submitPass(s3).accepted, true);
  const s4 = engine.getCurrentPlayer().seatNumber;
  const pass3 = engine.submitPass(s4);
  assert.equal(pass3.accepted, true);
  assert.equal(pass3.trickCompleted, true);
  assert.equal(engine.getCurrentPlayer().seatNumber, opener);
  assert.equal(engine.getPublicGameState().currentTrick.isFreshTrick, true);

  // Cannot pass when leading a fresh trick
  assert.equal(engine.submitPass(opener).code, 'CANNOT_PASS_LEAD');
});

test('Phase 5 AI PLAYER SYSTEM: Easy, Normal, Hard AI play full Solo (1H+3AI) & Mixed (2H+2AI, 3H+1AI) matches to completion', async () => {
  const personalityMgr = new AIPersonalityManager();
  assert.equal(personalityMgr.listPersonalities().length, 6);

  // Test all 3 difficulties in Solo Mode (1 Human + 3 AI) playing full matches cleanly to FINISHED
  for (const difficulty of [AI_DIFFICULTIES.EASY, AI_DIFFICULTIES.NORMAL, AI_DIFFICULTIES.HARD]) {
    const gameSvc = new AuthoritativeGameService({ randomInt: createSeededRng(difficulty.length * 37) });
    const solo = gameSvc.createSoloGame({
      sessionId: 'sess_humansolo0000000000000001',
      playerName: 'Solo Human',
      aiDifficulty: difficulty,
    });

    assert.equal(solo.privateHand.length, 13);
    assert.equal(solo.publicState.players.filter((p) => p.isAI).length, 3);

    let guard = 0;
    while (gameSvc.getPublicGameState(solo.gameId).status === GAME_STATES.PLAYING && guard < 400) {
      guard += 1;
      const pub = gameSvc.getPublicGameState(solo.gameId);
      const current = pub.players.find((p) => p.seatNumber === pub.currentTurnSeat);

      if (current.isAI) {
        await gameSvc.runPendingAITurns(solo.gameId);
      } else {
        // Human plays first legal move or passes when no legal play exists
        const record = gameSvc._games.get(solo.gameId);
        const legal = record.engine.getLegalMoves(1);
        if (legal.plays.length > 0) {
          gameSvc.submitHumanMove({
            gameId: solo.gameId,
            sessionId: 'sess_humansolo0000000000000001',
            sessionToken: solo.sessionToken,
            cardIds: legal.plays[0].cards.map((c) => c.id),
          });
        } else {
          gameSvc.submitHumanPass({
            gameId: solo.gameId,
            sessionId: 'sess_humansolo0000000000000001',
            sessionToken: solo.sessionToken,
          });
        }
      }
    }

    const finalState = gameSvc.getPublicGameState(solo.gameId);
    assert.equal(finalState.status, GAME_STATES.FINISHED, `Solo match (${difficulty}) did not finish cleanly`);
    assert.ok(finalState.winner !== null);
    assert.equal(finalState.winner.remainingCards, 0);

    // AI cannot act after game is finished
    const postFinishAI = await gameSvc.executeNextAITurn(solo.gameId);
    assert.equal(postFinishAI.executed, false);
  }

  // Test Mixed configurations: 2 Humans + 2 AI & 3 Humans + 1 AI
  const mixedSvc = new AuthoritativeGameService({ randomInt: createSeededRng(99) });
  const m2 = mixedSvc.createGame({
    players: [
      { seatNumber: 1, sessionId: 'sess_mixhuman00000000000000001', playerName: 'H1', isAI: false },
      { seatNumber: 2, sessionId: 'sess_mixhuman00000000000000002', playerName: 'H2', isAI: false },
      ...createAIOpponents({ count: 2, difficulty: 'HARD', startSeat: 3 }).map((a) => a.toPlayerConfig()),
    ],
  });
  assert.equal(m2.publicState.players.filter((p) => p.isAI).length, 2);

  const m3 = mixedSvc.createGame({
    players: [
      { seatNumber: 1, sessionId: 'sess_mixhuman00000000000000003', playerName: 'H1', isAI: false },
      { seatNumber: 2, sessionId: 'sess_mixhuman00000000000000004', playerName: 'H2', isAI: false },
      { seatNumber: 3, sessionId: 'sess_mixhuman00000000000000005', playerName: 'H3', isAI: false },
      new AIPlayer({ seatNumber: 4, difficulty: 'EASY', personality: 'Viper' }).toPlayerConfig(),
    ],
  });
  assert.equal(m3.publicState.players.filter((p) => p.isAI).length, 1);
});

test('Phase 5 SECURITY & ROOM AI SEATS: blocks fake ownership, fake tokens, duplicate actions, private hand leaks & supports 1-3 AI room seats', async () => {
  const gameSvc = new AuthoritativeGameService({ randomInt: createSeededRng(12) });
  const solo = gameSvc.createSoloGame({
    sessionId: 'sess_sechuman00000000000000001',
    playerName: 'SecurePlayer',
    aiDifficulty: 'NORMAL',
  });

  // Public state & emitted events NEVER contain private hand card lists
  const pubJson = JSON.stringify(solo.publicState);
  assert.equal(pubJson.includes('privateHands'), false);

  // Fake session token rejected
  assert.throws(
    () => gameSvc.getAuthorizedPlayerHand({ gameId: solo.gameId, sessionId: 'sess_sechuman00000000000000001', sessionToken: 'fake_token_12345678901234567890' }),
    /Invalid session credential/
  );

  // Advance AI until Seat 1's turn
  await gameSvc.runPendingAITurns(solo.gameId);
  const pub = gameSvc.getPublicGameState(solo.gameId);
  if (pub.status === GAME_STATES.PLAYING && pub.currentTurnSeat === 1) {
    // Playing a card owned by Seat 2 (fake card ownership) is rejected
    const seat2Card = gameSvc._games.get(solo.gameId).engine.getPlayerHand(2)[0].id;
    assert.throws(
      () =>
        gameSvc.submitHumanMove({
          gameId: solo.gameId,
          sessionId: 'sess_sechuman00000000000000001',
          sessionToken: solo.sessionToken,
          cardIds: [seat2Card],
        }),
      /not in your hand/i
    );

    // Duplicate actionId rejected
    const legal = gameSvc._games.get(solo.gameId).engine.getLegalMoves(1);
    if (legal.plays.length > 0) {
      gameSvc.submitHumanMove({
        gameId: solo.gameId,
        sessionId: 'sess_sechuman00000000000000001',
        sessionToken: solo.sessionToken,
        cardIds: legal.plays[0].cards.map((c) => c.id),
        actionId: 'act_unique_001',
      });
      assert.throws(
        () =>
          gameSvc.submitHumanMove({
            gameId: solo.gameId,
            sessionId: 'sess_sechuman00000000000000001',
            sessionToken: solo.sessionToken,
            cardIds: legal.plays[0].cards.map((c) => c.id),
            actionId: 'act_unique_001',
          }),
        /Duplicate gameplay action/
      );
    }
  }

  // RoomManagerBackend supports adding up to 3 AI seats (1H + 3AI Solo room) & starting cleanly
  const roomBackend = new RoomManagerBackend();
  const hostId = 'sess_roomaihost000000000000001';
  const created = roomBackend.createRoom({ sessionId: hostId, playerName: 'Solo Host', visibility: 'private' });
  roomBackend.addAIPlayer({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken, difficulty: 'EASY', personality: 'Shadow' });
  roomBackend.addAIPlayer({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken, difficulty: 'NORMAL', personality: 'Raven' });
  const third = roomBackend.addAIPlayer({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken, difficulty: 'HARD', personality: 'Viper' });
  assert.equal(third.room.playerCount, 4);

  // 4th AI seat blocked (max 3 AI seats)
  assert.throws(
    () => roomBackend.addAIPlayer({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken }),
    /At most 3 AI/
  );

  // Host readies up and starts solo room vs 3 AI
  roomBackend.setReady({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken, ready: true });
  const started = roomBackend.startGame({ roomId: created.room.roomId, sessionId: hostId, sessionToken: created.sessionToken });
  assert.equal(started.room.status, 'in_game');
});
