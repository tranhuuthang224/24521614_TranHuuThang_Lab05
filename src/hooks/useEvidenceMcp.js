import { useCallback, useEffect, useRef } from 'react';
import { useAppState } from '../context/AppProvider.jsx';

/**
 * Exercise 3.1 (Slide 15 Code Contract):
 * Registers read-only WebMCP tool `searchEvidenceClips` on navigator.modelContext
 * with clean unregisterTool() teardown on unmount.
 */
export function useEvidenceMcp() {
  const { evidenceList } = useAppState();
  const evidenceRef = useRef(evidenceList);
  evidenceRef.current = evidenceList;

  const queryClips = useCallback(async ({ player = '', stage = '' } = {}) => {
    const p = String(player).trim().toLowerCase();
    const s = String(stage).trim().toLowerCase();

    const matches = evidenceRef.current.filter((clip) => {
      const playerOk =
        !p ||
        clip.player.toLowerCase().includes(p) ||
        clip.tag.toLowerCase().includes(p);
      const stageOk = !s || clip.stage.toLowerCase().includes(s);
      return playerOk && stageOk;
    });

    return {
      count: matches.length,
      clips: matches.map((c) => ({
        _id: c._id,
        title: c.title,
        player: c.player,
        stage: c.stage,
        fps: c.fps,
        verticalRecoilDeg: c.verticalRecoilDeg,
        syncOffsetMs: c.syncOffsetMs,
        endorsements: c.endorsements,
      })),
    };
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
      name: 'searchEvidenceClips',
      description: 'Query FPS telemetry and handcam clips by player',
      parameters: {
        type: 'object',
        properties: {
          player: { type: 'string' },
          stage: { type: 'string' },
        },
      },
      readOnlyHint: true,
      execute: async (params) => queryClips(params),
    });

    return () => {
      navigator.modelContext?.unregisterTool?.('searchEvidenceClips');
    };
  }, [queryClips]);

  return {
    isWebMcpNative:
      typeof navigator !== 'undefined' && 'modelContext' in navigator,
    runSearchEvidenceClips: queryClips,
  };
}

export default useEvidenceMcp;
