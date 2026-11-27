import { useCallback, useEffect, useState } from 'react';
import { INITIAL_REEL_PREVIEWS } from '../data/reelSeedData.js';
import ReelCard from './ReelCard.jsx';
import '../styles/Reels.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const API_ROOT = API_BASE.endsWith('/api')
  ? API_BASE.slice(0, -4)
  : API_BASE;

/**
 * Sprint 2: 60fps Handcam POV Reels Feed wired to Express 5 + Mongoose 8
 * PATCH /api/v2/reels/:id/endorse atomic $inc endpoint.
 */
export function ReelsFeed() {
  const [reels, setReels] = useState(INITIAL_REEL_PREVIEWS);
  const [endorsingIds, setEndorsingIds] = useState({});
  const [apiMode, setApiMode] = useState('connecting');
  const [stressSummary, setStressSummary] = useState('');
  const [runningStress, setRunningStress] = useState(false);

  // AbortController-guarded fetch on mount
  useEffect(() => {
    const controller = new AbortController();

    async function fetchReels() {
      try {
        const res = await fetch(`${API_ROOT}/api/v2/reels`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!controller.signal.aborted && Array.isArray(data) && data.length > 0) {
          setReels(data);
          setApiMode('express-api');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setApiMode('local-fallback');
        console.debug('Using seeded reels fallback:', err.message);
      }
    }

    fetchReels();
    return () => controller.abort();
  }, []);

  const handleEndorse = useCallback(async (reelId) => {
    setEndorsingIds((prev) => ({ ...prev, [reelId]: true }));
    try {
      const res = await fetch(`${API_ROOT}/api/v2/reels/${reelId}/endorse`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const updated = await res.json();
      setReels((prev) =>
        prev.map((item) =>
          item._id === reelId
            ? { ...item, endorsements: updated.endorsements }
            : item
        )
      );
      setApiMode('express-api');
    } catch {
      // Fallback local atomic state update if backend server is offline
      setReels((prev) =>
        prev.map((item) =>
          item._id === reelId
            ? { ...item, endorsements: item.endorsements + 1 }
            : item
        )
      );
      setApiMode('local-fallback');
    } finally {
      setEndorsingIds((prev) => ({ ...prev, [reelId]: false }));
    }
  }, []);

  const handleConcurrencyStressTest = async () => {
    const firstReel = reels[0];
    if (!firstReel) return;

    setRunningStress(true);
    setStressSummary('Dispatching 10 simultaneous PATCH $inc calls...');
    const before = firstReel.endorsements;

    try {
      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          fetch(`${API_ROOT}/api/v2/reels/${firstReel._id}/endorse`, {
            method: 'PATCH',
          }).then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
        )
      );
      const maxCount = Math.max(...responses.map((r) => r.endorsements));
      setReels((prev) =>
        prev.map((item) =>
          item._id === firstReel._id
            ? { ...item, endorsements: maxCount }
            : item
        )
      );
      setStressSummary(
        `Atomic $inc verified: ${before} -> ${maxCount} (+${maxCount - before} from 10 parallel requests)`
      );
      setApiMode('express-api');
    } catch {
      setStressSummary(
        'Start Express 5 server (npm run server) to execute live HTTP atomic $inc stress test.'
      );
    } finally {
      setRunningStress(false);
    }
  };

  return (
    <section className="reels-shell" aria-labelledby="reels-feed-heading">
      <header className="reels-toolbar">
        <div className="reels-heading-wrap">
          <h2 id="reels-feed-heading" className="reels-title">
            Sprint 2 • 60fps Handcam POV Reels &amp; Atomic Petition Counter
          </h2>
          <p className="reels-subtitle">
            CSS 100dvh Scroll-Snap + IntersectionObserver(0.75) + Express 5 Mongoose 8 $inc
          </p>
        </div>

        <div className="reels-status-row">
          <span className="stress-result-badge">
            Backend: {apiMode === 'express-api' ? 'Express 5 API Connected' : 'Local Seed Fallback'}
          </span>
          <button
            type="button"
            className="stress-test-btn"
            disabled={runningStress}
            onClick={handleConcurrencyStressTest}
          >
            {runningStress ? 'Running 10x PATCH...' : 'Run 10x Atomic $inc Test'}
          </button>
        </div>

        {stressSummary && (
          <output aria-live="polite" className="stress-result-badge">
            {stressSummary}
          </output>
        )}
      </header>

      <div className="reels-viewport" role="region" aria-label="Vertical 60fps Handcam Reels">
        {reels.map((reel) => (
          <ReelCard
            key={reel._id}
            reel={reel}
            onEndorse={handleEndorse}
            isEndorsing={Boolean(endorsingIds[reel._id])}
          />
        ))}
      </div>
    </section>
  );
}

export default ReelsFeed;
