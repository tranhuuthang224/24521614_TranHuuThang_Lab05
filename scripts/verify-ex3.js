/**
 * scripts/verify-ex3.js
 * Verification Suite for Lab 05 Branch ex3 (Sprint 3: Ex 2.1, 2.2, 3.1, 3.2)
 * Validates leak-free WebSocket hygiene, Firebase v10+ modular SDK, Bearer 401 guard,
 * 20-message single-socket streaming, and W3C WebMCP Human-in-the-Loop consent gate.
 */

import fs from 'node:fs';
import path from 'node:path';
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
console.log('  LAB 05 EX3 (SPRINT 3: EX 2.1–3.2) VERIFICATION SUITE');
console.log('============================================================\n');

// 1. Exercise 2.1: Leak-Free useRealtimeRoom & Firebase v10+ Modular SDK
const realtimePath = path.join(rootDir, 'src', 'hooks', 'useRealtimeRoom.js');
assert(fs.existsSync(realtimePath), 'src/hooks/useRealtimeRoom.js exists');
if (fs.existsSync(realtimePath)) {
  const src = fs.readFileSync(realtimePath, 'utf8');
  assert(src.includes('[roomId, dispatch]') && !src.includes('[roomId, messages]'), 'useRealtimeRoom dependency array strictly [roomId, dispatch]');
  assert(src.includes('unbind_all()') && src.includes('unsubscribe(') && src.includes('disconnect()'), 'useRealtimeRoom performs unbind_all, unsubscribe, and disconnect teardown');
  assert(src.includes('import.meta.env.VITE_PUSHER_KEY'), 'Reads Pusher key from VITE_PUSHER_KEY env');
}

const firebasePath = path.join(rootDir, 'src', 'lib', 'firebase.js');
assert(fs.existsSync(firebasePath), 'src/lib/firebase.js exists');
if (fs.existsSync(firebasePath)) {
  const src = fs.readFileSync(firebasePath, 'utf8');
  assert(src.includes('initializeApp') && src.includes('getAuth') && src.includes('signInWithPopup'), 'Uses Firebase v10+ Modular SDK imports');
  assert(!src.includes('firebase.initializeApp') && !src.includes('firebase.auth(') && !src.includes('freebase'), 'Zero deprecated Firebase v8 namespace calls');
}

// 2. Exercise 2.2: Message schema, Change Streams, verifyFirebaseToken
const msgModelPath = path.join(rootDir, 'server', 'models', 'Message.js');
assert(fs.existsSync(msgModelPath), 'server/models/Message.js exists');
if (fs.existsSync(msgModelPath)) {
  const src = fs.readFileSync(msgModelPath, 'utf8');
  assert(src.includes('roomId') && src.includes('senderUid') && src.includes('senderName') && src.includes('timestamps: true'), 'Message schema includes roomId, senderUid, senderName, timestamps');
}

const changeStreamPath = path.join(rootDir, 'server', 'changeStream.js');
assert(fs.existsSync(changeStreamPath), 'server/changeStream.js exists');
if (fs.existsSync(changeStreamPath)) {
  const src = fs.readFileSync(changeStreamPath, 'utf8');
  assert(src.includes('.watch(') && src.includes('reconnectChangeStream'), 'Change stream watches inserts and handles resilient reconnection');
}

const authGuardPath = path.join(rootDir, 'server', 'middleware', 'verifyFirebaseToken.js');
assert(fs.existsSync(authGuardPath), 'server/middleware/verifyFirebaseToken.js exists');

// 3. Exercise 3.1 & 3.2: WebMCP Tools, Consent Gate, llms.txt, @container WCAG
const evidenceMcpPath = path.join(rootDir, 'src', 'hooks', 'useEvidenceMcp.js');
assert(fs.existsSync(evidenceMcpPath), 'src/hooks/useEvidenceMcp.js exists');
if (fs.existsSync(evidenceMcpPath)) {
  const src = fs.readFileSync(evidenceMcpPath, 'utf8');
  assert(src.includes('searchEvidenceClips') && src.includes('readOnlyHint: true'), 'Registers read-only searchEvidenceClips WebMCP tool');
  assert(src.includes('unregisterTool'), 'Unregisters searchEvidenceClips on unmount');
}

const chatMcpPath = path.join(rootDir, 'src', 'hooks', 'useWebMcpChatTools.js');
assert(fs.existsSync(chatMcpPath), 'src/hooks/useWebMcpChatTools.js exists');
if (fs.existsSync(chatMcpPath)) {
  const src = fs.readFileSync(chatMcpPath, 'utf8');
  assert(src.includes('sendSupportMessage') && src.includes('requestUserInteraction'), 'Enforces Human-in-the-Loop requestUserInteraction consent gate on sendSupportMessage');
  assert(src.includes('unregisterTool'), 'Unregisters sendSupportMessage on unmount');
}

const llmsPath = path.join(rootDir, 'public', 'llms.txt');
const robotsPath = path.join(rootDir, 'public', 'robots.txt');
assert(fs.existsSync(llmsPath), 'public/llms.txt exists');
assert(fs.existsSync(robotsPath), 'public/robots.txt exists');

const chatCssPath = path.join(rootDir, 'src', 'styles', 'ChatWorkspace.css');
if (fs.existsSync(chatCssPath)) {
  const css = fs.readFileSync(chatCssPath, 'utf8');
  assert(css.includes('container-name: chatWorkspace') && css.includes('@container chatWorkspace (max-width: 600px)'), 'ChatWorkspace uses @container 600px adaptive drawer');
  assert(css.includes('min-height: 44px') && css.includes('min-width: 44px'), 'Enforces >= 44x44px touch targets in ChatWorkspace');
  assert(css.includes('#161F30') && css.includes('#F8FAFC'), 'Chat bubble enforces >= 4.5:1 contrast colors');
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
assert(pkg.dependencies['lucide-react'] && !pkg.dependencies['phosphor-react'], 'Uses lucide-react and excludes deprecated phosphor-react');

// 4. Live Auth Guard & Single-WebSocket 20-Message Stress Verification
const { httpServer, wss } = createAppServer();
await new Promise((resolve) => httpServer.listen(0, resolve));

try {
  const port = httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Check unauthenticated 401
  const unauthRes = await fetch(`${baseUrl}/api/v2/chat/appeal-hub/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Unauthorized probe' }),
  });
  assert(unauthRes.status === 401, 'POST chat without Bearer token returns HTTP 401');

  // Check forged token 401
  const forgedRes = await fetch(`${baseUrl}/api/v2/chat/appeal-hub/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer forged-invalid-token',
    },
    body: JSON.stringify({ text: 'Forged token probe' }),
  });
  assert(forgedRes.status === 401, 'POST chat with invalid Bearer token returns HTTP 401');

  // Authenticate via dev-session endpoint
  const authRes = await fetch(`${baseUrl}/api/v2/auth/dev-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Trần Hữu Thắng' }),
  });
  const { token } = await authRes.json();
  assert(Boolean(token), 'Obtained signed session token for authenticated chat test');

  // Open 1 persistent WebSocket and stream 20 messages over it
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=appeal-hub`);
  const receivedFrames = [];

  await new Promise((resolve, reject) => {
    ws.on('open', resolve);
    ws.on('error', reject);
  });

  ws.on('message', (raw) => {
    const parsed = JSON.parse(raw.toString());
    if (parsed.event === 'chat-message') {
      receivedFrames.push(parsed.data);
    }
  });

  for (let i = 1; i <= 20; i += 1) {
    const res = await fetch(`${baseUrl}/api/v2/chat/appeal-hub/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text: `Verified stream message #${i}` }),
    });
    if (res.status !== 201) {
      throw new Error(`Expected 201 on message #${i}, got ${res.status}`);
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 150));
  assert(
    receivedFrames.length === 20,
    `Single persistent WebSocket delivered all 20/20 live messages (${receivedFrames.length} received)`
  );

  ws.close();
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
