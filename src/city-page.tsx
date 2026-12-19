import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { Sun, Moon, Sunrise, Sunset } from 'lucide-react';
import { t, isES } from './lib/i18n';
import { localizePlace } from './lib/placeNames';
import { timeLabel, part, hourInTz } from './lib/tz';
import './page';

// Live clock for a /time/{city} page. Reads the target city + IANA time zone
// (and optional lat/lng for sun times) from the ct-* meta tags the generator writes.
// SEO text is static HTML.

const meta = (n: string) => document.querySelector(`meta[name="${n}"]`)?.getAttribute('content') ?? '';
const CITY = meta('ct-city');
const TZ = meta('ct-tz');
const LAT = parseFloat(meta('ct-lat'));
const LNG = parseFloat(meta('ct-lng'));

const REF: { city: string; tz: string }[] = [
  { city: 'London', tz: 'Europe/London' },
  { city: 'New York', tz: 'America/New_York' },
  { city: 'Los Angeles', tz: 'America/Los_Angeles' },
  { city: 'Paris', tz: 'Europe/Paris' },
  { city: 'Dubai', tz: 'Asia/Dubai' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
  { city: 'Sydney', tz: 'Australia/Sydney' },
];

// Approximate sunrise/sunset for today in the city's calendar (NOAA-style
// declination + equation of time, ±3 min). Null in polar day/night.
function sunTimes(now: Date, lat: number, lng: number, tz: string) {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [y, m, d] = ymd.split('-').map(Number);
  const n = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  const rad = Math.PI / 180;
  const decl = -23.44 * Math.cos(rad * (360 / 365) * (n + 10));
  const B = rad * (360 / 365) * (n - 81);
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes
  const cosH = (Math.sin(rad * -0.83) - Math.sin(rad * lat) * Math.sin(rad * decl)) / (Math.cos(rad * lat) * Math.cos(rad * decl));
  if (cosH < -1 || cosH > 1) return null;
  const H = Math.acos(cosH) / rad; // half day-arc in degrees; 1° = 4 min
  const noonUtcMin = 720 - 4 * lng - eot;
  const base = Date.UTC(y, m - 1, d);
  return {
    rise: new Date(base + (noonUtcMin - 4 * H) * 60000),
    set: new Date(base + (noonUtcMin + 4 * H) * 60000),
    dayMin: Math.round(8 * H),
  };
}

const SunCard: React.FC<{ now: Date }> = ({ now }) => {
  const s = sunTimes(now, LAT, LNG, TZ);
  if (!s) return null;
  const hm = (dt: Date) => timeLabel(dt, TZ);
  return (
    <div className="glass-panel sun-times p-3 sm:p-5 grid grid-cols-3 gap-2 items-end text-center">
      <div>
        <div className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-zinc-500 mb-1.5"><Sunrise className="w-3.5 h-3.5 text-amber-400" />{t('Sunrise')}</div>
        <div className="font-mono text-sm text-white tabular-nums">{hm(s.rise)}</div>
      </div>
      <div>
        <div className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider text-zinc-500 mb-1.5"><Sunset className="w-3.5 h-3.5 text-orange-400" />{t('Sunset')}</div>
        <div className="font-mono text-sm text-white tabular-nums">{hm(s.set)}</div>
      </div>
      <div>
        <div className="text-xs uppercase tracking-wider text-zinc-500 mb-1.5">{t('Day length')}</div>
        <div className="font-mono text-sm text-white tabular-nums">{Math.floor(s.dayMin / 60)}h {String(s.dayMin % 60).padStart(2, '0')}m</div>
      </div>
    </div>
  );
};

const CityClock: React.FC = () => {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const timeParts = new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-US', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !isES }).formatToParts(now);
  const g = (t: string) => timeParts.find((p) => p.type === t)?.value ?? '';
  const time = `${g('hour')}:${g('minute')}:${g('second')}`;
  const ampm = g('dayPeriod');
  const dayDate = new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-US', { timeZone: TZ, dateStyle: 'full' }).format(now);
  const offset = part(now, TZ, { timeZoneName: 'shortOffset' }, 'timeZoneName');
  const hour24 = hourInTz(now, TZ);
  const isDay = hour24 >= 6 && hour24 < 18;

  const refs = REF.filter((r) => r.tz !== TZ).slice(0, 6);

  return (
    <div className="space-y-4">
      <div className="glass-panel px-3 py-7 sm:p-8 relative glow-line text-center">
        <div className="relative">
          <div className="flex items-center justify-center gap-2 text-xs uppercase tracking-wider text-blue-400 mb-3">
            {isDay ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-400" />}
            {t('Current time in')} {CITY}
          </div>
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-[clamp(2rem,13vw,4.5rem)] font-mono font-light text-white tracking-tight tabular-nums">{time}</span>
            {ampm && <span className="text-lg font-mono text-zinc-500">{ampm}</span>}
          </div>
          <div className="text-zinc-400 mt-3">{dayDate}</div>
          <div className="mt-4">
            <span className="inline-block bg-white/5 border border-white/10 rounded-md px-3 py-1 text-xs font-mono text-zinc-300">{offset}</span>
          </div>
        </div>
      </div>

      {Number.isFinite(LAT) && Number.isFinite(LNG) && <SunCard now={now} />}

      <div className="glass-panel rounded-2xl p-5 relative">
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">{CITY} {t('compared with')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {refs.map((r) => (
            <div key={r.tz} className="glass-card rounded-lg px-3 py-2.5 flex items-center justify-between gap-3">
              <span className="text-sm text-zinc-300 truncate">{localizePlace(r.city)}</span>
              <span className="font-mono text-sm text-white tabular-nums whitespace-nowrap">
                {timeLabel(now, r.tz)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const el = document.getElementById('city-app');
if (el && CITY && TZ) {
  el.innerHTML = '';
  ReactDOM.createRoot(el).render(
    <React.StrictMode>
      <CityClock />
    </React.StrictMode>
  );
}
