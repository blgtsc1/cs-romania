import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { SITE_URL } from '@/lib/site-config';
import type { ForumPost, ForumThread, ThreadPrefix } from '@/src/types/domain';

export interface SyncedForumStore {
  updatedAt: string;
  threads: ForumThread[];
  posts: ForumPost[];
  seenUrls: string[];
}

interface RawFeedItem {
  title: string;
  url: string;
  excerpt: string;
  publishedAt: string;
  sourceName: string;
}

interface FeedSourceSpec {
  id: string;
  name: string;
  url: string;
  type: 'rss' | 'atom' | 'steam';
  targetForumIds: string[];
  prefix: ThreadPrefix;
  tags: string[];
  categoryContextRo: string;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'private', 'synced-threads.json');
const MAX_SYNCED_THREADS = 120;
const BOT_AUTHOR_ID = 'mem-1';
const BOT_AUTHOR_USERNAME = 'admin_mihai';

export const FEED_SOURCES: FeedSourceSpec[] = [
  {
    id: 'steam-cs2',
    name: 'Steam News (CS2)',
    url: 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730&count=30&maxlength=360&format=json',
    type: 'steam',
    targetForumIds: ['forum-5', 'forum-1', 'forum-2', 'forum-12', 'forum-13'],
    prefix: 'Important',
    tags: ['cs2', 'valve', 'update', 'steam'],
    categoryContextRo: 'Actualizare oficială Counter-Strike 2 preluată din fluxul public Steam News.',
  },
  {
    id: 'steam-cs16',
    name: 'Steam News (CS 1.6)',
    url: 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=10&count=30&maxlength=360&format=json',
    type: 'steam',
    targetForumIds: ['forum-4', 'forum-6', 'forum-3'],
    prefix: 'Important',
    tags: ['cs16', 'classic', 'steam', 'goldsrc'],
    categoryContextRo: 'Noutate oficială Counter-Strike 1.6 / GoldSrc din fluxul public Steam.',
  },
  {
    id: 'hltv-news',
    name: 'HLTV.org',
    url: 'https://www.hltv.org/rss/news',
    type: 'rss',
    targetForumIds: ['forum-19', 'forum-20', 'forum-21', 'forum-15', 'forum-16', 'forum-17', 'forum-18', 'forum-9'],
    prefix: 'Important',
    tags: ['esports', 'turnee', 'hltv', 'competitiv'],
    categoryContextRo: 'Știre din scena competitivă Counter-Strike, echipe și turnee internaționale (HLTV.org).',
  },
  {
    id: 'github-rehlds',
    name: 'GitHub ReHLDS',
    url: 'https://github.com/rehlds/ReHLDS/releases.atom',
    type: 'atom',
    targetForumIds: ['forum-7'],
    prefix: 'Ghid',
    tags: ['rehlds', 'hlds', 'server', 'release'],
    categoryContextRo: 'Lansare tehnică oficială ReHLDS pentru administrarea serverelor CS 1.6.',
  },
  {
    id: 'github-regamedll',
    name: 'GitHub ReGameDLL_CS',
    url: 'https://github.com/rehlds/ReGameDLL_CS/releases.atom',
    type: 'atom',
    targetForumIds: ['forum-11'],
    prefix: 'Ghid',
    tags: ['regamedll', 'reapi', 'rehlds', 'modding'],
    categoryContextRo: 'Actualizare oficială ReGameDLL_CS pentru servere moderne Counter-Strike 1.6.',
  },
  {
    id: 'github-reapi',
    name: 'GitHub ReAPI',
    url: 'https://github.com/rehlds/reapi/releases.atom',
    type: 'atom',
    targetForumIds: ['forum-11'],
    prefix: 'Ghid',
    tags: ['reapi', 'amxmodx', 'rehlds', 'pluginuri'],
    categoryContextRo: 'Lansare oficială modul ReAPI pentru pluginuri performante AMX Mod X.',
  },
  {
    id: 'github-amxmodx',
    name: 'AlliedModders AMX Mod X',
    url: 'https://github.com/alliedmodders/amxmodx/commits/master.atom',
    type: 'atom',
    targetForumIds: ['forum-10'],
    prefix: 'Ghid',
    tags: ['amxmodx', 'pawn', 'pluginuri', 'dev'],
    categoryContextRo: 'Actualizare recentă în codul sursă oficial AlliedModders AMX Mod X.',
  },
  {
    id: 'github-ts3',
    name: 'TeamSpeak 3 SDK',
    url: 'https://github.com/TeamSpeak-Systems/ts3client-pluginsdk/commits/master.atom',
    type: 'atom',
    targetForumIds: ['forum-8'],
    prefix: 'Ghid',
    tags: ['teamspeak3', 'ts3', 'voce', 'suport'],
    categoryContextRo: 'Actualizare tehnică din ecosistemul oficial TeamSpeak 3 Plugin SDK.',
  },
  {
    id: 'github-linuxgsm',
    name: 'LinuxGSM',
    url: 'https://github.com/GameServerManagers/LinuxGSM/releases.atom',
    type: 'atom',
    targetForumIds: ['forum-14'],
    prefix: 'Ghid',
    tags: ['linux', 'linuxgsm', 'gazduire', 'steamcmd'],
    categoryContextRo: 'Actualizare LinuxGSM utilă pentru găzduirea și automatizarea serverelor CS / TS3 pe Linux.',
  },
  {
    id: 'esports-insider',
    name: 'Esports Insider',
    url: 'https://esportsinsider.com/feed',
    type: 'rss',
    targetForumIds: ['forum-19', 'forum-20', 'forum-17', 'forum-23'],
    prefix: 'Important',
    tags: ['esports', 'turnee', 'echipe', 'competitiv'],
    categoryContextRo: 'Noutate din industria esports și competițiile internaționale (Esports Insider).',
  },
  {
    id: 'toms-hardware',
    name: 'Tom’s Hardware',
    url: 'https://www.tomshardware.com/feeds/all',
    type: 'rss',
    targetForumIds: ['forum-22'],
    prefix: 'Ghid',
    tags: ['hardware', 'periferice', 'pc', 'gaming'],
    categoryContextRo: 'Noutate și analiză hardware / periferice gaming (Tom’s Hardware).',
  },
  {
    id: 'pc-gamer',
    name: 'PC Gamer',
    url: 'https://www.pcgamer.com/rss/',
    type: 'rss',
    targetForumIds: ['forum-23'],
    prefix: null,
    tags: ['pcgaming', 'jocuri', 'esports', 'noutati'],
    categoryContextRo: 'Articol recent din lumea jocurilor PC (PC Gamer).',
  },
  {
    id: 'rock-paper-shotgun',
    name: 'Rock Paper Shotgun',
    url: 'https://www.rockpapershotgun.com/feed/news',
    type: 'rss',
    targetForumIds: ['forum-24'],
    prefix: null,
    tags: ['gaming', 'off-topic', 'comunitate'],
    categoryContextRo: 'Subiect de discuție liberă din lumea gaming-ului (Rock Paper Shotgun).',
  },
];

let cacheStore: SyncedForumStore | null = null;

export function loadSyncedForumData(): SyncedForumStore {
  if (cacheStore) return cacheStore;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SyncedForumStore>;
      if (Array.isArray(parsed.threads) && Array.isArray(parsed.posts)) {
        cacheStore = {
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          threads: parsed.threads.slice(0, MAX_SYNCED_THREADS),
          posts: parsed.posts,
          seenUrls: Array.isArray(parsed.seenUrls) ? parsed.seenUrls : [],
        };
        return cacheStore;
      }
    }
  } catch {
    // Fallback to empty store
  }
  cacheStore = {
    updatedAt: new Date().toISOString(),
    threads: [],
    posts: [],
    seenUrls: [],
  };
  return cacheStore;
}

function saveSyncedForumData(store: SyncedForumStore): void {
  const allowedThreadIds = new Set(store.threads.slice(0, MAX_SYNCED_THREADS).map((t) => t.id));
  const trimmed: SyncedForumStore = {
    updatedAt: new Date().toISOString(),
    threads: store.threads.slice(0, MAX_SYNCED_THREADS),
    posts: store.posts.filter((p) => allowedThreadIds.has(p.threadId)),
    seenUrls: store.seenUrls.slice(-600),
  };
  cacheStore = trimmed;
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
  } catch {
    // Keep in-memory store even if disk write fails
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function stripTagsAndClean(input: string, maxLen: number): string {
  const decoded = decodeHtmlEntities(input);
  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[url=[^\]]*\]|\[\/url\]|\[img\][\s\S]*?\[\/img\]|\[\/?[a-z0-9=*]+\]/gi, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  return m ? m[1] : '';
}

function extractAtomLink(block: string): string {
  const alt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i);
  if (alt) return decodeHtmlEntities(alt[1]).trim();
  const anyHref = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  if (anyHref) return decodeHtmlEntities(anyHref[1]).trim();
  const textLink = extractTag(block, 'link');
  return decodeHtmlEntities(textLink).trim();
}

function hasUnsupportedScript(text: string): boolean {
  // Filter out Cyrillic, CJK, Arabic, Hangul, Hiragana/Katakana so Romanian/English CS board stays clean
  return /[\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(text);
}

function parseXmlFeed(xml: string, type: 'rss' | 'atom', sourceName: string): RawFeedItem[] {
  const items: RawFeedItem[] = [];
  const tag = type === 'rss' ? 'item' : 'entry';
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  let match: RegExpExecArray | null;

  while ((match = re.exec(xml)) !== null && items.length < 15) {
    const block = match[1];
    const title = stripTagsAndClean(extractTag(block, 'title'), 125);
    const url =
      type === 'rss'
        ? decodeHtmlEntities(extractTag(block, 'link')).trim()
        : extractAtomLink(block);
    const rawExcerpt =
      extractTag(block, 'description') ||
      extractTag(block, 'summary') ||
      extractTag(block, 'content');
    const excerpt = stripTagsAndClean(rawExcerpt, 280);
    const rawDate =
      extractTag(block, 'pubDate') ||
      extractTag(block, 'updated') ||
      extractTag(block, 'published');
    const parsedDate = rawDate ? new Date(decodeHtmlEntities(rawDate).trim()) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    if (title.length >= 6 && /^https?:\/\//i.test(url) && !hasUnsupportedScript(title)) {
      items.push({ title, url, excerpt, publishedAt, sourceName });
    }
  }
  return items;
}

async function fetchFeedSource(source: FeedSourceSpec): Promise<RawFeedItem[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'CSRomania-CommunityBot/1.0 (+https://csromania.online)',
        Accept: 'application/json, application/atom+xml, application/rss+xml, application/xml, text/xml',
      },
      cache: 'no-store',
    });
    if (!res.ok) return [];

    if (source.type === 'steam') {
      const json = (await res.json()) as {
        appnews?: {
          newsitems?: Array<{
            title?: string;
            url?: string;
            contents?: string;
            date?: number;
          }>;
        };
      };
      const rawItems = json.appnews?.newsitems ?? [];
      return rawItems
        .map((n) => ({
          title: stripTagsAndClean(n.title || '', 125),
          url: String(n.url || '').trim(),
          excerpt: stripTagsAndClean(n.contents || '', 280),
          publishedAt: n.date ? new Date(n.date * 1000).toISOString() : new Date().toISOString(),
          sourceName: source.name,
        }))
        .filter(
          (i) =>
            i.title.length >= 6 &&
            /^https?:\/\//i.test(i.url) &&
            !hasUnsupportedScript(i.title) &&
            !hasUnsupportedScript(i.excerpt.slice(0, 80))
        );
    }

    const xml = await res.text();
    const detectedType = /<entry[\s>]/i.test(xml) ? 'atom' : 'rss';
    return parseXmlFeed(xml, detectedType, source.name);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function buildRomanianPostContent(
  item: RawFeedItem,
  source: FeedSourceSpec
): Promise<{ title: string; markdown: string }> {
  const cleanTitle = `[${source.name.split(' ')[0]}] ${item.title}`.slice(0, 138);
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const hasGemini =
    geminiKey.length >= 10 &&
    geminiKey !== 'MY_GEMINI_API_KEY' &&
    geminiKey !== 'YOUR_GEMINI_API_KEY';

  let roSummary = '';
  if (hasGemini) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const resp = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `Redactează un rezumat scurt și natural în limba română (2-3 propoziții, fără copy-paste) pentru forumul CS Romania pe baza acestei noutăți externe.\nCategorie: ${source.categoryContextRo}\nTitlu: ${item.title}\nExtras: ${item.excerpt}`,
      });
      roSummary = (resp.text || '').trim().slice(0, 600);
    } catch {
      roSummary = '';
    }
  }

  if (!roSummary) {
    roSummary = item.excerpt
      ? `${source.categoryContextRo}\n\n> ${item.excerpt}${item.excerpt.length >= 275 ? '…' : ''}`
      : `${source.categoryContextRo}\n\nArticolul original **„${item.title}”** a fost publicat recent pe **${item.sourceName}**.`;
  }

  const markdown = [
    roSummary,
    '',
    '---',
    `**Sursă originală:** [${item.sourceName} — citește integral](${item.url})`,
    '',
    '💬 *Ce părere aveți despre acest subiect? Lăsați un răspuns mai jos pentru comunitatea CS Romania!*',
  ].join('\n');

  return { title: cleanTitle, markdown };
}

async function pingIndexNowForUrls(urls: string[]): Promise<number | null> {
  if (urls.length === 0) return null;
  const key = (process.env.INDEXNOW_KEY || 'csromania-indexnow-2026-verify').trim();
  if (!key) return null;
  try {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(SITE_URL).host,
        key,
        keyLocation: `${SITE_URL}/${key}.txt`,
        urlList: urls,
      }),
    });
    return res.status;
  } catch {
    return null;
  }
}

export async function syncExternalFeeds(options?: { maxPerForum?: number; reset?: boolean }) {
  const maxPerForum = Math.min(3, Math.max(1, options?.maxPerForum ?? 1));
  if (options?.reset) {
    saveSyncedForumData({
      updatedAt: new Date().toISOString(),
      threads: [],
      posts: [],
      seenUrls: [],
    });
  }
  const store = loadSyncedForumData();
  const seen = new Set<string>(store.seenUrls);
  const addedPerForum = new Map<string, number>();
  const createdThreads: ForumThread[] = [];
  const createdPosts: ForumPost[] = [];
  const feedStats: Array<{ source: string; fetched: number; created: number }> = [];

  for (const source of FEED_SOURCES) {
    const rawItems = await fetchFeedSource(source);
    let createdFromSource = 0;

    // Distribute distinct fresh items round-robin across target forums for this source
    let forumCursor = 0;
    for (const item of rawItems) {
      if (seen.has(item.url)) continue;

      // Find next target forum that still has room in this run
      let chosenForumId: string | null = null;
      for (let tries = 0; tries < source.targetForumIds.length; tries++) {
        const candidate =
          source.targetForumIds[(forumCursor + tries) % source.targetForumIds.length];
        if ((addedPerForum.get(candidate) ?? 0) < maxPerForum) {
          chosenForumId = candidate;
          forumCursor = (forumCursor + tries + 1) % source.targetForumIds.length;
          break;
        }
      }
      if (!chosenForumId) break;

      const { title, markdown } = await buildRomanianPostContent(item, source);
      const hash = crypto.createHash('sha1').update(item.url).digest('hex').slice(0, 10);
      const threadId = `thr-sync-${hash}`;
      const now = new Date().toISOString();

      const thread: ForumThread = {
        id: threadId,
        forumId: chosenForumId,
        title,
        prefix: source.prefix,
        tags: [...source.tags, 'agregator'],
        authorId: BOT_AUTHOR_ID,
        authorUsername: BOT_AUTHOR_USERNAME,
        createdAt: item.publishedAt || now,
        lastReplyAt: now,
        lastReplyBy: BOT_AUTHOR_USERNAME,
        viewCount: 1,
        replyCount: 0,
        pinned: false,
        locked: false,
        solved: false,
        hot: false,
        subscriberIds: [BOT_AUTHOR_ID],
      };

      const post: ForumPost = {
        id: `post-sync-${hash}`,
        threadId,
        authorId: BOT_AUTHOR_ID,
        authorUsername: BOT_AUTHOR_USERNAME,
        content: markdown,
        createdAt: item.publishedAt || now,
        editHistory: [],
        reactions: { '👍': [], '❤️': [], '😂': [], '😮': [] },
      };

      seen.add(item.url);
      addedPerForum.set(chosenForumId, (addedPerForum.get(chosenForumId) ?? 0) + 1);
      createdThreads.push(thread);
      createdPosts.push(post);
      createdFromSource += 1;
    }

    feedStats.push({
      source: source.id,
      fetched: rawItems.length,
      created: createdFromSource,
    });
  }

  if (createdThreads.length > 0) {
    const nextStore: SyncedForumStore = {
      updatedAt: new Date().toISOString(),
      threads: [...createdThreads, ...store.threads],
      posts: [...createdPosts, ...store.posts],
      seenUrls: Array.from(seen),
    };
    saveSyncedForumData(nextStore);
  }

  const newUrls = createdThreads.map(
    (t) => `${SITE_URL}/forum/subiect/${encodeURIComponent(t.id)}`
  );
  const indexNowStatus = await pingIndexNowForUrls(newUrls);

  return {
    ok: true,
    createdCount: createdThreads.length,
    forumsUpdated: Array.from(addedPerForum.keys()).sort(),
    totalSyncedThreads: loadSyncedForumData().threads.length,
    indexNowStatus,
    feedStats,
  };
}
