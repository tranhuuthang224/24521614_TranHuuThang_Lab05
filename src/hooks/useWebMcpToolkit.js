import { useEffect, useMemo, useRef } from 'react';
import { createWebMcpToolkit } from '../agent/webmcpRegistry.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const API_ROOT = API_BASE.endsWith('/api')
  ? API_BASE.slice(0, -4)
  : API_BASE;

/**
 * Homework 2 Lifecycle Hook:
 * Registers queryEvidenceTelemetry, compareBanTimeline, and draftCommunityAppeal
 * on navigator.modelContext when available and unregisters all tools cleanly on unmount.
 */
export function useWebMcpToolkit({ requestInAppConsent }) {
  const consentRef = useRef(requestInAppConsent);
  consentRef.current = requestInAppConsent;

  const toolkit = useMemo(
    () =>
      createWebMcpToolkit({
        apiRoot: API_ROOT,
        requestConsent: (details) => consentRef.current?.(details),
      }),
    []
  );

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('modelContext' in navigator)) {
      return undefined;
    }
    return toolkit.registerOnNavigator(navigator);
  }, [toolkit]);

  return {
    tools: toolkit.tools,
    executeTool: toolkit.executeTool,
    isNativeWebMcp:
      typeof navigator !== 'undefined' && 'modelContext' in navigator,
  };
}

export default useWebMcpToolkit;
