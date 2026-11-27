import Pusher from 'pusher';
import Message from './models/Message.js';
import EvidenceReel from './models/EvidenceReel.js';

let pusherClient = null;

function getPusherServer() {
  if (pusherClient) return pusherClient;
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (PUSHER_APP_ID && PUSHER_KEY && PUSHER_SECRET && PUSHER_CLUSTER) {
    pusherClient = new Pusher({
      appId: PUSHER_APP_ID,
      key: PUSHER_KEY,
      secret: PUSHER_SECRET,
      cluster: PUSHER_CLUSTER,
      useTLS: true,
    });
    return pusherClient;
  }
  return null;
}

/**
 * Exercise 2.2 & Slide 27 Code Contract:
 * Watches MongoDB Change Streams for message inserts and evidence updates,
 * broadcasts payloads via Pusher + local WebSocket fanout, and recovers resiliently on errors.
 */
export function createChangeStreamManager({ getIsMongoConnected, onLocalBroadcast }) {
  let messageStream = null;
  let evidenceStream = null;
  let changeStreamActive = false;
  let retryTimer = null;
  let retryAttempt = 0;

  async function broadcastRoomEvent(roomId, eventName, payload) {
    const pusher = getPusherServer();
    if (pusher) {
      try {
        await pusher.trigger(`room-${roomId}`, eventName, payload);
      } catch (err) {
        console.warn('[Pusher] Broadcast failed:', err.message);
      }
    }

    if (typeof onLocalBroadcast === 'function') {
      onLocalBroadcast(roomId, eventName, payload);
    }
  }

  function reconnectChangeStream(err) {
    changeStreamActive = false;
    // Standalone MongoDB instances return code 40573 ($changeStream only on replica sets)
    if (err?.code === 40573 || /replica set/i.test(err?.message || '')) {
      console.warn(
        '[ChangeStream] Standalone MongoDB detected; falling back to direct event fanout.'
      );
      return;
    }

    retryAttempt += 1;
    const delayMs = Math.min(30000, 1000 * 2 ** Math.min(retryAttempt, 5));
    console.warn(
      `[ChangeStream] Error (${err?.message}). Reconnecting in ${delayMs}ms...`
    );
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => {
      start();
    }, delayMs);
  }

  function start() {
    if (!getIsMongoConnected()) return;

    try {
      messageStream = Message.watch([{ $match: { operationType: 'insert' } }], {
        fullDocument: 'updateLookup',
      });

      messageStream.on('change', async (change) => {
        retryAttempt = 0;
        const doc = change.fullDocument;
        if (!doc) return;
        await broadcastRoomEvent(doc.roomId, 'chat-message', {
          _id: doc._id.toString(),
          roomId: doc.roomId,
          text: doc.text,
          senderUid: doc.senderUid,
          senderName: doc.senderName,
          role: doc.role,
          createdAt: doc.createdAt,
        });
      });

      messageStream.on('error', (err) => {
        reconnectChangeStream(err);
      });

      evidenceStream = EvidenceReel.watch([], {
        fullDocument: 'updateLookup',
      });

      evidenceStream.on('change', async (change) => {
        const { operationType, fullDocument } = change;
        if (['insert', 'update'].includes(operationType) && fullDocument) {
          await broadcastRoomEvent('appeal-hub', 'evidence-updated', {
            operationType,
            document: fullDocument,
          });
        }
      });

      evidenceStream.on('error', (err) => {
        reconnectChangeStream(err);
      });

      changeStreamActive = true;
      console.log('[ChangeStream] MongoDB watch() active for Message & EvidenceReel');
    } catch (err) {
      reconnectChangeStream(err);
    }
  }

  async function stop() {
    clearTimeout(retryTimer);
    changeStreamActive = false;
    await Promise.allSettled([
      messageStream?.close?.(),
      evidenceStream?.close?.(),
    ]);
  }

  return {
    start,
    stop,
    broadcastRoomEvent,
    isChangeStreamActive: () => changeStreamActive,
  };
}

export default createChangeStreamManager;
