import mongoose from 'mongoose';

export const ALLOWED_CHAT_ROOMS = ['appeal-hub', 'tactical-room'];

const messageSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      trim: true,
      enum: ALLOWED_CHAT_ROOMS,
      index: true,
    },
    senderUid: {
      type: String,
      required: true,
      trim: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    role: {
      type: String,
      enum: ['supporter', 'analyst', 'moderator', 'agent'],
      default: 'supporter',
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

messageSchema.index({ roomId: 1, createdAt: 1 });

export const Message =
  mongoose.models.Message || mongoose.model('Message', messageSchema);

export default Message;
