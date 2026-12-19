import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Moon, Search, Sun } from 'lucide-react';
import { AnimatedLogo } from '../../components/AnimatedLogo';
import citiesData from '../cities.json';
import { t, isES } from './i18n';
import { fold, localizeRecord } from './placeNames';
import '../embed.css';

// The /embed iframe and /clock-widget preview use the same clock, including its theme.
type City = { slug: string; name: string; country: string; tz: string; alt?: string };
type ClockProps = { tz: string; city: string; theme: 'dark' | 'light' };
export const CITIES: City[] = (citiesData as City[]).map((c) => localizeRecord(c, ['name', 'country']));
export const SITE = 'https://www.chronomap.top';
export const tzLabel = (tz: string) => tz.split('/').pop()!.replace(/_/g, ' ');
export const cityForTz = (tz: string) => CITIES.find((c) => c.tz === tz);

export const Clock: React.FC<ClockProps> = ({ tz, city, theme }) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now);
  const date = new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(now);
  const slug = (CITIES.find((c) => c.tz === tz && c.name === city) ?? cityForTz(tz))?.slug;
  return (
    <div className="widget-clock" data-theme={theme}>
      <div className="truncate text-[11px] leading-4 font-medium tracking-[.13em] uppercase" title={city}>{city}</div>
      <time dateTime={now.toISOString()} className="block my-2 font-medium tabular-nums tracking-tight leading-none">{time}</time>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="truncate">{date}</span>
        <a href={`${SITE}${slug ? `/time/${slug}` : '/'}`} target="_blank" rel="noopener"
          className="inline-flex items-center gap-1 font-sans font-medium hover:underline underline-offset-2">
          <AnimatedLogo className="w-5 h-5" />
          ChronoMap
        </a>
      </div>
    </div>
  );
};

export const SnippetBuilder: React.FC<ClockProps> = ({ tz: tz0, city: city0, theme: theme0 }) => {
  // A time zone can contain several cities. Keep the chosen name with the zone.
  const [{ tz, city }, setLocation] = useState({ tz: tz0, city: city0 });
  const [theme, setTheme] = useState(theme0);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const results = useMemo(() => {
    const q = fold(query.trim());
    return q ? CITIES.filter((c) => fold(`${c.name} ${c.alt ?? ''}`).includes(q)).slice(0, 6) : [];
  }, [query]);
  const selectCity = (c: City) => {
    setLocation({ tz: c.tz, city: c.name });
    setQuery('');
    setCopied(false);
  };
  const src = `${SITE}/embed?tz=${encodeURIComponent(tz)}&city=${encodeURIComponent(city)}&theme=${theme}`;
  const title = city.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const code = `<iframe src="${src}" width="340" height="150" style="border:0;overflow:hidden" title="${title} time — ChronoMap" loading="lazy"></iframe>\n<a href="${SITE}">Live clock by ChronoMap</a>`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); } catch { window.prompt(t('Copy the embed code:'), code); }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-6">
      <Clock tz={tz} city={city} theme={theme} />
      <h2 className="mt-6 mb-3 text-lg font-semibold tracking-tight text-foreground">{t('Embed this clock on your site')}</h2>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <div className="relative min-w-0"
          onKeyDown={(e) => { if (e.key === 'Escape') setQuery(''); }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setQuery(''); }}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={16} aria-hidden="true" />
          <input type="search" className="cm-field w-full py-2.5 pl-9 pr-3 text-sm"
            value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && results.length) selectCity(results[0]); }}
            placeholder={t('Change city…')} aria-label={t('Change city')} />
          {results.length > 0 && (
            <div className="cm-popover absolute z-10 mt-1 w-full max-h-60 overflow-y-auto p-1">
              {results.map((c) => (
                <button key={c.slug} onMouseDown={(e) => e.preventDefault()} onClick={() => selectCity(c)}
                  className="block w-full text-left px-3 py-2 rounded-lg text-sm text-foreground hover:bg-secondary">
                  {c.name} <span className="text-muted-foreground">· {c.country}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-1.5">
          {(['dark', 'light'] as const).map((th) => (
            <button key={th} aria-pressed={theme === th} onClick={() => { setTheme(th); setCopied(false); }}
              className={`cm-button flex-1 text-[13px] capitalize ${theme === th ? 'cm-primary' : ''}`}>
              {th === 'dark' ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
              {t(th)}
            </button>
          ))}
        </div>
      </div>
      <textarea readOnly value={code} aria-label={t('Embed this clock on your site')} onFocus={(e) => e.currentTarget.select()}
        className="cm-field block w-full h-28 my-3 px-3 py-2.5 font-mono text-xs leading-relaxed resize-y" />
      <button onClick={copy} className="cm-button cm-primary w-full py-2.5 text-sm" aria-live="polite">
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copied ? t('Copied!') : t('Copy embed code')}
      </button>
    </div>
  );
};
