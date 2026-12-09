import mongoose from 'mongoose';

const communityAppealSchema = new mongoose.Schema(
  {
    reelId: { type: String, required: true, trim: true },
    player: {
      type: String,
      required: true,
      enum: ['Himass', 'TanVuu'],
    },
    roomId: {
      type: String,
      default: 'appeal-hub',
      enum: ['appeal-hub', 'tactical-room'],
    },
    verifiedSummary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    telemetrySnapshot: {
      fps: { type: Number, default: 60 },
      verticalRecoilDeg: { type: Number, default: 0 },
      syncOffsetMs: { type: Number, default: 0 },
      badgeState: { type: String, default: 'NOMINAL' },
    },
    consentVerified: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  { timestamps: true }
);

export const CommunityAppeal =
  mongoose.models.CommunityAppeal ||
  mongoose.model('CommunityAppeal', communityAppealSchema);

export default CommunityAppeal;
