import express from 'express';
import mongoose from 'mongoose';
import EvidenceReel from '../models/EvidenceReel.js';
import AppealSignature, { computeVoterHash } from '../models/AppealSignature.js';
import { SEED_REELS } from '../data/seedReels.js';
import { verifyDevSessionToken } from '../middleware/verifyFirebaseToken.js';

const ZONE_BASELINES = {
  'SEA-SG': 14.0,
  'KR-SEOUL': 13.6,
  'EU-FRA': 14.5,
};

function resolveVoterUid(req) {
  const headerVoter = req.headers['x-voter-id'];
  if (headerVoter && String(headerVoter).trim()) {
    return String(headerVoter).trim();
  }
  if (req.body?.voterId && String(req.body.voterId).trim()) {
    return String(req.body.voterId).trim();
  }
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const devUser = verifyDevSessionToken(token);
    if (devUser?.uid) return devUser.uid;
    return token.slice(0, 32);
  }
  return null;
}

export function createReelsRouter({
  getIsMongoConnected,
  memoryReels = SEED_REELS.map((r) => ({ ...r })),
  memorySignatures = new Set(),
}) {
  const router = express.Router();

  async function executeIdempotentEndorse(req, res, voterUid) {
    const { id } = req.params;
    const clientIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    const voterHash = computeVoterHash(clientIp, voterUid);

    if (getIsMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid reel ID format' });
      }

      const exists = await EvidenceReel.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({ error: 'Reel not found' });
      }

      try {
        await AppealSignature.create({
          reelId: id,
          voterHash,
        });
      } catch (err) {
        // Slide 19 & Slide 30 Contract: MongoServerError E11000 -> HTTP 409 Conflict with zero increment
        if (err?.code === 11000) {
          return res.status(409).json({
            error: 'Duplicate signature: voter already endorsed this reel',
            code: 'E11000_DUPLICATE_SIGNATURE',
          });
        }
        throw err;
      }

      const updated = await EvidenceReel.findByIdAndUpdate(
        id,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true }
      );
      return res.status(req.method === 'POST' ? 201 : 200).json({
        ...updated.toObject(),
        voterHash,
      });
    }

    // Atomic synchronous in-memory idempotency + counter increment when MongoDB is offline
    const target = memoryReels.find((reel) => reel._id === id);
    if (!target) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    const compoundKey = `${id}:${voterHash}`;
    if (memorySignatures.has(compoundKey)) {
      return res.status(409).json({
        error: 'Duplicate signature: voter already endorsed this reel',
        code: 'E11000_DUPLICATE_SIGNATURE',
      });
    }

    memorySignatures.add(compoundKey);
    target.endorsements += 1;
    target.updatedAt = new Date().toISOString();
    return res.status(req.method === 'POST' ? 201 : 200).json({
      ...target,
      voterHash,
    });
  }

  // GET /api/v2/reels — sorted by createdAt desc, endorsements desc
  router.get('/api/v2/reels', async (req, res) => {
    const { player, tag, stage } = req.query;

    if (getIsMongoConnected()) {
      const filter = {};
      if (player) filter.player = player;
      if (tag) filter.tag = tag;
      if (stage) filter.stage = stage;

      const reels = await EvidenceReel.find(filter)
        .sort({ createdAt: -1, endorsements: -1 })
        .lean();
      return res.status(200).json(reels);
    }

    const filtered = memoryReels.filter((reel) => {
      if (player && reel.player !== player) return false;
      if (tag && reel.tag !== tag) return false;
      if (stage && reel.stage !== stage) return false;
      return true;
    });
    return res.status(200).json(filtered);
  });

  // GET /api/v2/reels/:id/telemetry — Sub-second recoil & Sept 23, 2026 ban timeline metadata (Slide 30 & 31)
  router.get('/api/v2/reels/:id/telemetry', async (req, res) => {
    const { id } = req.params;
    const zone = req.query.zone || 'SEA-SG';

    let reel = null;
    if (getIsMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid reel ID format' });
      }
      reel = await EvidenceReel.findById(id).lean();
    } else {
      reel = memoryReels.find((item) => item._id === id) || null;
    }

    if (!reel) {
      return res.status(404).json({ error: 'Reel not found' });
    }

    const baseline = ZONE_BASELINES[zone] ?? 14.0;
    const zoneDeltaDeg = Number((reel.verticalRecoilDeg - baseline).toFixed(2));
    const badgeState =
      reel.fps >= 59.4 ? 'NOMINAL' : reel.fps >= 55 ? 'MARGINAL' : 'DESYNC';

    return res.status(200).json({
      reelId: String(reel._id),
      title: reel.title,
      player: reel.player,
      stage: reel.stage,
      matchId: reel.matchId,
      zone,
      fps: reel.fps,
      badgeState,
      verticalRecoilDeg: reel.verticalRecoilDeg,
      zoneDeltaDeg,
      syncOffsetMs: reel.syncOffsetMs ?? 0,
      packetLossPct: reel.packetLossPct ?? 0,
      banTimeline: {
        caseDate: '2026-09-23',
        banTimestamp: reel.banTimestamp || '2026-09-23T13:12:04.420Z',
        handcamTimestamp: reel.handcamTimestamp || '2026-09-23T13:12:04.420Z',
        banLogClaim:
          reel.banLogClaim ||
          'Automated pitch stabilization threshold alert during PGS match.',
        handcamProof:
          reel.handcamProof ||
          'Synchronized 60fps overhead handcam verifies manual recoil compensation.',
      },
      endorsements: reel.endorsements,
    });
  });

  // POST /api/v2/reels/:id/signatures — Always enforces AppealSignature compound unique index (Slide 30)
  router.post('/api/v2/reels/:id/signatures', async (req, res) => {
    const voterUid = resolveVoterUid(req) || 'default-session-voter';
    return executeIdempotentEndorse(req, res, voterUid);
  });

  // PATCH /api/v2/reels/:id/endorse — Supports idempotent voterHash guard (Slide 19) & raw $inc concurrency benchmark
  router.patch('/api/v2/reels/:id/endorse', async (req, res) => {
    const voterUid = resolveVoterUid(req);
    if (voterUid) {
      return executeIdempotentEndorse(req, res, voterUid);
    }

    const { id } = req.params;

    if (getIsMongoConnected()) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid reel ID format' });
      }

      const updated = await EvidenceReel.findByIdAndUpdate(
        id,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true }
      );

      if (!updated) {
        return res.status(404).json({ error: 'Reel not found' });
      }

      return res.status(200).json(updated);
    }

    const target = memoryReels.find((reel) => reel._id === id);
    if (!target) {
      return res.status(404).json({ error: 'Reel not found' });
    }
    target.endorsements += 1;
    target.updatedAt = new Date().toISOString();
    return res.status(200).json({ ...target });
  });

  return router;
}

export default createReelsRouter;
