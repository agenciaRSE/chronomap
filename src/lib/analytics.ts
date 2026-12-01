// Cookieless Cloudflare Web Analytics (page views and loading speed). The script
// loads from static.cloudflareinsights.com and beacons to cloudflareinsights.com,
// both allowed by the CSP. Importing this module for its side effect adds it once
// per page. Not loaded on the /embed widget (runs on 3rd-party sites), which is
// why the Cloudflare site uses the manual snippet instead of automatic injection.
import './androidApp'; // every page with navigation must record an Android app launch

// Public site token: it ships in the page by design.
const TOKEN = 'fb4a4fef6eab4e789414e2ef8156f2e4';

// Production only, so local runs and workers.dev previews do not add visits.
if (window.location.hostname === 'www.chronomap.top') {
  const script = document.createElement('script');
  script.type = 'module';
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.dataset.cfBeacon = JSON.stringify({ token: TOKEN });
  document.head.append(script);
}
