/**
 * BIG TWO CLUB — Real-Time Authoritative Multiplayer Server (HTTP + SSE)
 * Zero external dependencies — runs locally (`npm run server`) or on any free-tier Node.js host,
 * and exposes `createRoomHttpHandler()` for Firebase Cloud Functions compatibility.
 *
 * Phases 4–7:
 * - Room lifecycle (`/api/rooms/*`) + Return to Lobby + Rematch + SSE (`/api/rooms/:roomId/events`)
 * - Authoritative Big Two gameplay (`/api/games/*`) + Results (`/api/games/:gameId/result`) + SSE
 * - In-Room Communication (`/api/rooms/:roomId/chat*` + SSE) with anti-impersonation & rate limits
 * - Anonymous Guest Match History (`/api/sessions/history-token`, `/api/history*`)
 */

import http from 'node:http';
import { BackendRoomError, RoomManagerBackend } from './rooms/room-manager-backend.js';
import { AuthoritativeGameError, AuthoritativeGameService } from './game-engine/game-service.js';
import { ChatServiceError, RoomChatService } from './communication/chat-service.js';
import { MatchHistoryError, MatchHistoryService } from './matches/match-history-service.js';

const MAX_BODY_BYTES = 16_384;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new BackendRoomError('PAYLOAD_TOO_LARGE', 'Request payload too large.', 413));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new BackendRoomError('INVALID_JSON', 'Request body must be valid JSON.', 400));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

export function createRoomHttpHandler(
  roomBackend = null,
  { gameService = null, chatService = null, matchHistoryService = null } = {}
) {
  const activeHistoryService = matchHistoryService || new MatchHistoryService();
  const activeChatService = chatService || roomBackend?.getChatService?.() || new RoomChatService();

  const activeGameService =
    gameService ||
    roomBackend?.getGameService?.() ||
    new AuthoritativeGameService({
      defaultThinkDelayMs: 550,
      autoScheduleAI: true,
      matchHistoryService: activeHistoryService,
      chatService: activeChatService,
    });

  const activeRoomBackend =
    roomBackend ||
    new RoomManagerBackend({
      gameService: activeGameService,
      chatService: activeChatService,
      matchHistoryService: activeHistoryService,
      aiThinkDelayMs: 550,
      autoScheduleAI: true,
    });

  const graceSweepInterval = setInterval(() => {
    activeRoomBackend.processExpiredGracePeriods();
  }, 5000);
  if (typeof graceSweepInterval.unref === 'function') {
    graceSweepInterval.unref();
  }

  const handler = async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    try {
      // Health check
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, {
          ok: true,
          service: 'big-two-club-multiplayer',
          gameEngineReady: true,
          chatReady: true,
          historyReady: true,
          timestamp: Date.now(),
        });
        return;
      }

      // Real-time Room SSE stream
      const roomSseMatch = req.method === 'GET' && pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/events$/i);
      if (roomSseMatch) {
        const roomId = roomSseMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';

        const initialRoom = activeRoomBackend.getPublicRoomAuthorized({ roomId, sessionId, sessionToken });

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });

        const sendSse = (eventName, payload) => {
          res.write(`event: ${eventName}\n`);
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        };

        sendSse('snapshot', { room: initialRoom });

        const unsubscribe = activeRoomBackend.subscribeRoom(roomId, (update) => {
          sendSse('room_update', update);
        });

        const heartbeat = setInterval(() => {
          res.write(': heartbeat\n\n');
        }, 20_000);

        req.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }

      // Room Chat History (Authorized Room Member Only)
      const roomChatGetMatch = req.method === 'GET' && pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/chat$/i);
      if (roomChatGetMatch) {
        const roomId = roomChatGetMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';
        activeRoomBackend.verifyRoomMember({ roomId, sessionId, sessionToken });
        sendJson(res, 200, { roomId, messages: activeChatService.getRoomMessages(roomId) });
        return;
      }

      // Real-time Room Chat SSE stream (Authorized Room Member Only)
      const roomChatSseMatch = req.method === 'GET' && pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/chat\/events$/i);
      if (roomChatSseMatch) {
        const roomId = roomChatSseMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';
        activeRoomBackend.verifyRoomMember({ roomId, sessionId, sessionToken });

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });

        const sendSse = (eventName, payload) => {
          res.write(`event: ${eventName}\n`);
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        };

        sendSse('chat_snapshot', { roomId, messages: activeChatService.getRoomMessages(roomId) });

        const unsubscribe = activeChatService.subscribeRoomChat(roomId, (message) => {
          sendSse('chat_message', { roomId, message });
        });

        const heartbeat = setInterval(() => {
          res.write(': heartbeat\n\n');
        }, 20_000);

        req.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }

      // Authorized Game State + Caller's Own Private Hand
      const gameStateMatch = req.method === 'GET' && pathname.match(/^\/api\/games\/([a-z0-9_]+)\/state$/i);
      if (gameStateMatch) {
        const gameId = gameStateMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';
        sendJson(res, 200, activeGameService.getAuthorizedGameView({ gameId, sessionId, sessionToken }));
        return;
      }

      // Authorized Match Result (Phase 7 Section 1)
      const gameResultMatch = req.method === 'GET' && pathname.match(/^\/api\/games\/([a-z0-9_]+)\/result$/i);
      if (gameResultMatch) {
        const gameId = gameResultMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';
        sendJson(res, 200, activeGameService.getAuthorizedMatchResult({ gameId, sessionId, sessionToken }));
        return;
      }

      // Real-time Game SSE stream (STRICTLY PUBLIC UPDATES)
      const gameSseMatch = req.method === 'GET' && pathname.match(/^\/api\/games\/([a-z0-9_]+)\/events$/i);
      if (gameSseMatch) {
        const gameId = gameSseMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';

        const initialView = activeGameService.getAuthorizedGameView({ gameId, sessionId, sessionToken });

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });

        const sendSse = (eventName, payload) => {
          res.write(`event: ${eventName}\n`);
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        };

        sendSse('game_snapshot', {
          gameId: initialView.gameId,
          seatNumber: initialView.seatNumber,
          publicState: initialView.publicState,
        });

        const unsubscribe = activeGameService.subscribeGame(gameId, (update) => {
          sendSse('game_update', update);
        });

        const heartbeat = setInterval(() => {
          res.write(': heartbeat\n\n');
        }, 20_000);

        req.on('close', () => {
          clearInterval(heartbeat);
          unsubscribe();
        });
        return;
      }

      // Anonymous Guest Match History (Authorized per guest sessionId + token)
      if (req.method === 'GET' && pathname === '/api/history') {
        const sessionId = url.searchParams.get('sessionId') || '';
        const token = url.searchParams.get('token') || '';
        const matches = activeHistoryService.getSessionHistory({ sessionId, token });
        sendJson(res, 200, { sessionId, matches });
        return;
      }

      const historyDetailMatch = req.method === 'GET' && pathname.match(/^\/api\/history\/([a-z0-9_]+)$/i);
      if (historyDetailMatch) {
        const matchId = historyDetailMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const token = url.searchParams.get('token') || '';
        const match = activeHistoryService.getMatchDetail({ sessionId, token, matchId });
        sendJson(res, 200, { match });
        return;
      }

      if (req.method === 'DELETE' && pathname === '/api/history') {
        const sessionId = url.searchParams.get('sessionId') || '';
        const token = url.searchParams.get('token') || '';
        sendJson(res, 200, activeHistoryService.clearSessionHistory({ sessionId, token }));
        return;
      }

      // POST action endpoints
      if (req.method === 'POST') {
        const body = await readJsonBody(req);

        // Session history token binding
        if (pathname === '/api/sessions/history-token') {
          sendJson(res, 200, activeHistoryService.issueOrVerifyHistoryToken(body.sessionId, body.existingToken || null));
          return;
        }
        if (pathname === '/api/history/clear') {
          sendJson(res, 200, activeHistoryService.clearSessionHistory({
            sessionId: body.sessionId,
            token: body.token || body.sessionToken,
          }));
          return;
        }

        // Room endpoints
        if (pathname === '/api/rooms/create') {
          sendJson(res, 201, activeRoomBackend.createRoom(body));
          return;
        }
        if (pathname === '/api/rooms/join') {
          sendJson(res, 200, activeRoomBackend.joinRoom(body));
          return;
        }
        if (pathname === '/api/rooms/ready') {
          sendJson(res, 200, activeRoomBackend.setReady(body));
          return;
        }
        if (pathname === '/api/rooms/leave') {
          sendJson(res, 200, activeRoomBackend.leaveRoom(body));
          return;
        }
        if (pathname === '/api/rooms/disconnect') {
          sendJson(res, 200, activeRoomBackend.markDisconnected(body));
          return;
        }
        if (pathname === '/api/rooms/reconnect') {
          sendJson(res, 200, activeRoomBackend.reconnectRoom(body));
          return;
        }
        if (pathname === '/api/rooms/host/transfer') {
          sendJson(res, 200, activeRoomBackend.transferHost(body));
          return;
        }
        if (pathname === '/api/rooms/close') {
          sendJson(res, 200, activeRoomBackend.closeRoom(body));
          return;
        }
        if (pathname === '/api/rooms/start') {
          sendJson(res, 200, activeRoomBackend.startGame(body));
          return;
        }
        if (pathname === '/api/rooms/return-lobby') {
          sendJson(res, 200, activeRoomBackend.returnToLobby(body));
          return;
        }
        if (pathname === '/api/rooms/rematch') {
          sendJson(res, 200, activeRoomBackend.rematch(body));
          return;
        }
        if (pathname === '/api/rooms/ai/add') {
          sendJson(res, 200, activeRoomBackend.addAIPlayer(body));
          return;
        }
        if (pathname === '/api/rooms/ai/remove') {
          sendJson(res, 200, activeRoomBackend.removeAIPlayer(body));
          return;
        }

        // Room Chat endpoints (Phase 7 Sections 5, 6, 10)
        const roomChatSendMatch = pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/chat\/send$/i);
        if (roomChatSendMatch) {
          const roomId = roomChatSendMatch[1];
          const memberInfo = activeRoomBackend.verifyRoomMember({
            roomId,
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
          });
          const message = activeChatService.sendMemberMessage({
            roomId,
            member: memberInfo.player,
            messageType: body.messageType || 'text',
            content: body.content || '',
            quickChatId: body.quickChatId || null,
            emoteId: body.emoteId || null,
          });
          sendJson(res, 201, { message });
          return;
        }

        const roomChatReportMatch = pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/chat\/report$/i);
        if (roomChatReportMatch) {
          const roomId = roomChatReportMatch[1];
          const memberInfo = activeRoomBackend.verifyRoomMember({
            roomId,
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
          });
          const result = activeChatService.reportMessage({
            roomId,
            reporterSessionId: memberInfo.player.sessionId,
            messageId: body.messageId,
            reason: body.reason || 'inappropriate',
          });
          sendJson(res, 200, result);
          return;
        }

        // Game endpoints (Phase 6)
        if (pathname === '/api/games/solo') {
          sendJson(res, 201, activeGameService.createSoloGame(body));
          return;
        }

        const gamePlayMatch = pathname.match(/^\/api\/games\/([a-z0-9_]+)\/play$/i);
        if (gamePlayMatch) {
          sendJson(res, 200, activeGameService.submitHumanMove({
            gameId: gamePlayMatch[1],
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
            cardIds: body.cardIds,
            actionId: body.actionId || null,
          }));
          return;
        }

        const gamePassMatch = pathname.match(/^\/api\/games\/([a-z0-9_]+)\/pass$/i);
        if (gamePassMatch) {
          sendJson(res, 200, activeGameService.submitHumanPass({
            gameId: gamePassMatch[1],
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
            actionId: body.actionId || null,
          }));
          return;
        }

        const gameDisconnectMatch = pathname.match(/^\/api\/games\/([a-z0-9_]+)\/disconnect$/i);
        if (gameDisconnectMatch) {
          sendJson(res, 200, activeGameService.markPlayerDisconnected({
            gameId: gameDisconnectMatch[1],
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
          }));
          return;
        }

        const gameReconnectMatch = pathname.match(/^\/api\/games\/([a-z0-9_]+)\/reconnect$/i);
        if (gameReconnectMatch) {
          sendJson(res, 200, activeGameService.reconnectPlayer({
            gameId: gameReconnectMatch[1],
            sessionId: body.sessionId,
            sessionToken: body.sessionToken,
          }));
          return;
        }
      }

      sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
    } catch (error) {
      if (
        error instanceof BackendRoomError ||
        error instanceof AuthoritativeGameError ||
        error instanceof ChatServiceError ||
        error instanceof MatchHistoryError
      ) {
        sendJson(res, error.statusCode, { error: { code: error.code, message: error.message } });
        return;
      }
      sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Unexpected multiplayer server error.' } });
    }
  };

  handler.close = () => {
    clearInterval(graceSweepInterval);
    activeGameService.closeAllTimers();
  };
  handler.roomBackend = activeRoomBackend;
  handler.gameService = activeGameService;
  handler.chatService = activeChatService;
  handler.matchHistoryService = activeHistoryService;
  return handler;
}

export function startRoomServer({
  port = Number(process.env.ROOM_SERVER_PORT || 8787),
  host = '127.0.0.1',
  roomBackend = null,
  gameService = null,
  chatService = null,
  matchHistoryService = null,
  aiThinkDelayMs = 550,
  autoScheduleAI = true,
  chatRateLimitMax = 5,
  chatRateLimitWindowMs = 5000,
  maxHistoryPerSession = 50,
} = {}) {
  const activeHistoryService = matchHistoryService || new MatchHistoryService({ maxMatchesPerSession: maxHistoryPerSession });
  const activeChatService =
    chatService ||
    roomBackend?.getChatService?.() ||
    new RoomChatService({ rateLimitMax: chatRateLimitMax, rateLimitWindowMs: chatRateLimitWindowMs });

  const activeGameService =
    gameService ||
    roomBackend?.getGameService?.() ||
    new AuthoritativeGameService({
      defaultThinkDelayMs: aiThinkDelayMs,
      autoScheduleAI,
      matchHistoryService: activeHistoryService,
      chatService: activeChatService,
    });

  const activeRoomBackend =
    roomBackend ||
    new RoomManagerBackend({
      gameService: activeGameService,
      chatService: activeChatService,
      matchHistoryService: activeHistoryService,
      aiThinkDelayMs,
      autoScheduleAI,
    });

  const handler = createRoomHttpHandler(activeRoomBackend, {
    gameService: activeGameService,
    chatService: activeChatService,
    matchHistoryService: activeHistoryService,
  });
  const server = http.createServer(handler);
  server.on('close', () => handler.close());
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        roomBackend: activeRoomBackend,
        gameService: activeGameService,
        chatService: activeChatService,
        matchHistoryService: activeHistoryService,
        port: addr.port,
        baseUrl: `http://${host}:${addr.port}`,
      });
    });
  });
}

// Run directly when executed via `node backend/functions/src/server.js`
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startRoomServer().then(({ baseUrl }) => {
    console.log(`BIG TWO CLUB authoritative multiplayer server running at ${baseUrl}`);
  });
}
