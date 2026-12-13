import { NextResponse } from 'next/server';
import { loadSyncedForumData } from '@/lib/feed-sync';

export const dynamic = 'force-dynamic';

export async function GET() {
  const store = loadSyncedForumData();
  return NextResponse.json(
    {
      updatedAt: store.updatedAt,
      threads: store.threads,
      posts: store.posts,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=30, s-maxage=30',
      },
    }
  );
}
