import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import Message, { ALLOWED_CHAT_ROOMS } from '../models/Message.js';
import {
  issueDevSessionToken,
  verifyFirebaseToken,
} from '../middleware/verifyFirebaseToken.js';

const chatPayloadSchema = z.object({
  text: z.string().trim().min(1, 'Message text is required').max(1000),
  role: z
    .enum(['supporter', 'analyst', 'moderator', 'agent'])
    .optional()
    .default('supporter'),
  senderName: z.string().trim().min(1).max(80).optional(),
});

const INITIAL_MESSAGES = {
  'appeal-hub': [
    {
      _id: 'msg-seed-001',
      roomId: 'appeal-hub',
      senderUid: 'uit-s3t-mod',
      senderName: 'S3T Telemetry Analyst',
      role: 'moderator',
      text: 'Verified 60.0 FPS handcam overlay for Himass (PGS-2026-M04) synced with 0ms offset.',
      createdAt: new Date(Date.now() - 1800000).toISOString(),
    },
    {
      _id: 'msg-seed-002',
      roomId: 'appeal-hub',
      senderUid: 'uit-s3t-judge',
      senderName: 'FairPlay Reviewer',
      role: 'analyst',
      text: 'PGS tournament viewership dropped ~66% post-sanction. Keep all petition signatures atomic and verifiable.',
      createdAt: new Date(Date.now() - 900000).toISOString(),
    },
  ],
  'tactical-room': [
    {
      _id: 'msg-seed-003',
      roomId: 'tactical-room',
      senderUid: 'khiem-s3t',
      senderName: 'Khiem (S3T)',
      role: 'analyst',
      text: 'Hen Ho Nhung Khong Yeu tactical channel online: reviewing recoil telemetry vs asymmetric effort logs.',
      createdAt: new Date(Date.now() - 1200000).toISOString(),
    },
    {
      _id: 'msg-seed-004',
      roomId: 'tactical-room',
      senderUid: 'huonggiang-s3t',
      senderName: 'Huong Giang',
      role: 'supporter',
      text: 'Confirmed zero WebSocket reconnects across room telemetry stream updates.',
      createdAt: new Date(Date.now() - 600000).toISOString(),
    },
  ],
};

function sanitizeText(raw) {
  return raw.replace(/[<>]/g, '').trim();
}

export function createChatRouter({
  getIsMongoConnected,
  changeStreamManager,
  memoryMessages = {
    'appeal-hub': INITIAL_MESSAGES['appeal-hub'].map((m) => ({ ...m })),
    'tactical-room': INITIAL_MESSAGES['tactical-room'].map((m) => ({ ...m })),
  },
}) {
  const router = express.Router();

  // Local dev session helper when Firebase client credentials are not configured in .env
  router.post('/api/v2/auth/dev-session', (req, res) => {
    const rawName = String(req.body?.name || 'Trần Hữu Thắng (24521614)').trim();
    const uid = `dev-${crypto
      .createHash('sha256')
      .update(rawName)
      .digest('hex')
      .slice(0, 12)}`;
    const user = {
      uid,
      name: sanitizeText(rawName).slice(0, 80) || 'UIT Student',
      email: `${uid}@uit.local`,
      role: 'supporter',
    };
    const token = issueDevSessionToken(user);
    return res.status(200).json({ token, user });
  });

  // GET /api/v2/chat/:roomId/messages
  router.get('/api/v2/chat/:roomId/messages', async (req, res) => {
    const { roomId } = req.params;
    if (!ALLOWED_CHAT_ROOMS.includes(roomId)) {
      return res.status(400).json({ error: 'Invalid chat room identifier' });
    }

    if (getIsMongoConnected()) {
      const list = await Message.find({ roomId })
        .sort({ createdAt: 1 })
        .limit(100)
        .lean();
      return res.status(200).json(
        list.map((doc) => ({
          ...doc,
          _id: doc._id.toString(),
        }))
      );
    }

    return res.status(200).json(memoryMessages[roomId] || []);
  });

  // POST /api/v2/chat/:roomId/messages (Protected by Firebase ID token guard)
  router.post(
    '/api/v2/chat/:roomId/messages',
    verifyFirebaseToken,
    async (req, res) => {
      const { roomId } = req.params;
      if (!ALLOWED_CHAT_ROOMS.includes(roomId)) {
        return res.status(400).json({ error: 'Invalid chat room identifier' });
      }

      const parsed = chatPayloadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid chat payload',
        });
      }

      const cleanText = sanitizeText(parsed.data.text);
      if (!cleanText) {
        return res.status(400).json({ error: 'Message text cannot be empty' });
      }

      const senderUid = req.user.uid || req.user.sub || 'unknown-uid';
      const senderName = sanitizeText(
        parsed.data.senderName || req.user.name || req.user.email || 'Verified Supporter'
      );

      if (getIsMongoConnected()) {
        const created = await Message.create({
          roomId,
          senderUid,
          senderName,
          role: parsed.data.role,
          text: cleanText,
        });

        const serialized = {
          _id: created._id.toString(),
          roomId: created.roomId,
          senderUid: created.senderUid,
          senderName: created.senderName,
          role: created.role,
          text: created.text,
          createdAt: created.createdAt,
        };

        // If standalone MongoDB (Change Stream inactive), broadcast directly
        if (!changeStreamManager.isChangeStreamActive()) {
          await changeStreamManager.broadcastRoomEvent(
            roomId,
            'chat-message',
            serialized
          );
        }

        return res.status(201).json(serialized);
      }

      const serialized = {
        _id: crypto.randomUUID(),
        roomId,
        senderUid,
        senderName,
        role: parsed.data.role,
        text: cleanText,
        createdAt: new Date().toISOString(),
      };

      if (!memoryMessages[roomId]) {
        memoryMessages[roomId] = [];
      }
      memoryMessages[roomId].push(serialized);

      await changeStreamManager.broadcastRoomEvent(
        roomId,
        'chat-message',
        serialized
      );

      return res.status(201).json(serialized);
    }
  );

  return router;
}

export default createChatRouter;
