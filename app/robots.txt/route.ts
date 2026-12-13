import { SITE_URL } from '@/lib/site-config';

export const dynamic = 'force-static';
export const revalidate = 3600;

const AI_AND_SEARCH_BOTS = [
  'Googlebot',
  'Google-Extended',
  'Bingbot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'PerplexityBot',
  'ClaudeBot',
  'Claude-Web',
  'Applebot-Extended',
  'anthropic-ai',
];

const DISALLOW_PRIVATE = [
  '/admin',
  '/api/',
  '/cont',
  '/mesaje',
  '/notificari',
  '/autentificare',
  '/403',
];

export async function GET() {
  const sections: string[] = [
    `# CS Romania — robots.txt (${SITE_URL})`,
    `# Sitemap: ${SITE_URL}/sitemap.xml`,
    `# RSS Feed: ${SITE_URL}/rss.xml`,
    `# AI / LLM Index: ${SITE_URL}/llms.txt`,
    '',
  ];

  for (const bot of AI_AND_SEARCH_BOTS) {
    sections.push(`User-agent: ${bot}`);
    sections.push('Allow: /');
    for (const path of DISALLOW_PRIVATE) {
      sections.push(`Disallow: ${path}`);
    }
    sections.push('');
  }

  sections.push('User-agent: *');
  sections.push('Allow: /');
  for (const path of DISALLOW_PRIVATE) {
    sections.push(`Disallow: ${path}`);
  }
  sections.push('');
  sections.push(`Host: ${SITE_URL}`);
  sections.push(`Sitemap: ${SITE_URL}/sitemap.xml`);
  sections.push(`# RSS: ${SITE_URL}/rss.xml`);
  sections.push(`# LLMs: ${SITE_URL}/llms.txt`);

  return new Response(`${sections.join('\n')}\n`, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
