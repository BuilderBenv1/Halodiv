import { SITE } from '../lib/site'

// Everything public is open to search engines and to AI crawlers, named
// explicitly so there is no doubt the league wants to be cited by them.
const AI_AGENTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Bingbot', 'CCBot',
]

export default function robots() {
  const disallow = ['/admin', '/api/']
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: AI_AGENTS, allow: '/', disallow },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  }
}
