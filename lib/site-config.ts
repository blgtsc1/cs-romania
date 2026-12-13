export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.APP_URL ||
  'https://csromania.online'
).replace(/\/+$/, '');

export const SITE_NAME = 'CS Romania';
export const SITE_TAGLINE = 'Comunitatea Counter-Strike din România';
export const SITE_DESCRIPTION =
  'Comunitatea CS România (csromania.online) — director live de servere Counter-Strike 1.6, CS2 și TeamSpeak 3, forum tehnic AMX Mod X & ReHLDS, status rețea și asistență AI.';

export const ENTITY_LINKS = {
  website: SITE_URL,
  githubRepo: 'https://github.com/blgtsc1/cs-romania',
  githubProfile: 'https://github.com/blgtsc1',
  huggingFaceOrg: 'https://huggingface.co/blgtsc1',
  huggingFaceSpace: 'https://huggingface.co/spaces/blgtsc1/cs-romania',
  deepWiki: 'https://deepwiki.com/blgtsc1/cs-romania',
  llmsTxt: `${SITE_URL}/llms.txt`,
  rssXml: `${SITE_URL}/rss.xml`,
  sitemapXml: `${SITE_URL}/sitemap.xml`,
} as const;

export const SAME_AS_URLS = [
  ENTITY_LINKS.githubRepo,
  ENTITY_LINKS.githubProfile,
  ENTITY_LINKS.huggingFaceOrg,
  ENTITY_LINKS.huggingFaceSpace,
  ENTITY_LINKS.deepWiki,
] as const;
