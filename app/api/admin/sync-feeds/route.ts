import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server-auth';
import { loadSyncedForumData, syncExternalFeeds } from '@/lib/feed-sync';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'Neautorizat.' },
      { status: auth.status || 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const store = loadSyncedForumData();
  return NextResponse.json(
    {
      ok: true,
      updatedAt: store.updatedAt,
      totalSyncedThreads: store.threads.length,
      seenUrlsCount: store.seenUrls.length,
    },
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

  let maxPerForum = 1;
  let reset = false;
  try {
    const body = (await req.json()) as { maxPerForum?: number; reset?: boolean };
    if (typeof body?.maxPerForum === 'number' && Number.isFinite(body.maxPerForum)) {
      maxPerForum = body.maxPerForum;
    }
    if (body?.reset === true) {
      reset = true;
    }
  } catch {
    // Empty body is valid
  }

  const result = await syncExternalFeeds({ maxPerForum, reset });
  return NextResponse.json(result, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
