import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import EvidenceReel from './models/EvidenceReel.js';
import { SEED_REELS } from './data/seedReels.js';
import { createReelsRouter } from './routes/reels.js';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile('.env');
}

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI;

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

let isMongoConnected = false;

export async function connectDatabase() {
  if (!MONGODB_URI || process.env.NODE_ENV === 'test') {
    isMongoConnected = false;
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Mongoose 8] MONGODB_URI not set; in-memory reel store active.');
    }
    return false;
  }

  try {
    // Mongoose 8+ modern connection syntax (zero legacy connection flags)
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
      console.log(`[Mongoose 8] Seeded ${SEED_REELS.length} EvidenceReel documents.`);
    }
    return true;
  } catch (err) {
    isMongoConnected = false;
    console.warn('[Mongoose 8] MongoDB unreachable; in-memory store active:', err.message);
    return false;
  }
}

app.use(
  createReelsRouter({
    getIsMongoConnected: () => isMongoConnected,
  })
);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'Lab05 Express 5 + Mongoose 8 Server',
    mongoConnected: isMongoConnected,
    timestamp: new Date().toISOString(),
  });
});

// Express 5 centralized async error handler
app.use((err, req, res, next) => {
  console.error('[Express 5 Error]', err);
  if (err.name === 'CastError' || err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  return res.status(500).json({ error: 'Internal server error' });
});

if (process.env.NODE_ENV !== 'test') {
  connectDatabase().then(() => {
    app.listen(PORT, () => {
      console.log(`[Express 5] Server running at http://localhost:${PORT}`);
    });
  });
}

export default app;
