import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';
import { SITE_NAME, SITE_URL } from '@/lib/site-config';
import { generateSeedData } from '@/src/data/seed';

export const dynamic = 'force-dynamic';

function buildAdminSnapshot(authMethod: string, actor: string) {
  const seed = generateSeedData();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const firebaseKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').trim();

  return {
    ok: true,
    service: SITE_NAME,
    siteUrl: SITE_URL,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    auth: {
      method: authMethod,
      actor,
    },
    integrations: {
      geminiConfigured:
        geminiKey.length >= 10 &&
        geminiKey !== 'MY_GEMINI_API_KEY' &&
        geminiKey !== 'YOUR_GEMINI_API_KEY',
      firebaseConfigured:
        firebaseKey.length >= 10 && firebaseKey !== 'YOUR_FIREBASE_API_KEY',
      indexNowConfigured: Boolean((process.env.INDEXNOW_KEY || '').trim()),
    },
    catalog: {
      servers: seed.servers.length,
      forums: seed.forums.length,
      threads: seed.threads.length,
      members: seed.members.length,
      news: seed.news.length,
    },
  };
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'Neautorizat.' },
      { status: auth.status || 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    buildAdminSnapshot(auth.method || 'secret', auth.actor || 'admin'),
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'Neautorizat.' },
      { status: auth.status || 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      ...buildAdminSnapshot(auth.method || 'secret', auth.actor || 'admin'),
      action: 'health_ping',
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
