import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import CommunityAppeal from '../models/CommunityAppeal.js';

const INJECTION_PATTERN =
  /(ignore\s+(all\s+)?previous\s+instructions|system\s*prompt|<script\b|javascript:|onerror\s*=|drop\s+table)/i;

const appealPayloadSchema = z.object({
  reelId: z.string().trim().min(1),
  player: z.enum(['Himass', 'TanVuu']),
  roomId: z.enum(['appeal-hub', 'tactical-room']).optional().default('appeal-hub'),
  verifiedSummary: z.string().trim().min(10).max(600),
  telemetrySnapshot: z
    .object({
      fps: z.number(),
      verticalRecoilDeg: z.number(),
      syncOffsetMs: z.number(),
      badgeState: z.string(),
    })
    .optional(),
  consentVerified: z.literal(true),
});

export function createAppealsRouter({
  getIsMongoConnected,
  changeStreamManager,
  memoryAppeals = [
    {
      _id: 'appeal-seed-001',
      reelId: '674000000000000000000101',
      player: 'Himass',
      roomId: 'appeal-hub',
      verifiedSummary:
        'Sept 23, 2026 PGS-2026-M04 60.0fps overhead handcam matches 8000Hz HID mouse pull with 0ms offset.',
      telemetrySnapshot: {
        fps: 60.0,
        verticalRecoilDeg: 14.2,
        syncOffsetMs: 0,
        badgeState: 'NOMINAL',
      },
      consentVerified: true,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
  ],
}) {
  const router = express.Router();

  router.get('/api/v2/appeals', async (req, res) => {
    if (getIsMongoConnected()) {
      const list = await CommunityAppeal.find()
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      return res.status(200).json(
        list.map((doc) => ({
          ...doc,
          _id: String(doc._id),
        }))
      );
    }

    return res.status(200).json([...memoryAppeals].reverse());
  });

  router.post('/api/v2/appeals', async (req, res) => {
    const rawSummary = String(req.body?.verifiedSummary || '');
    if (INJECTION_PATTERN.test(rawSummary)) {
      return res.status(400).json({
        error: 'Prompt-injection or unsafe script boundary violation blocked',
      });
    }

    const parsed = appealPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid appeal payload',
      });
    }

    const sanitizedSummary = parsed.data.verifiedSummary
      .replace(/[<>]/g, '')
      .trim();

    if (getIsMongoConnected()) {
      const created = await CommunityAppeal.create({
        ...parsed.data,
        verifiedSummary: sanitizedSummary,
      });
      const serialized = {
        ...created.toObject(),
        _id: String(created._id),
      };
      await changeStreamManager?.broadcastRoomEvent?.(
        parsed.data.roomId,
        'appeal-staged',
        serialized
      );
      return res.status(201).json(serialized);
    }

    const record = {
      _id: `appeal-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      verifiedSummary: sanitizedSummary,
      createdAt: new Date().toISOString(),
    };
    memoryAppeals.push(record);
    await changeStreamManager?.broadcastRoomEvent?.(
      parsed.data.roomId,
      'appeal-staged',
      record
    );
    return res.status(201).json(record);
  });

  return router;
}

export default createAppealsRouter;
