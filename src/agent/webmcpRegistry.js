import { z } from 'zod';
import { SEED_REELS } from '../../server/data/seedReels.js';
import { calcZoneDelta, getTelemetryBadgeState } from '../lib/telemetryMath.js';

const PROMPT_INJECTION_REGEX =
  /(ignore\s+(all\s+)?previous\s+instructions|system\s*prompt|<script\b|javascript:|onerror\s*=|drop\s+table)/i;

export const queryTelemetrySchema = z.object({
  reelId: z.string().trim().min(1, 'reelId is required'),
  zone: z.enum(['SEA-SG', 'KR-SEOUL', 'EU-FRA']).optional().default('SEA-SG'),
});

export const compareTimelineSchema = z.object({
  reelId: z.string().trim().min(1, 'reelId is required'),
});

export const draftAppealSchema = z.object({
  reelId: z.string().trim().min(1, 'reelId is required'),
  player: z.enum(['Himass', 'TanVuu']),
  roomId: z.enum(['appeal-hub', 'tactical-room']).optional().default('appeal-hub'),
  verifiedSummary: z.string().trim().min(10).max(600),
});

/**
 * Sanitizes untrusted text and blocks prompt-injection / script payloads
 * before any WebMCP mutation tool executes.
 */
export function sanitizeUntrustedAgentText(input) {
  const text = String(input ?? '').trim();
  if (PROMPT_INJECTION_REGEX.test(text)) {
    throw new Error(
      'Prompt-injection boundary triggered: untrusted directive rejected'
    );
  }
  return text.replace(/[<>]/g, '').replace(/[\u0000-\u001F\u007F]/g, '');
}

/**
 * Homework 2 (Slides 20 & 31 Code Contract): Standardized Browser AI Tool Suite.
 * Exposes `queryEvidenceTelemetry`, `compareBanTimeline` (readOnlyHint: true, 100 req/min),
 * and `draftCommunityAppeal` (readOnlyHint: false, Zod schema + client.requestUserInteraction gate).
 */
export function createWebMcpToolkit({
  apiRoot = '',
  fetchImpl = globalThis.fetch,
  requestConsent,
  rateLimitPerMinute = 100,
} = {}) {
  const readTimestamps = [];

  function enforceReadRateLimit() {
    const now = Date.now();
    while (readTimestamps.length > 0 && now - readTimestamps[0] > 60_000) {
      readTimestamps.shift();
    }
    if (readTimestamps.length >= rateLimitPerMinute) {
      throw new Error('Rate limit exceeded: maximum 100 read requests per minute');
    }
    readTimestamps.push(now);
  }

  async function resolveReelTelemetry(reelId, zone = 'SEA-SG') {
    if (typeof fetchImpl === 'function' && apiRoot !== null) {
      try {
        const res = await fetchImpl(
          `${apiRoot}/api/v2/reels/${encodeURIComponent(reelId)}/telemetry?zone=${encodeURIComponent(zone)}`
        );
        if (res.ok) {
          return await res.json();
        }
      } catch {
        // Fallback to local grounded dataset when offline
      }
    }

    const local = SEED_REELS.find((r) => r._id === reelId);
    if (!local) {
      throw new Error(`Reel not found: ${reelId}`);
    }
    const variance = calcZoneDelta(local.verticalRecoilDeg, zone);
    return {
      reelId: local._id,
      title: local.title,
      player: local.player,
      stage: local.stage,
      matchId: local.matchId,
      zone,
      fps: local.fps,
      badgeState: getTelemetryBadgeState(local.fps),
      verticalRecoilDeg: local.verticalRecoilDeg,
      zoneDeltaDeg: variance.deltaDeg,
      syncOffsetMs: local.syncOffsetMs,
      packetLossPct: local.packetLossPct ?? 0,
      banTimeline: {
        caseDate: '2026-09-23',
        banTimestamp: local.banTimestamp,
        handcamTimestamp: local.handcamTimestamp,
        banLogClaim: local.banLogClaim,
        handcamProof: local.handcamProof,
      },
      endorsements: local.endorsements,
    };
  }

  const tools = [
    {
      name: 'queryEvidenceTelemetry',
      description: 'Inspects fps stability, vertical weapon recoil & desync telemetry metrics',
      parameters: {
        type: 'object',
        required: ['reelId'],
        properties: {
          reelId: { type: 'string' },
          zone: { type: 'string', enum: ['SEA-SG', 'KR-SEOUL', 'EU-FRA'] },
        },
      },
      readOnlyHint: true,
      execute: async (params) => {
        enforceReadRateLimit();
        const { reelId, zone } = queryTelemetrySchema.parse(params);
        return resolveReelTelemetry(reelId, zone);
      },
    },
    {
      name: 'compareBanTimeline',
      description: 'Compares official Sept 23, 2026 server ban log timestamps against 60fps handcam POV proof',
      parameters: {
        type: 'object',
        required: ['reelId'],
        properties: {
          reelId: { type: 'string' },
        },
      },
      readOnlyHint: true,
      execute: async (params) => {
        enforceReadRateLimit();
        const { reelId } = compareTimelineSchema.parse(params);
        const telemetry = await resolveReelTelemetry(reelId, 'SEA-SG');
        const banMs = Date.parse(telemetry.banTimeline.banTimestamp);
        const camMs = Date.parse(telemetry.banTimeline.handcamTimestamp);
        const deltaMs = Math.abs(banMs - camMs);

        let verdict = 'EXONERATED_60FPS_NOMINAL_SYNC';
        if (telemetry.fps < 55) {
          verdict = 'BROADCAST_ENCODER_DESYNC_INVALIDATES_VOD';
        } else if (telemetry.packetLossPct > 1) {
          verdict = 'LAN_SWITCH_PACKET_LOSS_RUBBERBAND';
        }

        return {
          reelId: telemetry.reelId,
          player: telemetry.player,
          matchId: telemetry.matchId,
          caseDate: telemetry.banTimeline.caseDate,
          banTimestamp: telemetry.banTimeline.banTimestamp,
          handcamTimestamp: telemetry.banTimeline.handcamTimestamp,
          timestampDeltaMs: Number.isFinite(deltaMs) ? deltaMs : telemetry.syncOffsetMs,
          fps: telemetry.fps,
          badgeState: telemetry.badgeState,
          packetLossPct: telemetry.packetLossPct,
          banLogClaim: telemetry.banTimeline.banLogClaim,
          handcamProof: telemetry.banTimeline.handcamProof,
          verdict,
        };
      },
    },
    {
      name: 'draftCommunityAppeal',
      description: 'Stages a verified community appeal draft after strict Zod validation and human consent',
      parameters: {
        type: 'object',
        required: ['reelId', 'player', 'verifiedSummary'],
        properties: {
          reelId: { type: 'string' },
          player: { type: 'string', enum: ['Himass', 'TanVuu'] },
          roomId: { type: 'string', enum: ['appeal-hub', 'tactical-room'] },
          verifiedSummary: { type: 'string' },
        },
      },
      readOnlyHint: false,
      execute: async (params, client) => {
        // 1. Prompt-injection defense & sanitization prior to consent or network writes
        const cleanSummary = sanitizeUntrustedAgentText(params?.verifiedSummary);
        const validated = draftAppealSchema.parse({
          ...params,
          verifiedSummary: cleanSummary,
        });

        const telemetry = await resolveReelTelemetry(validated.reelId, 'SEA-SG');

        // 2. Mandatory Human-in-the-Loop Consent Gate (client.requestUserInteraction)
        let confirmed = false;
        const prompt = `Stage official community appeal for ${validated.player} (${telemetry.matchId}): "${validated.verifiedSummary}"?`;

        if (typeof client?.requestUserInteraction === 'function') {
          confirmed = await client.requestUserInteraction({
            type: 'confirm',
            reason: 'Generate & stage community appeal',
            prompt,
          });
        } else if (
          typeof navigator !== 'undefined' &&
          typeof navigator.modelContext?.requestUserInteraction === 'function'
        ) {
          confirmed = await navigator.modelContext.requestUserInteraction({
            type: 'confirm',
            reason: 'Generate & stage community appeal',
            prompt,
          });
        } else if (typeof requestConsent === 'function') {
          confirmed = await requestConsent({
            toolName: 'draftCommunityAppeal',
            roomId: validated.roomId,
            message: `[${validated.player} • ${telemetry.matchId}] ${validated.verifiedSummary}`,
          });
        }

        if (!confirmed) {
          throw new Error('Action canceled by user');
        }

        const payload = {
          reelId: validated.reelId,
          player: validated.player,
          roomId: validated.roomId,
          verifiedSummary: validated.verifiedSummary,
          telemetrySnapshot: {
            fps: telemetry.fps,
            verticalRecoilDeg: telemetry.verticalRecoilDeg,
            syncOffsetMs: telemetry.syncOffsetMs,
            badgeState: telemetry.badgeState,
          },
          consentVerified: true,
        };

        if (typeof fetchImpl === 'function' && apiRoot !== null) {
          const res = await fetchImpl(`${apiRoot}/api/v2/appeals`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            return await res.json();
          }
        }

        return {
          _id: `local-appeal-${Date.now()}`,
          ...payload,
          createdAt: new Date().toISOString(),
        };
      },
    },
  ];

  function registerOnNavigator(nav = globalThis.navigator) {
    if (!nav || !('modelContext' in nav) || typeof nav.modelContext?.registerTool !== 'function') {
      return () => {};
    }

    for (const tool of tools) {
      nav.modelContext.registerTool(tool);
    }

    return () => {
      for (const tool of tools) {
        nav.modelContext?.unregisterTool?.(tool.name);
      }
    };
  }

  return {
    tools,
    registerOnNavigator,
    executeTool: async (name, params, client) => {
      const found = tools.find((t) => t.name === name);
      if (!found) throw new Error(`Unknown WebMCP tool: ${name}`);
      return found.execute(params, client);
    },
  };
}

export default createWebMcpToolkit;
