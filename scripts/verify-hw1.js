/**
 * scripts/verify-hw1.js
 * Verification Suite for Lab 05 Homework 1 (Slides 19 & 30):
 * #JusticeForHimassTanVuu Telemetry Reels Platform, RecoilTelemetryHud,
 * AppealSignature compound unique index, and HTTP 409 idempotent $inc pipeline.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calcZoneDelta, getTelemetryBadgeState } from '../src/lib/telemetryMath.js';
import { computeVoterHash } from '../server/models/AppealSignature.js';

process.env.NODE_ENV = 'test';

const { createAppServer } = await import('../server/index.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const results = [];

function assert(condition, description) {
  if (condition) {
    results.push({ pass: true, desc: description });
    console.log(`  \x1b[32mPASS\x1b[0m ${description}`);
  } else {
    results.push({ pass: false, desc: description });
    console.error(`  \x1b[31mFAIL\x1b[0m ${description}`);
  }
}

console.log('\n============================================================');
console.log('  LAB 05 HOMEWORK 1 (TELEMETRY HUD & IDEMPOTENT $INC) SUITE');
console.log('============================================================\n');

// 1. Check RecoilTelemetryHud Contract (Slide 30)
const hudPath = path.join(rootDir, 'src', 'components', 'RecoilTelemetryHud.jsx');
assert(fs.existsSync(hudPath), 'src/components/RecoilTelemetryHud.jsx exists');
if (fs.existsSync(hudPath)) {
  const src = fs.readFileSync(hudPath, 'utf8');
  assert(src.includes('useMemo') && !/useEffect\s*\(/.test(src), 'RecoilTelemetryHud computes regionalVariance via useMemo with zero useEffect');
  assert(src.includes('NOMINAL') && src.includes('MARGINAL') && src.includes('DESYNC'), 'Computes NOMINAL (>=59.4), MARGINAL (>=55), and DESYNC (<55) badge states');
  assert(src.includes('hud-overlay-canvas'), 'Renders .hud-overlay-canvas telemetry HUD overlay');
}

const seaDelta = calcZoneDelta(14.2, 'SEA-SG');
assert(seaDelta.deltaDeg === 0.2 && seaDelta.formattedDelta === '+0.2°', 'calcZoneDelta calculates regional server recoil delta accurately');
assert(
  getTelemetryBadgeState(60.0) === 'NOMINAL' &&
    getTelemetryBadgeState(57.5) === 'MARGINAL' &&
    getTelemetryBadgeState(54.2) === 'DESYNC',
  'Badge thresholds classify NOMINAL (>=59.4), MARGINAL (55-59.3), and DESYNC (<55)'
);

// 2. Check Zero-Effect Derived Filtering in ReelsFeed.jsx
const feedPath = path.join(rootDir, 'src', 'components', 'ReelsFeed.jsx');
assert(fs.existsSync(feedPath), 'src/components/ReelsFeed.jsx exists');
if (fs.existsSync(feedPath)) {
  const src = fs.readFileSync(feedPath, 'utf8');
  assert(src.includes('useMemo') && src.includes('playerFilter') && src.includes('stageFilter'), 'ReelsFeed filters across player tags and tournament stages via useMemo');
  assert(src.includes('new AbortController()') && src.includes('controller.abort()'), 'ReelsFeed binds async fetch to AbortController cleanup');
  assert(src.includes('key={reel._id}'), 'Maps ReelCard items strictly with stable key={reel._id}');
}

// 3. Check Mongoose 8 AppealSignature Compound Unique Index Contract (Slide 19 & 30)
const sigModelPath = path.join(rootDir, 'server', 'models', 'AppealSignature.js');
assert(fs.existsSync(sigModelPath), 'server/models/AppealSignature.js exists');
if (fs.existsSync(sigModelPath)) {
  const src = fs.readFileSync(sigModelPath, 'utf8');
  assert(src.includes('{ reelId: 1, voterHash: 1 }') && src.includes('unique: true'), 'Defines compound unique index { reelId: 1, voterHash: 1 }');
  assert(src.includes("createHash('sha256')"), 'Computes SHA-256 voterHash fingerprint');
}
const sampleHash = computeVoterHash('127.0.0.1', 'uid-24521614');
assert(sampleHash.length === 64, 'computeVoterHash outputs 64-char hex SHA-256 digest');

// 4. Live HTTP Idempotency & Sept 23, 2026 Telemetry Endpoint Verification
const { httpServer, wss } = createAppServer();
await new Promise((resolve) => httpServer.listen(0, resolve));

try {
  const port = httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const listRes = await fetch(`${baseUrl}/api/v2/reels`);
  const reels = await listRes.json();
  assert(reels.length >= 5, 'Seeded dataset includes Sept 23, 2026 NOMINAL, MARGINAL, and DESYNC telemetry reels');

  const target = reels[0];
  const initialEndorsements = target.endorsements;

  // Check GET /api/v2/reels/:id/telemetry
  const telemetryRes = await fetch(`${baseUrl}/api/v2/reels/${target._id}/telemetry?zone=KR-SEOUL`);
  assert(telemetryRes.status === 200, 'GET /api/v2/reels/:id/telemetry returns HTTP 200');
  const telemetryBody = await telemetryRes.json();
  assert(
    telemetryBody.banTimeline?.caseDate === '2026-09-23' &&
      telemetryBody.badgeState === 'NOMINAL',
    'Telemetry endpoint returns grounded Sept 23, 2026 ban timeline & badgeState'
  );

  // Test idempotent PATCH /api/v2/reels/:id/endorse with X-Voter-Id
  const firstVote = await fetch(`${baseUrl}/api/v2/reels/${target._id}/endorse`, {
    method: 'PATCH',
    headers: { 'X-Voter-Id': 'voter-himass-supporter-01' },
  });
  assert(firstVote.status === 200, 'First voter PATCH /endorse succeeds with HTTP 200');
  const firstBody = await firstVote.json();
  assert(firstBody.endorsements === initialEndorsements + 1, 'First voter increments endorsements by exactly +1');

  const duplicateVote = await fetch(`${baseUrl}/api/v2/reels/${target._id}/endorse`, {
    method: 'PATCH',
    headers: { 'X-Voter-Id': 'voter-himass-supporter-01' },
  });
  assert(duplicateVote.status === 409, 'Duplicate voter PATCH /endorse returns HTTP 409 Conflict');

  // Test 10 simultaneous duplicate POST /api/v2/reels/:id/signatures from same voter
  const burstResults = await Promise.all(
    Array.from({ length: 10 }, () =>
      fetch(`${baseUrl}/api/v2/reels/${target._id}/signatures`, {
        method: 'POST',
        headers: { 'X-Voter-Id': 'voter-concurrent-dup-test' },
      })
    )
  );
  const createdCount = burstResults.filter((r) => r.status === 201).length;
  const conflictCount = burstResults.filter((r) => r.status === 409).length;
  assert(
    createdCount === 1 && conflictCount === 9,
    `10 parallel duplicate signatures yield exactly 1 HTTP 201 and 9 HTTP 409 responses`
  );

  const checkAfter = await fetch(`${baseUrl}/api/v2/reels/${target._id}/telemetry`);
  const afterData = await checkAfter.json();
  assert(
    afterData.endorsements === initialEndorsements + 2,
    `Exact-once mathematical invariant holds (${initialEndorsements} -> ${afterData.endorsements} after 2 unique voters & 10 duplicates)`
  );
} finally {
  wss.clients.forEach((client) => client.terminate());
  wss.close();
  httpServer.closeAllConnections?.();
  await new Promise((resolve) => httpServer.close(resolve));
}

const failed = results.filter((r) => !r.pass);
console.log('\n------------------------------------------------------------');
console.log(`Summary: ${results.length - failed.length} passed, ${failed.length} failed`);
console.log('============================================================\n');

process.exit(failed.length > 0 ? 1 : 0);
