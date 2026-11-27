import express from 'express';
import mongoose from 'mongoose';
import EvidenceReel from '../models/EvidenceReel.js';
import { SEED_REELS } from '../data/seedReels.js';

export function createReelsRouter({ getIsMongoConnected, memoryReels = SEED_REELS.map((r) => ({ ...r })) }) {
  const router = express.Router();

  // GET /api/v2/reels — sorted by createdAt desc, endorsements desc
  router.get('/api/v2/reels', async (req, res) => {
    const { player, tag } = req.query;

    if (getIsMongoConnected()) {
      const filter = {};
      if (player) filter.player = player;
      if (tag) filter.tag = tag;

      const reels = await EvidenceReel.find(filter)
        .sort({ createdAt: -1, endorsements: -1 })
        .lean();
      return res.status(200).json(reels);
    }

    const filtered = memoryReels.filter((reel) => {
      if (player && reel.player !== player) return false;
      if (tag && reel.tag !== tag) return false;
      return true;
    });
    return res.status(200).json(filtered);
  });

  // PATCH /api/v2/reels/:id/endorse — Express 5 async + atomic $inc counter
  router.patch('/api/v2/reels/:id/endorse', async (req, res) => {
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

    // Atomic synchronous in-memory increment when MongoDB is offline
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
