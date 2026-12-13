import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

export interface AdminAuthResult {
  authorized: boolean;
  status?: 401 | 403;
  error?: string;
  method?: 'secret' | 'firebase';
  actor?: string;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAllowedAdminEmails(): Set<string> {
  const raw = [
    process.env.FIREBASE_ADMIN_EMAILS || '',
    process.env.NEXT_PUBLIC_BOOTSTRAPPED_ADMIN_EMAIL || '',
  ]
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(raw);
}

async function verifyFirebaseIdToken(idToken: string): Promise<{
  valid: boolean;
  email?: string;
  emailVerified?: boolean;
  uid?: string;
}> {
  const apiKey =
    process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';
  if (!apiKey || apiKey === 'YOUR_FIREBASE_API_KEY' || apiKey.length < 10) {
    return { valid: false };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );

    if (!res.ok) {
      return { valid: false };
    }

    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId) {
      return { valid: false };
    }

    return {
      valid: true,
      uid: user.localId,
      email: user.email?.toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return { valid: false };
  }
}

export async function verifyAdminRequest(req: NextRequest): Promise<AdminAuthResult> {
  // 1. Check x-admin-secret header (used by local cron jobs & server ops)
  const expectedSecret = (process.env.ADMIN_API_SECRET || '').trim();
  const providedSecret = (req.headers.get('x-admin-secret') || '').trim();

  if (providedSecret) {
    if (expectedSecret.length >= 16 && timingSafeStringEqual(providedSecret, expectedSecret)) {
      return {
        authorized: true,
        method: 'secret',
        actor: 'system-cron',
      };
    }
    return {
      authorized: false,
      status: 401,
      error: 'Autentificare admin invalidă.',
    };
  }

  // 2. Check Authorization: Bearer <Firebase ID Token>
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      return {
        authorized: false,
        status: 401,
        error: 'Token Bearer lipsă.',
      };
    }

    const verified = await verifyFirebaseIdToken(token);
    if (!verified.valid || !verified.email) {
      return {
        authorized: false,
        status: 401,
        error: 'Token Firebase invalid sau expirat.',
      };
    }

    if (!verified.emailVerified) {
      return {
        authorized: false,
        status: 403,
        error: 'Adresa de email trebuie verificată pentru acces administrativ.',
      };
    }

    const allowedAdmins = getAllowedAdminEmails();
    if (allowedAdmins.size === 0 || !allowedAdmins.has(verified.email)) {
      return {
        authorized: false,
        status: 403,
        error: 'Contul nu are permisiuni administrative.',
      };
    }

    return {
      authorized: true,
      method: 'firebase',
      actor: verified.email,
    };
  }

  return {
    authorized: false,
    status: 401,
    error: 'Autentificare necesară (Bearer Firebase ID Token sau header x-admin-secret).',
  };
}
