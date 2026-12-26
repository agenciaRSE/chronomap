
import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { version } from './package.json';
import { SuggestedCities } from './components/SuggestedCities';
import { NewsTicker } from './components/NewsTicker';
import { inAndroidApp } from './src/lib/androidApp';
import { AnimatedLogo } from './components/AnimatedLogo';
// Lazy-load the map (d3 + topojson + globe) so the header/clock paint first and
// the heavy chart chunk streams in after — better LCP on the app.
const MapChart = lazy(() => import('./components/MapChart').then((m) => ({ default: m.MapChart })));
import type { MapView } from './components/MapChart';
import { DiscordGenerator } from './components/DiscordGenerator';
const AboutModal = lazy(() => import('./components/AboutModal').then(m => ({ default: m.AboutModal })));
import { TimeScrubber } from './components/TimeScrubber';
import { LocationSearch } from './components/LocationSearch';
import { Reminders } from './components/Reminders';
import { MapClickEvent, TimeState, SavedLocation, City } from './types';
import { t, isES, dateLocale } from './src/lib/i18n';
import { addHours, addMinutes, addDays, addWeeks, addMonths } from 'date-fns';
import { format, formatInTimeZone } from 'date-fns-tz';
import tzlookup from 'tz-lookup';
import { animate } from 'motion/react';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Share2, Check, X, Clock, History, Info, Pin, ChevronUp, ChevronDown, List, Map as MapIcon, Trash2, Menu, Link2 } from 'lucide-react';
import { localizePlace } from './src/lib/placeNames';

// Configuration for time steps
const TIME_STEPS = [
  { label: '1 MINUTE', fn: addMinutes, amount: 1 },
  { label: '15 MINS', fn: addMinutes, amount: 15 },
  { label: '1 HOUR', fn: addHours, amount: 1 },
  { label: '1 DAY', fn: addDays, amount: 1 },
  { label: '1 WEEK', fn: addWeeks, amount: 1 },
  { label: '1 MONTH', fn: addMonths, amount: 1 },
];

// Shareable view state: encode the pinned cities (+ custom time) into a compact
// base64url token so a link reproduces the exact view. Array-of-arrays keeps the
// URL short; TextEncoder/Decoder round-trips accented city names correctly.
// v = [g, r0, r1, r2, z, tx, ty, tk]: map type + globe rotation/zoom + 2D transform.
type SharePayload = { l: [string, number, number, string][]; t?: number; v?: number[] };

const encodeShareState = (locations: SavedLocation[], timeState: TimeState, view?: MapView | null): string => {
  const payload: SharePayload = {
    l: locations.map((loc) => [loc.name, +loc.lat.toFixed(4), +loc.lng.toFixed(4), loc.timezone || '']),
  };
  if (timeState.mode === 'custom') payload.t = timeState.current.getTime();
  if (view) {
    payload.v = [
      view.g ? 1 : 0,
      +view.r[0].toFixed(1), +view.r[1].toFixed(1), +view.r[2].toFixed(1),
      +view.z.toFixed(2),
      Math.round(view.t[0]), Math.round(view.t[1]), +view.t[2].toFixed(3),
    ];
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// Decode a shared `v` array back into a MapView (null if absent/malformed).
const viewFromPayload = (v?: number[]): MapView | null =>
  Array.isArray(v) && v.length === 8 && v.every(Number.isFinite) &&
  (v[0] === 0 || v[0] === 1) && Math.abs(v[2]) <= 90 &&
  v[4] >= .5 && v[4] <= 8 && v[7] >= 1 && v[7] <= 12
    ? { g: v[0] === 1, r: [v[1], v[2], v[3]], z: v[4], t: [v[5], v[6], v[7]] }
    : null;

function validLocation(name: string, lat: number, lng: number, timezone?: string) {
  if (typeof name !== 'string' || !name.trim() || !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      !Number.isFinite(lng) || Math.abs(lng) > 180) return false;
  if (!timezone) return true;
  if (typeof timezone !== 'string') return false;
  try { new Intl.DateTimeFormat('en', { timeZone: timezone }); return true; }
  catch { return false; }
}

const decodeShareState = (s: string): SharePayload => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const payload: SharePayload = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(payload.l)) throw new Error('Invalid shared locations');
  payload.l = payload.l.filter(row => Array.isArray(row) && validLocation(...row));
  if (typeof payload.t !== 'number' || !Number.isFinite(new Date(payload.t).getTime())) delete payload.t;
  return payload;
};

// Footer "Explore" menu — internal links to the standalone SEO pages. Real
// <a href> so they're crawlable (present in the DOM even when the panel is
// visually collapsed), which links these pages from the app's top-authority page.
const NAV_LINKS: { href: string; label: string }[] = [
  { href: isES ? '/es' : '/', label: t('World clock map') },
  { href: '/time', label: t('Cities') },
  { href: isES ? '/es/time-zone-converter' : '/time-zone-converter', label: t('Time zone converter') },
  { href: isES ? '/es/time-zone-map' : '/time-zone-map', label: t('Time zone map') },
  { href: isES ? '/es/meeting-planner' : '/meeting-planner', label: t('Meeting planner') },
  { href: isES ? '/es/flight-time-calculator' : '/flight-time-calculator', label: t('Flight calculator') },
  { href: isES ? '/es/jet-lag-calculator' : '/jet-lag-calculator', label: t('Jet lag') },
  { href: isES ? '/es/flight-route-map' : '/flight-route-map', label: t('Flight route') },
  { href: isES ? '/es/discord-timestamp-generator' : '/discord-timestamp-generator', label: t('Discord timestamps') },
  ...(inAndroidApp ? [] : [{ href: isES ? '/es/android' : '/android', label: t('Android app') }]),
  { href: '/windows', label: t('Windows app') },
  { href: isES ? '/es/clock-widget' : '/clock-widget', label: t('Embed a clock') },
  { href: isES ? '/es/about' : '/about', label: t('About') },
];

// EN/ES switch. The app island is shared by / and /es, so it links to the other
// locale based on the current path. hreflang tags do the SEO pairing.
const LangSwitch: React.FC = () => {
  return (
    <a
      href={isES ? '/' : '/es'}
      aria-label={isES ? 'EN · Switch to English' : 'ES · Cambiar a español'}
      className="cm-button font-mono text-xs"
    >
      {isES ? 'EN' : 'ES'}
    </a>
  );
};

const SiteMenu: React.FC = () => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [maxH, setMaxH] = useState<number>();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    // The panel opens upwards: keep it below the header on short screens and scroll inside it.
    const fit = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      setMaxH(Math.max(80, top - headerBottom - 16));
    };
    fit();
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('resize', fit);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        ref.current?.querySelector('button')?.focus();
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('Explore pages')}
        aria-expanded={open}
        className="cm-button explore-trigger"
      >
        <Menu className="w-4 h-4" />
        <span className="text-xs font-medium hidden lg:inline">{t('Explore')}</span>
      </button>
      <nav
        aria-label={t('ChronoMap pages')}
        style={{ maxHeight: maxH }}
        className={`cm-popover absolute bottom-full right-0 mb-2 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain p-1.5 z-50 transition-opacity ${
          open ? 'opacity-100 visible translate-y-0' : 'opacity-0 invisible translate-y-1 pointer-events-none'
        }`}
      >
        <div className="md:hidden px-3 py-1"><LangSwitch /></div>
        {NAV_LINKS.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className="block rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-secondary focus-visible:bg-secondary focus-visible:-outline-offset-2 hover:text-white transition-colors"
          >
            {l.label}
          </a>
        ))}
        {!inAndroidApp && (
          <a
            href={isES ? 'https://agenciarse.com/software-a-medida/' : 'https://agenciarse.com/en/custom-software/'}
            target="_blank"
            rel="noopener"
            className="block mt-1 border-t border-white/10 px-3 py-2.5 text-xs text-slate-300 focus-visible:-outline-offset-2 hover:text-white transition-colors"
          >
            {t('Made by AGENCIA RSE')}
          </a>
        )}
      </nav>
    </div>
  );
};

const App: React.FC = () => {
  // Real-world wall clock time
  const [realTime, setRealTime] = useState(new Date());
  
  // Application simulated time
  const [timeState, setTimeState] = useState<TimeState>({
    current: new Date(),
    mode: 'live'
  });

  // Time Step Selection State (Default to 1 HOUR which is index 2)
  const [timeStepIndex, setTimeStepIndex] = useState(2);

  // Initialize locations from localStorage if available
  const [locations, setLocations] = useState<SavedLocation[]>(() => {
    try {
      const saved = localStorage.getItem('chronomap-pinned-locations');
      const pins = saved ? JSON.parse(saved) : [];
      return Array.isArray(pins) ? pins.filter(loc => loc && typeof loc.id === 'string' &&
        validLocation(loc.name, loc.lat, loc.lng, loc.timezone) && (loc.timezone || Number.isFinite(loc.lngOffset))) : [];
    } catch (e) {
      console.error("Failed to load saved locations", e);
      return [];
    }
  });

  const [showDiscordGen, setShowDiscordGen] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [centerTarget, setCenterTarget] = useState<[number, number] | null>(null);
  const timeAnimationRef = useRef<any>(null);
  const targetTimeRef = useRef<Date | null>(null);

  // Latest map camera (type/rotation/zoom), reported by MapChart, for the share link.
  const mapViewRef = useRef<MapView | null>(null);
  const handleMapViewChange = useCallback((v: MapView) => { mapViewRef.current = v; }, []);
  // Map view decoded from a shared ?s= link at mount (before MapChart renders).
  const [initialMapView] = useState<MapView | null>(() => {
    try {
      const s = new URLSearchParams(window.location.search).get('s');
      if (s) return viewFromPayload(decodeShareState(s).v);
    } catch { /* ignore */ }
    return null;
  });
  
  // Mobile View State: Default to map view on mobile, list view on desktop
  const [isMobileListOpen, setIsMobileListOpen] = useState(false);

  // Persist pinned locations to localStorage whenever locations change
  useEffect(() => {
    const pinnedLocations = locations.filter(loc => loc.isPinned);
    try { localStorage.setItem('chronomap-pinned-locations', JSON.stringify(pinnedLocations)); }
    catch { /* Continue in memory when browser storage is blocked. */ }
  }, [locations]);

  // Check for PWA Shortcuts actions + shared-view state on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'discord') {
      setShowDiscordGen(true);
      window.history.replaceState({}, '', '/');
      return;
    }
    const s = params.get('s');
    if (s) {
      try {
        const { l, t } = decodeShareState(s);
        const shared: SavedLocation[] = (l || []).map(([name, lat, lng, tz]) => ({
          id: crypto.randomUUID(),
          name,
          lat,
          lng,
          timezone: tz || undefined,
          country: undefined,
          lngOffset: lng / 15,
          isPinned: false,
        }));
        // Merge into any localStorage-restored pins (dedupe by name) so a shared
        // link never clobbers the visitor's own saved locations.
        if (shared.length) {
          setLocations((prev) => {
            const seen = new Set(prev.map((p) => p.name));
            return [...prev, ...shared.filter((x) => !seen.has(x.name))];
          });
        }
        if (typeof t === 'number' && !isNaN(t)) {
          setTimeState((prev) => ({ ...prev, mode: 'custom', current: new Date(t) }));
          setIsPaused(true);
        }
      } catch (e) {
        console.warn('Could not parse shared view state', e);
      }
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleShareView = useCallback(async () => {
    const token = encodeShareState(locations, isPaused ? { ...timeState, mode: 'custom' } : timeState, mapViewRef.current);
    const url = `${window.location.origin}${isES ? '/es/' : '/'}?s=${token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link to share your view:', url);
    }
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  }, [locations, timeState, isPaused]);

  // Real-time clock ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setRealTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Simulated time ticker
  useEffect(() => {
    const interval = setInterval(() => {
      if (timeState.mode === 'live' && !isPaused && !isScrubbing) {
        // In live mode, we sync directly with real time
        setTimeState(prev => ({ ...prev, current: new Date() }));
      } else if (timeState.mode === 'custom' && !isPaused && !isScrubbing) {
        // In custom mode (playing), we advance the offset
        setTimeState(prev => ({
          ...prev,
          current: new Date(prev.current.getTime() + 1000),
        }));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [timeState.mode, isPaused, isScrubbing]);

  const formattedTime = format(timeState.current, 'HH:mm:ss');
  const formattedDate = format(timeState.current, isES ? 'EEE, d MMM yyyy' : 'EEE, MMM d, yyyy', { locale: dateLocale });

  const handleMapClick = useCallback((data: MapClickEvent) => {
    let name = data.country || `Lat: ${data.lat.toFixed(1)}, Lng: ${data.lng.toFixed(1)}`;
    let timezone = undefined;
    
    try {
      timezone = tzlookup(data.lat, data.lng);
    } catch (e) {
      console.warn('Could not find timezone for coordinates', e);
    }

    if (data.city) {
      const country = data.city.country === "Israel" ? "Occupied territories" : data.city.country;
      name = `${data.city.name}, ${country}`;
      timezone = data.city.timezone || timezone;
    }

    const existing = locations.find(loc =>
      loc.name === name ||
      (Math.abs(loc.lat - data.lat) < 0.01 && Math.abs(loc.lng - data.lng) < 0.01)
    );
    if (existing) {
      setCenterTarget([existing.lng, existing.lat]);
      return;
    }

    const newLocation: SavedLocation = {
      id: crypto.randomUUID(),
      lat: data.lat,
      lng: data.lng,
      name,
      timezone,
      country: data.country,
      lngOffset: data.lng / 15,
      isPinned: false
    };

    setLocations(prev => [...prev, newLocation]);
    setCenterTarget([newLocation.lng, newLocation.lat]);
  }, [locations]);

  const handleCitySelect = useCallback((city: City) => {
    setIsMobileListOpen(false);
    let timezone = city.timezone;
    if (!timezone) {
      try {
        timezone = tzlookup(city.lat, city.lng);
      } catch (e) {
        console.warn('Could not find timezone for city', e);
      }
    }

    const name = `${city.name}, ${city.country}`;
    
    // Deduplication check
    const existing = locations.find(loc => loc.name === name);
    if (existing) {
      setCenterTarget([existing.lng, existing.lat]);
      return;
    }

    const newLocation: SavedLocation = {
      id: crypto.randomUUID(),
      lat: city.lat,
      lng: city.lng,
      name,
      timezone,
      country: city.country,
      lngOffset: city.lng / 15,
      isPinned: false
    };
    setLocations(prev => [...prev, newLocation]);
    setCenterTarget([newLocation.lng, newLocation.lat]);
  }, [locations]);

  // Stable identity: the MapChart centering effect depends on this callback,
  // and App re-renders every second (clock tick). An inline arrow gave a fresh
  // identity each render, re-running the effect mid-animation → it interrupted
  // its own rotation transition, so the globe never finished centering.
  const handleCenterComplete = useCallback(() => setCenterTarget(null), []);

  const removeLocation = (id: string) => {
    setLocations(prev => prev.filter(l => l.id !== id));
  };

  const clearUnpinnedLocations = () => {
    setLocations(prev => prev.filter(l => l.isPinned));
  };

  const togglePin = (id: string) => {
    setLocations(prev => prev.map(loc => 
      loc.id === id ? { ...loc, isPinned: !loc.isPinned } : loc
    ));
  };

  const handleTimeShift = (direction: 1 | -1) => {
    setIsPaused(true); // Auto-pause when manually shifting
    const step = TIME_STEPS[timeStepIndex];
    
    // If we're already animating, start from the intended target to allow stacking
    const baseTime = (timeAnimationRef.current && targetTimeRef.current) 
      ? targetTimeRef.current 
      : timeState.current;
      
    const targetTime = step.fn(baseTime, step.amount * direction);
    targetTimeRef.current = targetTime;
    
    if (timeAnimationRef.current) {
      timeAnimationRef.current.stop();
    }

    const startMs = timeState.current.getTime();
    const targetMs = targetTime.getTime();

    timeAnimationRef.current = animate(startMs, targetMs, {
      duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.6,
      ease: [0.22, 1, 0.36, 1], // quintic bezier
      onUpdate: (latest) => {
        setTimeState(prev => ({
          ...prev,
          mode: 'custom',
          current: new Date(latest)
        }));
      },
      onComplete: () => {
        timeAnimationRef.current = null;
        targetTimeRef.current = null;
      }
    });
  };

  const changeStep = (direction: 1 | -1) => {
    const newIndex = timeStepIndex + direction;
    if (newIndex >= 0 && newIndex < TIME_STEPS.length) {
      setTimeStepIndex(newIndex);
    }
  };

  const handleScrubberChange = (newTime: Date) => {
    if (timeAnimationRef.current) {
      timeAnimationRef.current.stop();
      timeAnimationRef.current = null;
    }
    setIsPaused(true); // Auto-pause when scrubbing
    setTimeState(prev => ({
      ...prev,
      mode: 'custom',
      current: newTime
    }));
  };

  const handleCustomDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (timeAnimationRef.current) {
      timeAnimationRef.current.stop();
      timeAnimationRef.current = null;
    }
    setIsPaused(true); // Auto-pause when picking a date
    const newDate = new Date(e.target.value);
    if (!isNaN(newDate.getTime())) {
      setTimeState(prev => ({
        ...prev,
        mode: 'custom',
        current: newDate
      }));
    }
  };

  const resetToLive = () => {
    if (timeAnimationRef.current) {
      timeAnimationRef.current.stop();
      timeAnimationRef.current = null;
    }
    setTimeState(prev => ({
      ...prev,
      mode: 'live',
      current: new Date()
    }));
    setIsPaused(false);
  };

  const formatLocationTime = (loc: SavedLocation, baseTime: Date, fmt: string) => {
    const time = loc.timezone ? baseTime : new Date(baseTime.getTime() + loc.lngOffset * 3600000);
    return formatInTimeZone(time, loc.timezone || 'UTC', fmt, { locale: dateLocale });
  };

  const delta = Math.round((timeState.current.getTime() - realTime.getTime()) / 60000);
  const isLive = timeState.mode === 'live' && !isPaused;
  const direction = delta > 0 ? t('Future') : t('Past');
  const hours = Math.floor(Math.abs(delta) / 60);
  const mins = Math.abs(delta) % 60;
  const offset = [hours && `${hours}h`, mins && `${mins}m`].filter(Boolean).join(' ');
  const status = isLive ? 'live' : delta ? (delta > 0 ? 'future' : 'past') : isPaused ? 'paused' : 'custom';

  return (
    <div className={`clock-app flex flex-col h-[100dvh] overflow-hidden relative ${inAndroidApp ? '' : 'titlebar-offset'}`}>
      {!inAndroidApp && <NewsTicker />}

      <header className="clock-header">
        <div className="clock-brand">
          <div className="flex items-center gap-1">
            <AnimatedLogo className="size-9 md:size-12" />
            <button type="button" className="cm-button cm-icon md:hidden" onClick={() => setShowAbout(true)}
              title={t('About & Changelog')} aria-label={t('About ChronoMap')}>
              <Info size={16} />
            </button>
          </div>
          <div className="clock-wordmark sr-only md:not-sr-only">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight leading-tight">ChronoMap</h1>
              <span className="font-mono text-[10px] text-primary">v{version}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{t('World Clock & Time Zone Map')}</p>
          </div>
          <button type="button" className="cm-button list-switch md:hidden" aria-expanded={isMobileListOpen}
            aria-controls="locations" onClick={() => setIsMobileListOpen(!isMobileListOpen)}>
            {isMobileListOpen ? <MapIcon size={15} /> : <List size={15} />}
            {isMobileListOpen ? t('Map') : t('List')}
          </button>
        </div>

        <div className="clock-readout" data-status={status}>
          <div className="clock-status cm-label">
            {isLive ? <><span className="live-dot" />{t('LIVE')}</> : (
              <>
                {isPaused ? <Pause size={10} fill="currentColor" /> : <History size={12} />}
                {delta ? (
                  <span title={direction}>{delta > 0 ? '+' : '−'}{offset}<span className="hidden md:inline"> · {direction}</span></span>
                ) : isPaused ? t('Paused') : t('Custom time')}
              </>
            )}
          </div>
          <time className="clock-time" dateTime={timeState.current.toISOString()}>
            {formattedTime.slice(0, 5)}<span>{formattedTime.slice(5)}</span>
          </time>
          <div className="clock-date">{formattedDate}</div>
        </div>

        <div className="clock-actions">
          <div className="local-clock">
            <div className="cm-label flex items-center justify-end gap-1.5">
              <Clock size={12} />{t('Local Time')}
            </div>
            <time className="font-mono tabular-nums">{format(realTime, 'HH:mm:ss')}</time>
          </div>
          <div className="header-buttons cm-toolbar">
            <button type="button" onClick={() => setShowAbout(true)} className="cm-button cm-icon hidden md:flex"
              title={t('About & Changelog')} aria-label={t('About ChronoMap')}>
              <Info size={16} />
            </button>
            <button type="button" onClick={handleShareView} className="cm-button cm-icon"
              title={shareCopied ? t('Link copied') : t('Copy a link to this view')}
              aria-label={shareCopied ? t('Link copied') : t('Share this view')}>
              {shareCopied ? <Check size={16} className="text-emerald-300" /> : <Link2 size={16} />}
            </button>
            <Reminders />
          </div>
          <button type="button" onClick={() => setShowDiscordGen(true)}
            aria-label={t('Share Timestamp')} title={t('Share Timestamp')}
            className="cm-button cm-primary share-timestamp hidden md:flex">
            <Share2 size={15} />
            <span>{t('Share Timestamp')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative overflow-hidden flex flex-col md:flex-row">
        
        {/* Mobile-only Search Header */}
        <div className="mobile-search md:hidden px-3 py-2 border-b border-border bg-card z-20">
          <LocationSearch onSelectCity={handleCitySelect} />
        </div>
        
        {/* Main content wrapper */}
        <div className="flex-1 relative flex overflow-hidden">
          {/* Sidebar */}
          <div id="locations" data-open={isMobileListOpen} className={`location-panel absolute md:relative z-10 h-full w-full md:w-72 lg:w-80 flex flex-col pointer-events-none md:pointer-events-auto md:border-r border-border transition-transform duration-300 ease-in-out ${isMobileListOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
            
            {/* Desktop-only Search Header */}
            <div className="hidden md:block relative z-50 p-4 border-b border-white/10 pointer-events-auto">
              <LocationSearch onSelectCity={handleCitySelect} />
              
              <div className="flex items-center justify-between mt-3 px-1">
                <span className="cm-label text-[10px]">
                  {locations.length} {locations.length === 1 ? t('Location') : t('Locations')}
                </span>
                {locations.some(l => !l.isPinned) && (
                  <button 
                    onClick={clearUnpinnedLocations} 
                    className="text-[10px] text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors px-1.5 py-0.5 rounded hover:bg-red-400/10"
                  >
                    <Trash2 size={10} /> {t('Clear unpinned')}
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3 custom-scrollbar pointer-events-auto">
              {locations.length === 0 && (
                <SuggestedCities minute={Math.floor(timeState.current.getTime() / 60000)} onSelect={handleCitySelect} />
              )}

              {locations.map(loc => (
                <div key={loc.id} className="location-card group" data-pinned={loc.isPinned}>
                    <div className={`location-options absolute top-2 right-2 flex items-center gap-1 transition-opacity rounded-lg p-0.5 ${loc.isPinned ? 'opacity-100' : 'opacity-100 md:opacity-0 group-hover:opacity-100'}`}>
                      <button 
                        onClick={() => togglePin(loc.id)}
                        className={`p-1.5 rounded-md transition-all ${loc.isPinned ? 'text-primary hover:text-ice bg-primary/10' : 'text-muted-foreground hover:text-zinc-300 hover:bg-zinc-700/50'}`}
                        title={loc.isPinned ? t('Unpin Location') : t('Pin Location')}
                        aria-label={loc.isPinned ? t('Unpin Location') : t('Pin Location')}
                      >
                        <Pin className={`w-3.5 h-3.5 ${loc.isPinned ? 'fill-current' : ''}`} />
                      </button>
                      <div className="w-[1px] h-4 bg-zinc-700/50 mx-0.5"></div>
                      <button 
                        onClick={() => removeLocation(loc.id)}
                        className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-400/10 rounded-md transition-all"
                        title={t('Remove Location')}
                        aria-label={t('Remove Location')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    
                    <div className="flex items-center justify-between mb-1 pr-16">
                      <span className="cm-label text-[10px] text-primary truncate">
                        {loc.timezone ? localizePlace(loc.timezone.split('/').pop()!.replace(/_/g, ' ')) : `GMT${loc.lngOffset >= 0 ? '+' : ''}${Math.round(loc.lngOffset)}`}
                      </span>
                    </div>
                    
                    <h2 className="pr-14"><button className="block max-w-full truncate text-left font-medium text-zinc-200 hover:text-white text-sm" title={localizePlace(loc.name)}
                      onClick={() => { setIsMobileListOpen(false); setCenterTarget([loc.lng, loc.lat]); }}>{localizePlace(loc.name)}</button></h2>
                    
                    <div className="flex items-end gap-2 mt-2">
                      <div className="text-2xl font-mono font-medium text-foreground tabular-nums leading-none">
                        {formatLocationTime(loc, timeState.current, 'HH:mm')}
                      </div>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-1 font-medium uppercase tracking-wide">
                      {formatLocationTime(loc, timeState.current, isES ? 'd MMM yyyy' : 'MMM d, yyyy')}
                    </div>
                </div>
              ))}
            </div>
          </div>

          <div className="map-frame absolute inset-0 md:relative flex-1 bg-black z-0">
            <Suspense fallback={<div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs font-mono tracking-wider">{isES ? 'Cargando mapa…' : 'Loading map…'}</div>}>
              <MapChart
                currentTime={timeState.current}
                onMapClick={handleMapClick}
                locations={locations}
                centerTarget={centerTarget}
                onCenterComplete={handleCenterComplete}
                initialView={initialMapView}
                onViewChange={handleMapViewChange}
              />
            </Suspense>
          </div>
        </div>
      </main>

      <footer className="time-bar">
        <TimeScrubber
          time={timeState.current}
          onChange={handleScrubberChange}
          onInteractionStart={() => setIsScrubbing(true)}
          onInteractionEnd={() => setIsScrubbing(false)}
        />

        <div className="clock-controls">
          <div className="cm-toolbar time-steps hidden md:flex">
            <button type="button" className="cm-button cm-icon" onClick={() => handleTimeShift(-1)}
              title={t('Step Back in Time')} aria-label={t('Step Back in Time')}>
              <ChevronLeft size={17} />
            </button>
            <span className="step-label">{t(TIME_STEPS[timeStepIndex].label)}</span>
            <div className="step-arrows">
              <button type="button" onClick={() => changeStep(1)}
                disabled={timeStepIndex >= TIME_STEPS.length - 1}
                title={t('Increase time step')} aria-label={t('Increase time step')}>
                <ChevronUp size={14} />
              </button>
              <button type="button" onClick={() => changeStep(-1)}
                disabled={timeStepIndex <= 0}
                title={t('Decrease time step')} aria-label={t('Decrease time step')}>
                <ChevronDown size={14} />
              </button>
            </div>
            <button type="button" className="cm-button cm-icon" onClick={() => handleTimeShift(1)}
              title={t('Step Forward in Time')} aria-label={t('Step Forward in Time')}>
              <ChevronRight size={17} />
            </button>
          </div>

          <div className="cm-toolbar time-playback">
            <button type="button" className="cm-button cm-primary play-toggle"
              aria-label={isPaused ? t('Resume') : t('Pause')} title={isPaused ? t('Resume') : t('Pause')}
              onClick={() => setIsPaused(!isPaused)}>
              {isPaused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
              <span>{isPaused ? t('Resume') : t('Pause')}</span>
            </button>
            <input type="datetime-local" className="date-picker" aria-label={t('Set Date and Time')}
              value={format(timeState.current, "yyyy-MM-dd'T'HH:mm")} onChange={handleCustomDateChange} />
            <button type="button" className="cm-button live-toggle" onClick={resetToLive}
              disabled={isLive} aria-label={`${t('Live')} · ${t('Back to Present')}`} title={t('Back to Present')}>
              <RotateCcw size={16} />
              <span>{t('Live')}</span>
            </button>
            <div className="md:hidden"><SiteMenu /></div>
          </div>

          <div className="hidden md:flex justify-end items-center gap-2">
            <LangSwitch />
            <SiteMenu />
          </div>
        </div>
      </footer>

      {showDiscordGen && <DiscordGenerator targetDate={timeState.current} onClose={() => setShowDiscordGen(false)} />}
      {showAbout && (
        <Suspense fallback={null}>
          <AboutModal onClose={() => setShowAbout(false)} />
        </Suspense>
      )}
    </div>
  );
};

export default App;
