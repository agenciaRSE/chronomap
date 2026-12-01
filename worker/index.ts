// Cloudflare Worker: runs for pages and /api/* (see run_worker_first in
// wrangler.jsonc). Built files are served straight from the static assets.
import { fetchCommonsNews } from '../lib/commonsFeed';
// Redirect rules stay in vercel.json so both hosts share one tested list.
import vercel from '../vercel.json';

// _headers only covers static assets, so responses built here set this themselves.
const HSTS = { 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains' };

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const rules = vercel.redirects.map((r) => ({
  ...r,
  re: new RegExp(`^${r.source.replace(':from(', '(?<from>').replace(':to(', '(?<to>')}$`),
}));

export function redirectFor(url: URL): { location: string; status: number } | undefined {
  for (const r of rules) {
    const groups = r.re.exec(url.pathname)?.groups;
    if (!groups) continue;
    const target = new URL(r.destination.replace(':from', groups.from).replace(':to', groups.to), url);
    // Like Vercel, keep the visitor's own query parameters (utm_source, source=android-app…).
    for (const [k, v] of url.searchParams) if (!target.searchParams.has(k)) target.searchParams.append(k, v);
    return { location: target.pathname + target.search, status: r.statusCode };
  }
}

async function news(request: Request): Promise<Response> {
  if (request.method !== 'GET') return Response.json({ error: 'Method not allowed' }, { status: 405 });
  try {
    return Response.json(await fetchCommonsNews(), {
      headers: { ...HSTS, 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (error) {
    console.error('News proxy error:', error);
    return Response.json({ error: 'Failed to fetch The Commons feed' }, { status: 502 });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    // Live host only: wrangler dev runs on plain HTTP.
    if (url.protocol === 'http:' && url.hostname === 'www.chronomap.top') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 308);
    }
    if (url.pathname === '/api/news') return news(request);
    const redirect = redirectFor(url);
    if (redirect) return new Response(null, { status: redirect.status, headers: { ...HSTS, Location: redirect.location } });
    return env.ASSETS.fetch(request);
  },
};
