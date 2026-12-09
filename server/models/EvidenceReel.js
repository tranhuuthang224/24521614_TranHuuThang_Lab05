import mongoose from 'mongoose';

const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    player: {
      type: String,
      required: true,
      trim: true,
      enum: ['Himass', 'TanVuu'],
    },
    stage: { type: String, required: true, trim: true },
    tag: { type: String, required: true, trim: true },
    matchId: { type: String, required: true, trim: true },
    videoUrl: { type: String, required: true },
    fps: { type: Number, required: true, default: 60 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, default: 0 },
    endorsements: { type: Number, default: 0, min: 0 },
    banTimestamp: { type: String, default: '2026-09-23T13:12:04.420Z' },
    handcamTimestamp: { type: String, default: '2026-09-23T13:12:04.420Z' },
    packetLossPct: { type: Number, default: 0 },
    banLogClaim: { type: String, default: '' },
    handcamProof: { type: String, default: '' },
    summary: { type: String, default: '' },
    tickerText: { type: String, default: '' },
  },
  { timestamps: true }
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });

export const EvidenceReel =
  mongoose.models.EvidenceReel ||
  mongoose.model('EvidenceReel', evidenceReelSchema);

export default EvidenceReel;
