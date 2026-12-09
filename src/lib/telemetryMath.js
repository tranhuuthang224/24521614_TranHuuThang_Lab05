export const ZONE_REFS = {
  'SEA-SG': { baselineDeg: 14.0, label: 'SEA (Singapore)' },
  'KR-SEOUL': { baselineDeg: 13.6, label: 'KR (Seoul LAN)' },
  'EU-FRA': { baselineDeg: 14.5, label: 'EU (Frankfurt)' },
};

export function calcZoneDelta(verticalRecoilDeg, zone = 'SEA-SG') {
  const ref = ZONE_REFS[zone] || ZONE_REFS['SEA-SG'];
  const delta = Number((verticalRecoilDeg - ref.baselineDeg).toFixed(2));
  return {
    zone,
    zoneLabel: ref.label,
    baselineDeg: ref.baselineDeg,
    deltaDeg: delta,
    formattedDelta: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}°`,
  };
}

export function getTelemetryBadgeState(fps) {
  if (fps >= 59.4) return 'NOMINAL';
  if (fps >= 55) return 'MARGINAL';
  return 'DESYNC';
}
