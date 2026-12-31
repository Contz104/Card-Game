/**
 * BIG TWO CLUB — Real-Time Authoritative Room Server (HTTP + SSE)
 * Zero external dependencies — runs locally (`npm run server`) or on any free-tier Node.js host,
 * and exposes `createRoomHttpHandler()` for Firebase Cloud Functions compatibility.
 */

import http from 'node:http';
import { BackendRoomError, RoomManagerBackend } from './rooms/room-manager-backend.js';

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
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

export function createRoomHttpHandler(roomBackend = new RoomManagerBackend()) {
  const graceSweepInterval = setInterval(() => {
    roomBackend.processExpiredGracePeriods();
  }, 5000);
  if (typeof graceSweepInterval.unref === 'function') {
    graceSweepInterval.unref();
  }

  const handler = async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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
        sendJson(res, 200, { ok: true, service: 'big-two-club-rooms', timestamp: Date.now() });
        return;
      }

      // Real-time Server-Sent Events (SSE) stream for an authorized seated player
      const sseMatch = req.method === 'GET' && pathname.match(/^\/api\/rooms\/([a-z0-9_]+)\/events$/i);
      if (sseMatch) {
        const roomId = sseMatch[1];
        const sessionId = url.searchParams.get('sessionId') || '';
        const sessionToken = url.searchParams.get('token') || '';

        const initialRoom = roomBackend.getPublicRoomAuthorized({ roomId, sessionId, sessionToken });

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

        const unsubscribe = roomBackend.subscribeRoom(roomId, (update) => {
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

      // POST room action endpoints
      if (req.method === 'POST') {
        const body = await readJsonBody(req);

        if (pathname === '/api/rooms/create') {
          sendJson(res, 201, roomBackend.createRoom(body));
          return;
        }
        if (pathname === '/api/rooms/join') {
          sendJson(res, 200, roomBackend.joinRoom(body));
          return;
        }
        if (pathname === '/api/rooms/ready') {
          sendJson(res, 200, roomBackend.setReady(body));
          return;
        }
        if (pathname === '/api/rooms/leave') {
          sendJson(res, 200, roomBackend.leaveRoom(body));
          return;
        }
        if (pathname === '/api/rooms/disconnect') {
          sendJson(res, 200, roomBackend.markDisconnected(body));
          return;
        }
        if (pathname === '/api/rooms/reconnect') {
          sendJson(res, 200, roomBackend.reconnectRoom(body));
          return;
        }
        if (pathname === '/api/rooms/host/transfer') {
          sendJson(res, 200, roomBackend.transferHost(body));
          return;
        }
        if (pathname === '/api/rooms/close') {
          sendJson(res, 200, roomBackend.closeRoom(body));
          return;
        }
        if (pathname === '/api/rooms/start') {
          sendJson(res, 200, roomBackend.startGame(body));
          return;
        }
        if (pathname === '/api/rooms/ai/add') {
          sendJson(res, 200, roomBackend.addAIPlayer(body));
          return;
        }
        if (pathname === '/api/rooms/ai/remove') {
          sendJson(res, 200, roomBackend.removeAIPlayer(body));
          return;
        }
      }

      sendJson(res, 404, { error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
    } catch (error) {
      if (error instanceof BackendRoomError) {
        sendJson(res, error.statusCode, { error: { code: error.code, message: error.message } });
        return;
      }
      sendJson(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'Unexpected room server error.' } });
    }
  };

  handler.close = () => clearInterval(graceSweepInterval);
  return handler;
}

export function startRoomServer({ port = Number(process.env.ROOM_SERVER_PORT || 8787), host = '127.0.0.1', roomBackend = new RoomManagerBackend() } = {}) {
  const handler = createRoomHttpHandler(roomBackend);
  const server = http.createServer(handler);
  server.on('close', () => handler.close());
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        roomBackend,
        port: addr.port,
        baseUrl: `http://${host}:${addr.port}`,
      });
    });
  });
}

// Run directly when executed via `node backend/functions/src/server.js`
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startRoomServer().then(({ baseUrl }) => {
    console.log(`BIG TWO CLUB authoritative room server running at ${baseUrl}`);
  });
}
