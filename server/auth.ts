import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

export interface AuthenticatedContext {
  uid: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isDemo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedContext;
    }
  }
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const FIREBASE_PROJECT_ID = (() => {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (cfg.projectId) return cfg.projectId;
    }
  } catch {
    // ignore
  }
  return '';
})();

// Pre-salted scrypt hash for the built-in Judge Demo account (no plaintext password stored)
const DEMO_JUDGE_SALT = 'reclaim_campus_demo_v1';
const DEMO_JUDGE_SCRYPT_HEX = crypto.scryptSync('ReclaimDemo!2026', DEMO_JUDGE_SALT, 32).toString('hex');

export const DEMO_JUDGE_PROFILE = {
  uid: 'demo-akshaya-nair',
  email: 'akshaya@northgate.edu',
  fullName: 'Akshaya Nair',
  institution: 'Northgate University',
  studentId: 'NU-2026-4812',
  isDemo: true,
};

export function verifyDemoCredentials(email: string, password: string): boolean {
  if (email.trim().toLowerCase() !== DEMO_JUDGE_PROFILE.email) return false;
  const derived = crypto.scryptSync(password, DEMO_JUDGE_SALT, 32);
  const expected = Buffer.from(DEMO_JUDGE_SCRYPT_HEX, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function issueDemoSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(
    JSON.stringify({
      uid: DEMO_JUDGE_PROFILE.uid,
      email: DEMO_JUDGE_PROFILE.email,
      name: DEMO_JUDGE_PROFILE.fullName,
      isDemo: true,
      isAdmin: true,
      exp: expiresAt,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `demo.${payload}.${sig}`, expiresAt };
}

function verifyDemoSessionToken(token: string): AuthenticatedContext | null {
  if (!token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      name: string;
      isDemo: boolean;
      isAdmin: boolean;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      name: parsed.name,
      isDemo: true,
      isAdmin: Boolean(parsed.isAdmin),
    };
  } catch {
    return null;
  }
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase auth certificates (${resp.status})`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

async function verifyFirebaseIdToken(token: string): Promise<AuthenticatedContext | null> {
  if (!FIREBASE_PROJECT_ID) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    const signatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
    if (!signatureValid) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= nowSec ||
      (payload.iat && payload.iat > nowSec + 300)
    ) {
      return null;
    }

    const email = payload.email || '';
    const isAdmin =
      payload.email_verified === true && email.toLowerCase() === 'akshuketha0408@gmail.com';

    return {
      uid: payload.sub,
      email,
      name: payload.name || email.split('@')[0] || 'Campus User',
      isAdmin,
      isDemo: false,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const token = match[1].trim();
  const demoCtx = verifyDemoSessionToken(token);
  if (demoCtx) {
    req.authUser = demoCtx;
    next();
    return;
  }

  const firebaseCtx = await verifyFirebaseIdToken(token);
  if (firebaseCtx) {
    req.authUser = firebaseCtx;
    next();
    return;
  }

  res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
}
