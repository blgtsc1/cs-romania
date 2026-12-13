import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site-config';
import { loadSyncedForumData } from '@/lib/feed-sync';
import { generateSeedData } from '@/src/data/seed';

export const dynamic = 'force-dynamic';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const seed = generateSeedData();
  const synced = loadSyncedForumData();
  const allThreads = [...synced.threads, ...seed.threads];
  const lastBuildDate = new Date().toUTCString();

  const newsItems = seed.news.map((article) => ({
    title: `[Știri] ${article.title}`,
    link: `${SITE_URL}/?news=${encodeURIComponent(article.slug)}`,
    guid: `${SITE_URL}/news/${encodeURIComponent(article.id)}`,
    description: article.excerpt || article.content.slice(0, 280),
    pubDate: new Date(article.publishedAt).toUTCString(),
    category: article.category || 'Comunitate',
    author: article.authorUsername,
  }));

  const threadItems = allThreads
    .slice()
    .sort((a, b) => new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime())
    .slice(0, 20)
    .map((thread) => {
      const forum = seed.forums.find((f) => f.id === thread.forumId);
      return {
        title: thread.prefix ? `[${thread.prefix}] ${thread.title}` : thread.title,
        link: `${SITE_URL}/forum/subiect/${encodeURIComponent(thread.id)}`,
        guid: `${SITE_URL}/forum/subiect/${encodeURIComponent(thread.id)}`,
        description: `Subiect în ${forum?.name || 'Forum CS Romania'} de @${thread.authorUsername} · ${thread.replyCount} răspunsuri · ${thread.viewCount} vizualizări.`,
        pubDate: new Date(thread.lastReplyAt || thread.createdAt).toUTCString(),
        category: forum?.name || 'Forum',
        author: thread.authorUsername,
      };
    });

  const allItems = [...newsItems, ...threadItems]
    .sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime())
    .slice(0, 30);

  const itemsXml = allItems
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="false">${escapeXml(item.guid)}</guid>
      <description>${escapeXml(item.description)}</description>
      <category>${escapeXml(item.category)}</category>
      <pubDate>${escapeXml(item.pubDate)}</pubDate>
    </item>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(`${SITE_NAME} — Comunitatea Counter-Strike România`)}</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>ro</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(`${SITE_URL}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800',
    },
  });
}
