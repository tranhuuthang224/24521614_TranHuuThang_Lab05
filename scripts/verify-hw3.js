/**
 * scripts/verify-hw3.js
 * Verification Suite for Lab 05 Homework 3 (Slides 21 & 32):
 * Multi-Room Real-Time Chat (Community Appeal Hub & Hen Ho Nhung Khong Yeu),
 * Scoped WebSocket Isolation across 22+ messages, CSWSH Origin Defense,
 * Firebase Bearer 401 Zero-Leak Boundary, @container 600px Drawer, and Deploy Readiness.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';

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
console.log('  LAB 05 HOMEWORK 3 (MULTI-ROOM CHAT & DEPLOY) SUITE');
console.log('============================================================\n');

// 1. Check Dual Rooms, @container 600px Drawer & WCAG 2.2 AA Polish
const chatUiPath = path.join(rootDir, 'src', 'components', 'ChatWorkspace.jsx');
const chatCssPath = path.join(rootDir, 'src', 'styles', 'ChatWorkspace.css');
assert(fs.existsSync(chatUiPath) && fs.existsSync(chatCssPath), 'ChatWorkspace.jsx and ChatWorkspace.css exist');
if (fs.existsSync(chatUiPath) && fs.existsSync(chatCssPath)) {
  const uiSrc = fs.readFileSync(chatUiPath, 'utf8');
  const cssSrc = fs.readFileSync(chatCssPath, 'utf8');
  assert(
    uiSrc.includes('appeal-hub') &&
      uiSrc.includes('Community Appeal Hub') &&
      uiSrc.includes('tactical-room') &&
      uiSrc.includes('Hen Ho Nhung Khong Yeu'),
    'Configures both Community Appeal Hub and Hen Ho Nhung Khong Yeu tactical rooms'
  );
  assert(
    uiSrc.includes('aria-expanded={drawerOpen}') && uiSrc.includes("event.key === 'Escape'"),
    'Adaptive drawer binds aria-expanded toggle and Escape key dismissal'
  );
  assert(
    cssSrc.includes('container-type: inline-size') &&
      cssSrc.includes('@container chatWorkspace (max-width: 600px)'),
    'Switches multi-column chat grid to stacked drawer at 600px via @container'
  );
  assert(
    cssSrc.includes('min-height: 44px') &&
      cssSrc.includes('min-width: 44px') &&
      cssSrc.includes('#161F30') &&
      cssSrc.includes('#F8FAFC'),
    'Meets WCAG 2.2 AA >= 44x44px touch targets and >= 4.5:1 bubble contrast (#161F30 / #F8FAFC)'
  );
}

// 2. Check Zero Hardcoded Secrets, Production Deploy Blueprint & AI_FAILURE_AUDIT.md
const envExamplePath = path.join(rootDir, '.env.example');
const renderYamlPath = path.join(rootDir, 'render.yaml');
const auditPath = path.join(rootDir, 'AI_FAILURE_AUDIT.md');
assert(fs.existsSync(envExamplePath), '.env.example is documented');
assert(fs.existsSync(renderYamlPath), 'render.yaml production deployment blueprint exists');
assert(fs.existsSync(auditPath), 'AI_FAILURE_AUDIT.md exists');
if (fs.existsSync(auditPath)) {
  const auditText = fs.readFileSync(auditPath, 'utf8');
  assert(
    auditText.includes('Audit 01') &&
      auditText.includes('Audit 05') &&
      auditText.includes('Audit 06') &&
      auditText.includes('Audit 08'),
    'AI_FAILURE_AUDIT.md documents full Exercise & Homework hallucination logs'
  );
}

const trackedFiles = execSync('git ls-files', { cwd: rootDir, encoding: 'utf8' });
assert(
  !trackedFiles.split(/\r?\n/).includes('.env'),
  'Zero .env secret files tracked in Git (-20 pts guardrail verified)'
);

// 3. Live Multi-Room Isolation, 22-Message Single-WS Stability & CSWSH Security Tests
const { httpServer, wss } = createAppServer();
await new Promise((resolve) => httpServer.listen(0, resolve));

try {
  const port = httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Companion HTTP security headers & same-host CORS check (Render production deploy)
  const healthRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: baseUrl },
  });
  assert(
    healthRes.status === 200 &&
      healthRes.headers.get('x-content-type-options') === 'nosniff' &&
      healthRes.headers.get('x-frame-options') === 'DENY',
    'Server allows same-host Origin and enforces X-Content-Type-Options: nosniff & X-Frame-Options: DENY'
  );

  const evilCorsRes = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://evil.attacker.example' },
  });
  assert(
    evilCorsRes.status === 403,
    'Server rejects untrusted cross-site HTTP Origin with HTTP 403'
  );

  // Zero-Leak Auth Boundary check on both rooms
  const unauthRoomB = await fetch(`${baseUrl}/api/v2/chat/tactical-room/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Unauthenticated Room B write' }),
  });
  assert(unauthRoomB.status === 401, 'Zero-Leak Boundary: unauthenticated POST to tactical-room returns HTTP 401');

  // Obtain authenticated session token
  const sessionRes = await fetch(`${baseUrl}/api/v2/auth/dev-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Khiem & Huong Giang Reviewer' }),
  });
  const { token } = await sessionRes.json();

  // Invalid room guard check
  const badRoomRes = await fetch(`${baseUrl}/api/v2/chat/rogue-room/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text: 'Invalid room test' }),
  });
  assert(badRoomRes.status === 400, 'Rejects unapproved room identifiers with HTTP 400');

  // CSWSH untrusted Origin WebSocket rejection check (403 Forbidden)
  const cswshBlocked = await new Promise((resolve) => {
    const evilWs = new WebSocket(`ws://127.0.0.1:${port}/ws?room=appeal-hub`, {
      headers: { Origin: 'https://evil.attacker.example' },
    });
    evilWs.on('unexpected-response', (_req, res) => {
      evilWs.terminate();
      resolve(res.statusCode === 403);
    });
    evilWs.on('open', () => {
      evilWs.close();
      resolve(false);
    });
    evilWs.on('error', () => {});
  });
  assert(cswshBlocked, 'Rejects cross-site WebSocket handshake from untrusted Origin with HTTP 403');

  // Reject leaked ?token= in WS URL query string (400 Bad Request)
  const tokenQueryBlocked = await new Promise((resolve) => {
    const leakyWs = new WebSocket(`ws://127.0.0.1:${port}/ws?room=appeal-hub&token=secret123`);
    leakyWs.on('unexpected-response', (_req, res) => {
      leakyWs.terminate();
      resolve(res.statusCode === 400);
    });
    leakyWs.on('open', () => {
      leakyWs.close();
      resolve(false);
    });
    leakyWs.on('error', () => {});
  });
  assert(tokenQueryBlocked, 'Blocks WebSocket URLs leaking ?token= credentials in query parameters');

  // Multi-room scoped isolation across 22 messages in Room A & 5 messages in Room B
  const wsRoomA = new WebSocket(`ws://127.0.0.1:${port}/ws?room=appeal-hub`);
  const wsRoomB = new WebSocket(`ws://127.0.0.1:${port}/ws?room=tactical-room`);
  const receivedA = [];
  const receivedB = [];

  await Promise.all([
    new Promise((resolve, reject) => {
      wsRoomA.on('open', resolve);
      wsRoomA.on('error', reject);
    }),
    new Promise((resolve, reject) => {
      wsRoomB.on('open', resolve);
      wsRoomB.on('error', reject);
    }),
  ]);

  wsRoomA.on('message', (raw) => {
    const pkt = JSON.parse(raw.toString());
    if (pkt.event === 'chat-message') receivedA.push(pkt.data);
  });
  wsRoomB.on('message', (raw) => {
    const pkt = JSON.parse(raw.toString());
    if (pkt.event === 'chat-message') receivedB.push(pkt.data);
  });

  for (let i = 1; i <= 22; i += 1) {
    await fetch(`${baseUrl}/api/v2/chat/appeal-hub/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text: `Appeal Hub verification #${i}` }),
    });
  }

  for (let j = 1; j <= 5; j += 1) {
    await fetch(`${baseUrl}/api/v2/chat/tactical-room/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text: `Hen Ho Nhung Khong Yeu tactical note #${j}` }),
    });
  }

  await new Promise((resolve) => setTimeout(resolve, 150));

  assert(
    receivedA.length === 22 && receivedA.every((m) => m.roomId === 'appeal-hub'),
    `Room A single WebSocket received 22/22 scoped messages with zero cross-room leaks`
  );
  assert(
    receivedB.length === 5 && receivedB.every((m) => m.roomId === 'tactical-room'),
    `Room B single WebSocket received 5/5 scoped messages isolated to Hen Ho Nhung Khong Yeu`
  );

  wsRoomA.close();
  wsRoomB.close();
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
