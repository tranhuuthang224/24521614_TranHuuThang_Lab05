import crypto from 'node:crypto';
import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const EPHEMERAL_DEV_SECRET =
  process.env.DEV_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function getFirebaseAdminAuth() {
  if (getApps().length > 0) {
    return getAuth();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });
    return getAuth();
  }

  return null;
}

/**
 * Signs a short-lived local development session token when Firebase Admin
 * credentials are not configured in .env (never accepts arbitrary unsigned tokens).
 */
export function issueDevSessionToken(user) {
  const payload = {
    uid: user.uid,
    name: user.name,
    email: user.email || `${user.uid}@uit.local`,
    role: user.role || 'supporter',
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 4,
    mode: 'local-dev-hmac',
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', EPHEMERAL_DEV_SECRET)
    .update(encoded)
    .digest('base64url');
  return `dev.${encoded}.${signature}`;
}

export function verifyDevSessionToken(token) {
  if (!token.startsWith('dev.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, signature] = parts;
  const expected = crypto
    .createHmac('sha256', EPHEMERAL_DEV_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  if (!decoded.exp || decoded.exp < Date.now()) {
    return null;
  }
  return decoded;
}

/**
 * Exercise 2.2 / Slide 32 Code Contract: Express 5 Firebase ID Token Guard.
 * Intercepts REST chat posts and rejects missing or invalid tokens with HTTP 401.
 */
export async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token' });
  }

  const token = authHeader.split('Bearer ')[1]?.trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing token' });
  }

  const adminAuth = getFirebaseAdminAuth();
  if (adminAuth) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      req.user = decoded;
      return next();
    } catch {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  // When Firebase Admin env vars are absent, strictly validate HMAC-signed local dev tokens
  const devDecoded = verifyDevSessionToken(token);
  if (!devDecoded) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  req.user = devDecoded;
  return next();
}

export default verifyFirebaseToken;
