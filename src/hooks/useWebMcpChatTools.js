import { useCallback, useEffect, useRef } from 'react';
import { z } from 'zod';

const sendMessageSchema = z.object({
  roomId: z.enum(['appeal-hub', 'tactical-room']),
  messageContent: z.string().trim().min(1).max(500),
  authorTag: z.string().trim().min(1).max(80).optional(),
});

/**
 * Exercise 3.2 (Slide 16 & Slide 27 Code Contract):
 * Registers mutating WebMCP tool `sendSupportMessage` with strict Zod validation,
 * mandatory Human-in-the-Loop consent gate (`requestUserInteraction`), and unregisterTool teardown.
 */
export function useWebMcpChatTools({ onPostMessage, requestInAppConsent }) {
  const postRef = useRef(onPostMessage);
  const consentRef = useRef(requestInAppConsent);
  postRef.current = onPostMessage;
  consentRef.current = requestInAppConsent;

  const executeSendSupportMessage = useCallback(async (params, client) => {
    const validated = sendMessageSchema.parse(params);
    const promptText = `Post public appeal to room ${validated.roomId}: "${validated.messageContent}"?`;

    // Enforce Human-in-the-Loop Confirmation Gate prior to any mutation
    let confirmed = false;
    if (typeof client?.requestUserInteraction === 'function') {
      confirmed = await client.requestUserInteraction({
        type: 'confirm',
        reason: 'Confirm posting message to public room',
        prompt: promptText,
      });
    } else if (
      typeof navigator !== 'undefined' &&
      typeof navigator.modelContext?.requestUserInteraction === 'function'
    ) {
      confirmed = await navigator.modelContext.requestUserInteraction({
        type: 'confirm',
        prompt: promptText,
      });
    } else if (typeof consentRef.current === 'function') {
      confirmed = await consentRef.current({
        toolName: 'sendSupportMessage',
        roomId: validated.roomId,
        message: validated.messageContent,
        authorTag: validated.authorTag || 'WebMCP Copilot',
      });
    }

    if (!confirmed) {
      throw new Error('Action canceled by user');
    }

    return postRef.current({
      roomId: validated.roomId,
      text: validated.messageContent,
      senderName: validated.authorTag,
      role: 'agent',
    });
  }, []);

  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('modelContext' in navigator) ||
      typeof navigator.modelContext?.registerTool !== 'function'
    ) {
      return undefined;
    }

    navigator.modelContext.registerTool({
      name: 'sendSupportMessage',
      description: 'Post verified telemetry appeal message',
      parameters: {
        type: 'object',
        required: ['roomId', 'messageContent'],
        properties: {
          roomId: { type: 'string', enum: ['appeal-hub', 'tactical-room'] },
          messageContent: { type: 'string' },
          authorTag: { type: 'string' },
        },
      },
      readOnlyHint: false,
      execute: executeSendSupportMessage,
    });

    return () => {
      navigator.modelContext?.unregisterTool?.('sendSupportMessage');
    };
  }, [executeSendSupportMessage]);

  return {
    invokeSendSupportMessage: executeSendSupportMessage,
  };
}

export default useWebMcpChatTools;
