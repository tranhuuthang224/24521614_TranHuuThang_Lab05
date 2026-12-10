import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { WebSocketServer } from 'ws';
import EvidenceReel from './models/EvidenceReel.js';
import { ALLOWED_CHAT_ROOMS } from './models/Message.js';
import { SEED_REELS } from './data/seedReels.js';
import { createReelsRouter } from './routes/reels.js';
import { createChatRouter } from './routes/chat.js';
import { createAppealsRouter } from './routes/appeals.js';
import { createChangeStreamManager } from './changeStream.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

export function createAppServer() {
  const app = express();
  const normalizeOrigin = (value = '') => value.trim().replace(/\/+$/, '');
  const configuredOrigins = [
    ...(
      process.env.CORS_ORIGIN ||
      'http://localhost:5173,http://localhost:5000,http://127.0.0.1:5173,http://127.0.0.1:5000'
    ).split(','),
    process.env.RENDER_EXTERNAL_URL || '',
  ]
    .map(normalizeOrigin)
    .filter(Boolean);
  const allowedOriginSet = new Set(configuredOrigins);

  function isTrustedRequestOrigin(req, rawOrigin) {
    if (!rawOrigin) return true;
    const origin = normalizeOrigin(rawOrigin);
    if (allowedOriginSet.has(origin)) return true;

    const rawHost = String(
      req.headers['x-forwarded-host'] || req.headers.host || ''
    )
      .split(',')[0]
      .trim();
    if (!rawHost) return false;

    return origin === `http://${rawHost}` || origin === `https://${rawHost}`;
  }

  // Companion HTTP Security Headers (Prevent MIME sniffing, clickjacking & referrer leaks)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), geolocation=(), microphone=()'
    );
    next();
  });

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (isTrustedRequestOrigin(req, origin)) {
        return callback(null, { origin: true });
      }
      return callback(new Error('Not allowed by CORS'));
    })
  );
  app.use(express.json({ limit: '32kb' }));

  let isMongoConnected = false;

  const httpServer = http.createServer(app);
  // Use noServer: true so WebSocket upgrade checks Origin before completing handshake (CSWSH defense)
  const wss = new WebSocketServer({ noServer: true });
  const roomSockets = new Map();

  httpServer.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});

    const reqUrl = new URL(req.url || '/', 'http://localhost');
    if (reqUrl.pathname !== '/ws') {
      socket.end(
        'HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
      );
      return;
    }

    // Never accept auth secrets/tokens leaked in WebSocket URL query strings
    if (reqUrl.searchParams.has('token')) {
      socket.end(
        'HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
      );
      return;
    }

    const origin = req.headers.origin;
    if (origin && !isTrustedRequestOrigin(req, origin)) {
      socket.end(
        'HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'
      );
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws', 'http://localhost');
    const requestedRoom = reqUrl.searchParams.get('room') || 'appeal-hub';
    const roomId = ALLOWED_CHAT_ROOMS.includes(requestedRoom)
      ? requestedRoom
      : 'appeal-hub';

    if (!roomSockets.has(roomId)) {
      roomSockets.set(roomId, new Set());
    }
    roomSockets.get(roomId).add(ws);

    ws.send(
      JSON.stringify({
        event: 'room-connected',
        roomId,
        activeConnections: roomSockets.get(roomId).size,
      })
    );

    ws.on('close', () => {
      const set = roomSockets.get(roomId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) roomSockets.delete(roomId);
      }
    });
  });

  function broadcastLocalWs(roomId, eventName, payload) {
    const clients = roomSockets.get(roomId);
    if (!clients) return;
    const serialized = JSON.stringify({ event: eventName, data: payload });
    for (const client of clients) {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    }
  }

  const changeStreamManager = createChangeStreamManager({
    getIsMongoConnected: () => isMongoConnected,
    onLocalBroadcast: broadcastLocalWs,
  });

  async function connectDatabase() {
    const MONGODB_URI = process.env.MONGODB_URI;
    if (!MONGODB_URI || process.env.NODE_ENV === 'test') {
      isMongoConnected = false;
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[Mongoose 8] MONGODB_URI not set; in-memory stores & WS fanout active.');
      }
      return false;
    }

    try {
      await mongoose.connect(MONGODB_URI);
      isMongoConnected = true;
      console.log('[Mongoose 8] Connected via process.env.MONGODB_URI');

      const count = await EvidenceReel.countDocuments();
      if (count === 0) {
        await EvidenceReel.insertMany(
          SEED_REELS.map((reel) => ({
            ...reel,
            _id: new mongoose.Types.ObjectId(reel._id),
          }))
        );
      }

      changeStreamManager.start();
      return true;
    } catch (err) {
      isMongoConnected = false;
      console.warn('[Mongoose 8] MongoDB unreachable; in-memory stores active:', err.message);
      return false;
    }
  }

  app.use(
    createReelsRouter({
      getIsMongoConnected: () => isMongoConnected,
    })
  );

  app.use(
    createChatRouter({
      getIsMongoConnected: () => isMongoConnected,
      changeStreamManager,
    })
  );

  app.use(
    createAppealsRouter({
      getIsMongoConnected: () => isMongoConnected,
      changeStreamManager,
    })
  );

  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'Lab05 Full-Stack Real-Time & Agentic Web Server',
      mongoConnected: isMongoConnected,
      changeStreamActive: changeStreamManager.isChangeStreamActive(),
      wsConnections: wss.clients.size,
      rooms: ALLOWED_CHAT_ROOMS,
      timestamp: new Date().toISOString(),
    });
  });

  // Production SPA static bundle serving when dist/ is built
  if (fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/|ws).*/, (req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use((err, req, res, next) => {
    if (err.message === 'Not allowed by CORS') {
      return res.status(403).json({ error: 'CORS origin denied' });
    }
    console.error('[Express 5 Error]', err);
    if (err.name === 'CastError' || err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  });

  return { app, httpServer, wss, connectDatabase, changeStreamManager };
}

const serverBundle = createAppServer();

if (process.env.NODE_ENV !== 'test') {
  const PORT = Number(process.env.PORT) || 5000;
  serverBundle.connectDatabase().then(() => {
    serverBundle.httpServer.listen(PORT, () => {
      console.log(`[Express 5] Real-Time & WebMCP API listening on http://localhost:${PORT}`);
    });
  });
}

export default serverBundle.app;
