import React from 'react';
import ReactDOM from 'react-dom/client';
import { Clock, SnippetBuilder, cityForTz, tzLabel } from './lib/embed-widget';
import './page.css';

// Raw embeddable clock endpoint (/embed?tz=…&city=…&theme=…). Framed → just the
// clock, transparent, to blend into the host site. Opened directly → the snippet
// builder on the app's dark background. noindex (the /clock-widget landing is the
// indexable page).

const params = new URLSearchParams(location.search);
const framed = window.self !== window.top;
const myTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

const tz0 = params.get('tz') || myTz;
const city0 = params.get('city') || cityForTz(tz0)?.name || tzLabel(tz0);
const theme0: 'dark' | 'light' = params.get('theme') === 'light' ? 'light' : 'dark';

const el = document.getElementById('embed-app');
if (el) {
  // Start transparent in the HTML to avoid a dark flash on the host's page.
  if (!framed) {
    document.documentElement.classList.remove('embed-frame');
    el.className = 'mx-auto max-w-xl px-4 py-12';
  }
  ReactDOM.createRoot(el).render(
    <React.StrictMode>
      {framed
        ? <Clock tz={tz0} city={city0} theme={theme0} />
        : <SnippetBuilder tz={tz0} city={city0} theme={theme0} />}
    </React.StrictMode>
  );
}
