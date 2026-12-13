import { ENTITY_LINKS, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site-config';
import { loadSyncedForumData } from '@/lib/feed-sync';
import { generateSeedData } from '@/src/data/seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  const seed = generateSeedData();
  const synced = loadSyncedForumData();
  const allThreads = [...synced.threads, ...seed.threads];

  const publicServers = seed.servers
    .filter((s) => !s.hiddenByReports && s.verificationStatus !== 'rejected')
    .slice(0, 15);

  const recentThreads = allThreads
    .slice()
    .sort((a, b) => new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime())
    .slice(0, 15);

  const lines: string[] = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    '## Identity & Official Links',
    `- Live Portal: ${ENTITY_LINKS.website}`,
    `- GitHub Repository: ${ENTITY_LINKS.githubRepo}`,
    `- Hugging Face Profile: ${ENTITY_LINKS.huggingFaceOrg}`,
    `- Hugging Face Space: ${ENTITY_LINKS.huggingFaceSpace}`,
    `- DeepWiki Documentation: ${ENTITY_LINKS.deepWiki}`,
    `- XML Sitemap: ${ENTITY_LINKS.sitemapXml}`,
    `- RSS 2.0 Feed: ${ENTITY_LINKS.rssXml}`,
    `- Robots Policy: ${SITE_URL}/robots.txt`,
    '- Language: Romanian (`ro`) with bilingual technical documentation (`RO` / `EN`)',
    '- License: MIT',
    '- Timezone: Europe/Bucharest',
    '',
    '## Core Sections',
    `- [Acasă — CS Romania](${SITE_URL}/): Overview of live Counter-Strike 1.6, CS2 & TeamSpeak 3 servers, live kill feed, community news and top players.`,
    `- [Director de servere](${SITE_URL}/servere): Live server browser with filters by game (CS 1.6, CS2, TS3), region (București, Cluj-Napoca, Frankfurt), map, mode, and latency.`,
    `- [Adaugă server comunitar](${SITE_URL}/servere/adauga): Submit and verify community CS 1.6, CS2, or TeamSpeak 3 servers via CSRO-XXXX hostname verification.`,
    `- [Forum comunitar](${SITE_URL}/forum): Technical AMX Mod X, ReHLDS, ReAPI, maps, clans, tournaments, and server administration discussions.`,
    `- [Membri comunitate](${SITE_URL}/membri): Community members directory, rankings, K/D stats, and profiles.`,
    `- [Căutare rapidă](${SITE_URL}/cauta): Unified search across servers, forum threads, and members.`,
    '',
    '## Forum Categories & Boards',
    ...seed.forums.map(
      (f) => `- [${f.name}](${SITE_URL}/forum/${encodeURIComponent(f.id)}): ${f.description} (${f.threadCount} subiecte, ${f.postCount} postări)`
    ),
    '',
    '## Featured Servers (CS 1.6, CS2 & TeamSpeak 3)',
    ...publicServers.map(
      (s) =>
        `- [${s.name}](${SITE_URL}/servere/${encodeURIComponent(s.id)}): ${s.game.toUpperCase()} · ${s.mode} · ${s.region} · Hartă: ${s.currentMap} · ${s.playersOnline}/${s.maxPlayers} jucători`
    ),
    '',
    '## Latest Forum Discussions',
    ...recentThreads.map(
      (t) =>
        `- [${t.prefix ? `[${t.prefix}] ` : ''}${t.title}](${SITE_URL}/forum/subiect/${encodeURIComponent(t.id)}): de @${t.authorUsername} (${t.replyCount} răspunsuri, ${t.viewCount} vizualizări)`
    ),
    '',
    '## Community News & Announcements',
    ...seed.news.map(
      (n) => `- ${n.title} (${n.category}) — ${n.excerpt}`
    ),
    '',
    '## Technical Architecture & AI Capabilities',
    '- Stack: Next.js 15 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Firebase Auth & Firestore (strict Rules v2), Google Gemini AI (`@google/genai`), Zustand, TanStack Query, PWA.',
    '- AI Features: Forum thread summarization (`summarize_thread`), server log troubleshooting (`troubleshoot_server`), post writing assistant (`improve_text`), and admin-protected moderation triage (`triage_report`) with deterministic Romanian offline fallback.',
    '- Security: Server-side auth on admin API routes (`Authorization: Bearer` Firebase ID Token or `x-admin-secret`), sliding-window IP rate limiting on `/api/ai`, strict Firestore security rules with PII isolation.',
    '',
  ];

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800',
    },
  });
}
