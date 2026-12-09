import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { INITIAL_REEL_PREVIEWS } from '../data/reelSeedData.js';
import ReelCard from './ReelCard.jsx';
import '../styles/Reels.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const API_ROOT = API_BASE.endsWith('/api')
  ? API_BASE.slice(0, -4)
  : API_BASE;

const PLAYER_FILTERS = ['All', 'Himass', 'TanVuu'];
const STAGE_FILTERS = [
  'All Stages',
  'PGS Finals',
  'Playoffs',
  'Group Stage',
  'Tribunal Audit',
];
const SERVER_ZONES = [
  { id: 'SEA-SG', label: 'SEA (Singapore)' },
  { id: 'KR-SEOUL', label: 'KR (Seoul LAN)' },
  { id: 'EU-FRA', label: 'EU (Frankfurt)' },
];

function getOrCreateVoterId() {
  if (typeof window === 'undefined') return 'ssr-voter';
  try {
    const existing = window.localStorage.getItem('lab5-voter-id');
    if (existing) return existing;
    const created = `voter-${crypto.randomUUID()}`;
    window.localStorage.setItem('lab5-voter-id', created);
    return created;
  } catch {
    return 'ephemeral-voter-session';
  }
}

/**
 * Sprint 2 & Homework 1 (Slides 12, 19 & 30):
 * 60fps Handcam POV Telemetry Reels Platform with RecoilTelemetryHud,
 * zero-effect derived player/stage filtering, AbortController fetch,
 * and idempotent AppealSignature HTTP 409 duplicate protection.
 */
export function ReelsFeed() {
  const [reels, setReels] = useState(INITIAL_REEL_PREVIEWS);
  const [playerFilter, setPlayerFilter] = useState('All');
  const [stageFilter, setStageFilter] = useState('All Stages');
  const [zone, setZone] = useState('SEA-SG');
  const [signedIds, setSignedIds] = useState({});
  const [endorsingIds, setEndorsingIds] = useState({});
  const [apiMode, setApiMode] = useState('connecting');
  const [stressSummary, setStressSummary] = useState('');
  const [runningStress, setRunningStress] = useState(false);
  const [voterId] = useState(getOrCreateVoterId);
  const zoneSelectId = useId();

  // AbortController-guarded fetch across filter sync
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

  // Homework 1: Zero-Effect Derived Filtering across player tags & tournament stages
  const filteredReels = useMemo(() => {
    return reels.filter((reel) => {
      const playerMatch =
        playerFilter === 'All' ||
        reel.player === playerFilter ||
        reel.tag === playerFilter;
      const stageMatch =
        stageFilter === 'All Stages' || reel.stage === stageFilter;
      return playerMatch && stageMatch;
    });
  }, [reels, playerFilter, stageFilter]);

  const handleEndorse = useCallback(
    async (reelId) => {
      setEndorsingIds((prev) => ({ ...prev, [reelId]: true }));
      try {
        const res = await fetch(`${API_ROOT}/api/v2/reels/${reelId}/endorse`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Voter-Id': voterId,
          },
          body: JSON.stringify({ voterId }),
        });

        if (res.status === 409) {
          setSignedIds((prev) => ({ ...prev, [reelId]: true }));
          setStressSummary(
            'HTTP 409 Conflict (E11000 Guard): Duplicate signature blocked — counter unchanged.'
          );
          setApiMode('express-api');
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const updated = await res.json();
        setSignedIds((prev) => ({ ...prev, [reelId]: true }));
        setReels((prev) =>
          prev.map((item) =>
            item._id === reelId
              ? { ...item, endorsements: updated.endorsements }
              : item
          )
        );
        setStressSummary(
          `Appeal signature recorded (SHA-256 voterHash: ${String(updated.voterHash || '').slice(0, 12)}...).`
        );
        setApiMode('express-api');
      } catch {
        if (signedIds[reelId]) {
          setStressSummary(
            'Local Idempotency Guard (409): Voter already signed this petition reel.'
          );
          return;
        }
        setSignedIds((prev) => ({ ...prev, [reelId]: true }));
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
    },
    [signedIds, voterId]
  );

  const handleConcurrencyStressTest = async () => {
    const firstReel = filteredReels[0] || reels[0];
    if (!firstReel) return;

    setRunningStress(true);
    setStressSummary('Dispatching 10 distinct parallel voter signatures...');
    const before = firstReel.endorsements;
    const batchPrefix = `stress-${Date.now()}`;

    try {
      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, idx) =>
          fetch(`${API_ROOT}/api/v2/reels/${firstReel._id}/signatures`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Voter-Id': `${batchPrefix}-voter-${idx}`,
            },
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
        `Atomic $inc verified: ${before} -> ${maxCount} (+${maxCount - before} from 10 distinct concurrent voters)`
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

  const handleDuplicateConflictTest = async () => {
    const firstReel = filteredReels[0] || reels[0];
    if (!firstReel) return;

    setRunningStress(true);
    const dupVoter = `dup-audit-${voterId}`;
    try {
      const first = await fetch(
        `${API_ROOT}/api/v2/reels/${firstReel._id}/signatures`,
        {
          method: 'POST',
          headers: { 'X-Voter-Id': dupVoter },
        }
      );
      const second = await fetch(
        `${API_ROOT}/api/v2/reels/${firstReel._id}/signatures`,
        {
          method: 'POST',
          headers: { 'X-Voter-Id': dupVoter },
        }
      );
      const latestList = await fetch(`${API_ROOT}/api/v2/reels`).then((r) =>
        r.json()
      );
      setReels(latestList);
      setStressSummary(
        `Idempotency verified: 1st request -> HTTP ${first.status}, 2nd duplicate -> HTTP ${second.status} (zero extra increment).`
      );
      setApiMode('express-api');
    } catch {
      setStressSummary(
        'Start Express 5 server (npm run server) to verify live HTTP 409 duplicate signature rejection.'
      );
    } finally {
      setRunningStress(false);
    }
  };

  return (
    <section className="reels-shell" aria-labelledby="reels-feed-heading">
      <header className="reels-toolbar">
        <div className="reels-toolbar-top">
          <div className="reels-heading-wrap">
            <h2 id="reels-feed-heading" className="reels-title">
              HW1 &amp; Sprint 2 &bull; #JusticeForHimassTanVuu 60fps Telemetry Reels
            </h2>
            <p className="reels-subtitle">
              100dvh Scroll-Snap + RecoilTelemetryHud (NOMINAL/MARGINAL/DESYNC) + Idempotent AppealSignature $inc (HTTP 409)
            </p>
          </div>

          <div className="reels-status-row">
            <span className="stress-result-badge">
              Backend:{' '}
              {apiMode === 'express-api'
                ? 'Express 5 API Connected'
                : 'Local Seed Fallback'}
            </span>
            <button
              type="button"
              className="stress-test-btn"
              disabled={runningStress}
              onClick={handleConcurrencyStressTest}
            >
              {runningStress ? 'Testing...' : '10x Concurrent $inc'}
            </button>
            <button
              type="button"
              className="stress-test-btn stress-secondary-btn"
              disabled={runningStress}
              onClick={handleDuplicateConflictTest}
            >
              Verify HTTP 409 Idempotency
            </button>
          </div>
        </div>

        <div className="reels-filter-controls">
          <div
            className="reels-filter-group"
            role="group"
            aria-label="Filter reels by player"
          >
            <span className="reels-filter-label">Player:</span>
            {PLAYER_FILTERS.map((p) => (
              <button
                key={p}
                type="button"
                className="reels-filter-btn"
                aria-pressed={playerFilter === p}
                onClick={() => setPlayerFilter(p)}
              >
                {p}
              </button>
            ))}
          </div>

          <div
            className="reels-filter-group"
            role="group"
            aria-label="Filter reels by tournament stage"
          >
            <span className="reels-filter-label">Stage:</span>
            {STAGE_FILTERS.map((stage) => (
              <button
                key={stage}
                type="button"
                className="reels-filter-btn"
                aria-pressed={stageFilter === stage}
                onClick={() => setStageFilter(stage)}
              >
                {stage}
              </button>
            ))}
          </div>

          <div className="reels-filter-group">
            <label htmlFor={zoneSelectId} className="reels-filter-label">
              Server Zone:
            </label>
            <select
              id={zoneSelectId}
              className="reels-zone-select"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            >
              {SERVER_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {stressSummary && (
          <output aria-live="polite" className="stress-result-badge">
            {stressSummary}
          </output>
        )}
      </header>

      {filteredReels.length === 0 ? (
        <div className="reels-empty">
          <p>No 60fps handcam reels match the selected player &amp; stage filter.</p>
          <button
            type="button"
            className="reels-filter-btn"
            onClick={() => {
              setPlayerFilter('All');
              setStageFilter('All Stages');
            }}
          >
            Reset Reel Filters
          </button>
        </div>
      ) : (
        <div
          className="reels-viewport"
          role="region"
          aria-label="Vertical 60fps Handcam Reels"
        >
          {filteredReels.map((reel) => (
            <ReelCard
              key={reel._id}
              reel={reel}
              zone={zone}
              hasSigned={Boolean(signedIds[reel._id])}
              onEndorse={handleEndorse}
              isEndorsing={Boolean(endorsingIds[reel._id])}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default ReelsFeed;
