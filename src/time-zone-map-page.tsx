import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { CityDial } from '../components/CityDial';
import { localizePlace } from './lib/placeNames';
import { hm24, offsetMin, utcLabel, timeLabel, dayLabel } from './lib/tz';
import { t, isES } from './lib/i18n';
import './page';

// Zone slugs that have a Spanish /es/time/{slug} page (top-30 subset).
const ES_ZONE = new Set(['los-angeles', 'new-york', 'sao-paulo', 'london', 'paris', 'dubai', 'new-delhi', 'singapore', 'tokyo', 'sydney', 'auckland']);
const cityHref = (slug: string) => (isES && ES_ZONE.has(slug) ? `/es/time/${slug}` : `/time/${slug}`);
const homeHref = isES ? '/es' : '/';

interface Zone { city: string; tz: string; slug: string; }

const ZONES: Zone[] = [
  { city: 'Los Angeles', tz: 'America/Los_Angeles', slug: 'los-angeles' },
  { city: 'New York', tz: 'America/New_York', slug: 'new-york' },
  { city: 'São Paulo', tz: 'America/Sao_Paulo', slug: 'sao-paulo' },
  { city: 'London', tz: 'Europe/London', slug: 'london' },
  { city: 'Paris', tz: 'Europe/Paris', slug: 'paris' },
  { city: 'Johannesburg', tz: 'Africa/Johannesburg', slug: 'johannesburg' },
  { city: 'Dubai', tz: 'Asia/Dubai', slug: 'dubai' },
  { city: 'New Delhi', tz: 'Asia/Kolkata', slug: 'new-delhi' },
  { city: 'Singapore', tz: 'Asia/Singapore', slug: 'singapore' },
  { city: 'Tokyo', tz: 'Asia/Tokyo', slug: 'tokyo' },
  { city: 'Sydney', tz: 'Australia/Sydney', slug: 'sydney' },
  { city: 'Auckland', tz: 'Pacific/Auckland', slug: 'auckland' },
];

const ZoneCard: React.FC<{ z: Zone; now: Date }> = ({ z, now }) => {
  const city = localizePlace(z.city);
  return (
    <a href={cityHref(z.slug)} title={`${t('Current time in')} ${city}`}
      className="glass-card rounded-xl p-4 flex flex-col gap-4 group">
      <div className="flex items-center gap-3">
        <CityDial clock={hm24(now, z.tz)} />
        <div>
          <h3 className="text-sm font-medium text-foreground group-hover:text-primary">{city}</h3>
          <div className="font-mono text-[11px] text-muted-foreground">{utcLabel(offsetMin(now, z.tz))}</div>
        </div>
      </div>
      <div className="flex flex-wrap justify-between items-baseline gap-x-2">
        <span className="text-2xl font-mono font-medium text-foreground tracking-tight tabular-nums">{timeLabel(now, z.tz)}</span>
        <span className="text-xs text-muted-foreground">{dayLabel(now, z.tz)}</span>
      </div>
    </a>
  );
};

const LivePanel: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const utc = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(now);

  return (
    <div className="glass-panel rounded-2xl overflow-hidden relative glow-line isolate">
      <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/5 relative">
        <div className="flex items-center gap-4">
          <span className="cm-label flex items-center gap-2 text-emerald-300">
            <span className="live-dot" />{t('Live')}
          </span>
          <span className="text-xs text-zinc-500 font-medium hidden sm:inline">{t('All times update in real-time')}</span>
        </div>
        <div className="flex items-center gap-3 text-zinc-400">
          <span className="font-mono text-sm tabular-nums">{utc} UTC</span>
        </div>
      </div>
      <div className="p-3 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 relative">
        {ZONES.map((z) => <ZoneCard key={z.tz} z={z} now={now} />)}
      </div>
      <div className="px-5 py-4 border-t border-white/5 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-zinc-500 relative">
        <span>{t('Times update automatically every second · daylight saving handled')}</span>
        <span>{t('Powered by')} <a href={homeHref} className="text-blue-400 hover:text-blue-300 transition-colors">ChronoMap</a></span>
      </div>
    </div>
  );
};

const el = document.getElementById('tzmap-app');
if (el) {
  el.innerHTML = '';
  ReactDOM.createRoot(el).render(
    <React.StrictMode>
      <LivePanel />
    </React.StrictMode>
  );
}
