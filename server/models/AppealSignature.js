import crypto from 'node:crypto';
import mongoose from 'mongoose';

const appealSignatureSchema = new mongoose.Schema(
  {
    reelId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    voterHash: {
      type: String,
      required: true,
      trim: true,
    },
    player: {
      type: String,
      trim: true,
      default: 'Himass',
    },
  },
  { timestamps: true }
);

// Slide 19 & Slide 30 Contract: Compound unique index guarantees exact-once endorsement
appealSignatureSchema.index({ reelId: 1, voterHash: 1 }, { unique: true });

export function computeVoterHash(ip = '0.0.0.0', uid = 'anonymous') {
  return crypto
    .createHash('sha256')
    .update(`${ip}:${uid}`)
    .digest('hex');
}

export const AppealSignature =
  mongoose.models.AppealSignature ||
  mongoose.model('AppealSignature', appealSignatureSchema);

export default AppealSignature;
