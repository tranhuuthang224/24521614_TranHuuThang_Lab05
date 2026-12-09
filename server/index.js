import fs from 'node:fs';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { WebSocketServer } from 'ws';
import EvidenceReel from './models/EvidenceReel.js';
import { SEED_REELS } from './data/seedReels.js';
import { createReelsRouter } from './routes/reels.js';
import { createChatRouter } from './routes/chat.js';
import { createAppealsRouter } from './routes/appeals.js';
import { createChangeStreamManager } from './changeStream.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

export function createAppServer() {
  const app = express();
  const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

  app.use(cors({ origin: CORS_ORIGIN }));
  app.use(express.json());

  let isMongoConnected = false;

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const roomSockets = new Map();

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws', 'http://localhost');
    const roomId = reqUrl.searchParams.get('room') || 'appeal-hub';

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
      timestamp: new Date().toISOString(),
    });
  });

  app.use((err, req, res, next) => {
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
