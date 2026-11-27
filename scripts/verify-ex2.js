/**
 * scripts/verify-ex2.js
 * Verification Suite for Lab 05 Branch ex2 (Sprint 2: Exercise 1.1 & Exercise 1.2)
 * Validates static contracts AND executes live Express 5 HTTP concurrency stress tests.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../server/index.js');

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
console.log('  LAB 05 EX2 (SPRINT 2: EX 1.1 & EX 1.2) VERIFICATION SUITE');
console.log('============================================================\n');

// 1. Exercise 1.1: Reels.css Contract
const reelsCssPath = path.join(rootDir, 'src', 'styles', 'Reels.css');
assert(fs.existsSync(reelsCssPath), 'src/styles/Reels.css exists');
if (fs.existsSync(reelsCssPath)) {
  const css = fs.readFileSync(reelsCssPath, 'utf8');
  assert(css.includes('100dvh') && css.includes('scroll-snap-type: y mandatory'), 'Uses 100dvh and scroll-snap-type: y mandatory');
  assert(css.includes('object-fit: cover') && !css.includes('object-fit: fill'), 'Enforces object-fit: cover and avoids object-fit: fill');
  assert(css.includes('@keyframes marquee') && css.includes('translate3d'), 'Implements GPU-accelerated CSS marquee');
  assert(css.includes('prefers-reduced-motion: reduce'), 'Includes WCAG prefers-reduced-motion: reduce safeguard');
}

// 2. Exercise 1.1: ReelCard.jsx Contract
const reelCardPath = path.join(rootDir, 'src', 'components', 'ReelCard.jsx');
assert(fs.existsSync(reelCardPath), 'src/components/ReelCard.jsx exists');
if (fs.existsSync(reelCardPath)) {
  const src = fs.readFileSync(reelCardPath, 'utf8');
  assert(src.includes('IntersectionObserver') && src.includes('0.75'), 'Attaches IntersectionObserver with threshold 0.75');
  assert(src.includes('.play()') && src.includes('.catch('), 'Guards video.play() with .catch() against browser autoplay blocks');
  assert(src.includes('.pause()'), 'Pauses offscreen media to free hardware decoders');
  assert(src.includes('observer.disconnect()'), 'Cleans up observer via observer.disconnect()');
  assert(src.includes('aria-pressed') && src.includes('aria-label'), 'Provides accessible playback/mute controls');
}

// 3. Exercise 1.2: Mongoose 8 Schema & Express 5 Atomic $inc Contract
const modelPath = path.join(rootDir, 'server', 'models', 'EvidenceReel.js');
assert(fs.existsSync(modelPath), 'server/models/EvidenceReel.js exists');
if (fs.existsSync(modelPath)) {
  const src = fs.readFileSync(modelPath, 'utf8');
  assert(src.includes('endorsements') && src.includes('type: Number'), 'Types endorsements strictly as Number (never String)');
  assert(src.includes('timestamps: true'), 'Enables Mongoose timestamps: true');
  assert(src.includes('createdAt: -1') && src.includes('endorsements: -1'), 'Defines compound index for sorting');
}

const routePath = path.join(rootDir, 'server', 'routes', 'reels.js');
assert(fs.existsSync(routePath), 'server/routes/reels.js exists');
if (fs.existsSync(routePath)) {
  const src = fs.readFileSync(routePath, 'utf8');
  assert(src.includes('/api/v2/reels/:id/endorse'), 'Implements PATCH /api/v2/reels/:id/endorse');
  assert(src.includes('findByIdAndUpdate') && src.includes('$inc'), 'Uses atomic findByIdAndUpdate with $inc operator');
  assert(src.includes('runValidators: true'), 'Enforces runValidators: true on update');
}

const serverPath = path.join(rootDir, 'server', 'index.js');
if (fs.existsSync(serverPath)) {
  const src = fs.readFileSync(serverPath, 'utf8');
  assert(!src.includes('useNewUrlParser') && !src.includes('useUnifiedTopology'), 'Zero deprecated Mongoose connection flags');
}

// 4. Live Express 5 Concurrency Stress Test (20 parallel PATCH calls)
const server = await new Promise((resolve) => {
  const s = app.listen(0, () => resolve(s));
});

try {
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const listRes = await fetch(`${baseUrl}/api/v2/reels`);
  assert(listRes.status === 200, 'GET /api/v2/reels returns HTTP 200');
  const reelsList = await listRes.json();
  assert(Array.isArray(reelsList) && reelsList.length >= 4, 'GET /api/v2/reels returns seeded telemetry reels');

  const targetReel = reelsList[0];
  const initialCount = targetReel.endorsements;

  const patchResponses = await Promise.all(
    Array.from({ length: 20 }, () =>
      fetch(`${baseUrl}/api/v2/reels/${targetReel._id}/endorse`, {
        method: 'PATCH',
      })
    )
  );
  const allOk = patchResponses.every((r) => r.status === 200);
  assert(allOk, '20 concurrent PATCH /api/v2/reels/:id/endorse requests all return HTTP 200');

  const afterRes = await fetch(`${baseUrl}/api/v2/reels`);
  const afterList = await afterRes.json();
  const updatedReel = afterList.find((r) => r._id === targetReel._id);
  assert(
    updatedReel.endorsements === initialCount + 20,
    `Atomic $inc preserves exact count (${initialCount} -> ${updatedReel.endorsements}, +20 with zero lost updates)`
  );

  const missingRes = await fetch(`${baseUrl}/api/v2/reels/nonexistent-id/endorse`, {
    method: 'PATCH',
  });
  assert(missingRes.status === 404, 'PATCH unknown reel ID returns HTTP 404');
} finally {
  await new Promise((resolve) => server.close(resolve));
}

const failed = results.filter((r) => !r.pass);
console.log('\n------------------------------------------------------------');
console.log(`Summary: ${results.length - failed.length} passed, ${failed.length} failed`);
console.log('============================================================\n');

process.exit(failed.length > 0 ? 1 : 0);
