import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-config';
import { loadSyncedForumData } from '@/lib/feed-sync';
import { generateSeedData } from '@/src/data/seed';

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const seed = generateSeedData();
  const synced = loadSyncedForumData();
  const allThreads = [...synced.threads, ...seed.threads];
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/servere`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/forum`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/membri`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.75,
    },
    {
      url: `${SITE_URL}/cauta`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.65,
    },
    {
      url: `${SITE_URL}/servere/adauga`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/llms.txt`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/rss.xml`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.75,
    },
  ];

  const serverRoutes: MetadataRoute.Sitemap = seed.servers
    .filter((srv) => !srv.hiddenByReports && srv.verificationStatus !== 'rejected')
    .map((srv) => ({
      url: `${SITE_URL}/servere/${encodeURIComponent(srv.id)}`,
      lastModified: new Date(srv.createdAt),
      changeFrequency: 'hourly' as const,
      priority: 0.85,
    }));

  const forumRoutes: MetadataRoute.Sitemap = seed.forums.map((forum) => ({
    url: `${SITE_URL}/forum/${encodeURIComponent(forum.id)}`,
    lastModified: forum.lastPost?.createdAt ? new Date(forum.lastPost.createdAt) : now,
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));

  const threadRoutes: MetadataRoute.Sitemap = allThreads.map((thread) => ({
    url: `${SITE_URL}/forum/subiect/${encodeURIComponent(thread.id)}`,
    lastModified: new Date(thread.lastReplyAt || thread.createdAt),
    changeFrequency: 'daily' as const,
    priority: 0.75,
  }));

  const memberRoutes: MetadataRoute.Sitemap = seed.members.slice(0, 25).map((member) => ({
    url: `${SITE_URL}/membri/${encodeURIComponent(member.username)}`,
    lastModified: new Date(member.lastActiveAt || member.joinedAt),
    changeFrequency: 'weekly' as const,
    priority: 0.55,
  }));

  return [
    ...staticRoutes,
    ...serverRoutes,
    ...forumRoutes,
    ...threadRoutes,
    ...memberRoutes,
  ];
}
