// IndexNow: after a live deploy, tell Bing/Yandex about the URLs whose lastmod is
// recent. IndexNow is for changed URLs, not the whole site. Ownership is proven by
// public/<key>.txt. Run by `npm run deploy`, once the new pages are live.
import { readFileSync } from 'node:fs';

const KEY = '6b1f0a9c7d3e42588a0c5f4b2e9d17c3';

try {
  const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
  const since = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const urlList = [...sitemap.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>(.*?)<\/lastmod>/g)]
    .filter((m) => m[2] >= since)
    .map((m) => m[1]);
  if (urlList.length) {
    const res = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: 'www.chronomap.top',
        key: KEY,
        keyLocation: `https://www.chronomap.top/${KEY}.txt`,
        urlList,
      }),
    });
    console.log(`[indexnow] pinged ${urlList.length} urls -> ${res.status}`);
  }
} catch (e) {
  console.warn('[indexnow] ping failed (non-fatal):', String(e));
}
