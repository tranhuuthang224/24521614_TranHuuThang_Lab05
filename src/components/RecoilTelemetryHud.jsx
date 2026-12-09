import { memo, useMemo } from 'react';
import { calcZoneDelta } from '../lib/telemetryMath.js';

export { calcZoneDelta };

/**
 * Homework 1 (Slide 30 Code Contract): RecoilTelemetryHud.jsx
 * Derived 60fps Handcam Telemetry HUD Overlay with regional server variance
 * and visual status badges (NOMINAL / MARGINAL / DESYNC) — zero useEffect.
 */
function RecoilTelemetryHudInner({ telemetry, zone = 'SEA-SG' }) {
  const {
    fps = 60,
    verticalRecoilDeg = 0,
    syncOffsetMs = 0,
    matchId = 'PGS-2026',
  } = telemetry || {};

  // Regional telemetry filtering across tournament servers (pure derived useMemo)
  const regionalVariance = useMemo(() => {
    return calcZoneDelta(verticalRecoilDeg, zone);
  }, [verticalRecoilDeg, zone]);

  // Visual status badges: Nominal (60±1%), Marginal (55-59.3), Desync (<55)
  const badgeState =
    fps >= 59.4 ? 'NOMINAL' : fps >= 55 ? 'MARGINAL' : 'DESYNC';

  return (
    <div
      className="hud-overlay-canvas"
      data-badge-state={badgeState}
      aria-label={`Telemetry HUD: ${badgeState}, ${fps.toFixed(1)} FPS`}
    >
      <div className="hud-top-row">
        <span className={`hud-status-badge hud-badge-${badgeState.toLowerCase()}`}>
          {badgeState}
        </span>
        <span className="hud-case-stamp">SEPT 23, 2026 &bull; {matchId}</span>
      </div>

      <dl className="hud-metrics-strip">
        <div className="hud-metric">
          <dt>fps</dt>
          <dd>{fps.toFixed(1)}</dd>
        </div>
        <div className="hud-metric">
          <dt>verticalRecoilDeg</dt>
          <dd>{verticalRecoilDeg.toFixed(1)}&deg;</dd>
        </div>
        <div className="hud-metric">
          <dt>syncOffset</dt>
          <dd>{syncOffsetMs}ms</dd>
        </div>
        <div className="hud-metric">
          <dt>{regionalVariance.zone}</dt>
          <dd>{regionalVariance.formattedDelta}</dd>
        </div>
      </dl>
    </div>
  );
}

export const RecoilTelemetryHud = memo(RecoilTelemetryHudInner);
export default RecoilTelemetryHud;
