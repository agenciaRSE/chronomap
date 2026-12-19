import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, GripHorizontal, Pause, Play, RefreshCw } from 'lucide-react';
import type { NewsItem } from '../lib/commonsFeed';
import { isES } from '../src/lib/i18n';

const COMMONS_URL = 'https://commons.now';
const newsLabel = isES ? 'Noticias de The Commons' : 'The Commons news';
const retryLabel = isES ? 'Reintentar' : 'Retry';

export const NewsTicker: React.FC = React.memo(() => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [paused, setPaused] = useState(false);
  const pauseLabel = paused
    ? (isES ? 'Reanudar titulares' : 'Resume headlines')
    : (isES ? 'Pausar titulares' : 'Pause headlines');

  const fetchNews = async () => {
    setLoading(true);
    setError(false);
    try {
      const response = await fetch('/api/news');
      if (!response.ok) throw new Error();
      const data = await response.json();
      // The public feed can contain malformed items or unsafe URL schemes.
      const items = Array.isArray(data) ? data.filter(item =>
        typeof item?.title === 'string' && item.title.trim() &&
        typeof item.source === 'string' && typeof item.url === 'string' && /^https?:\/\//i.test(item.url)
      ) : [];
      if (!items.length) throw new Error();
      setNews(items);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <aside aria-label={newsLabel} className="app-drag titlebar-strip fixed inset-x-0 top-0 z-40 flex items-center overflow-hidden border-b border-border bg-card text-muted-foreground">
      {/* Keep the clickable viewport stationary inside the PWA's draggable title bar. */}
      <div className="titlebar-safe-area h-full flex items-center overflow-hidden">
        <a
          href={COMMONS_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={newsLabel}
          title={newsLabel}
          className="app-no-drag flex h-full shrink-0 items-center gap-2.5 border-r border-border bg-primary/5 px-3.5 text-primary hover:bg-primary/10 hover:text-white focus-visible:-outline-offset-4 transition-colors"
        >
          <Globe aria-hidden="true" className={`size-4 ${loading ? 'motion-safe:animate-spin' : ''}`} />
          <span className="hidden sm:inline font-mono text-[10px] font-semibold uppercase tracking-[.14em] whitespace-nowrap">
            The Commons
          </span>
        </a>

        {error || !news.length ? (
          <div className="app-no-drag flex min-w-0 flex-1 items-center gap-2 pl-3 sm:pl-5 text-xs">
            <span role="status" className="truncate">
              {error
                ? (isES ? 'Noticias no disponibles' : 'News unavailable')
                : (isES ? 'Cargando titulares…' : 'Loading headlines…')}
            </span>
            {error && (
              <button
                onClick={fetchNews}
                aria-label={retryLabel}
                title={retryLabel}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-primary hover:bg-primary/10 hover:text-white transition-colors"
              >
                <RefreshCw aria-hidden="true" className="size-3.5" />
                <span className="hidden sm:inline">{retryLabel}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              className="app-no-drag no-scrollbar h-full min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto"
              onBlur={e => {
                if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.scrollLeft = 0;
              }}
            >
              <div
                className="animate-marquee has-focus-visible:animate-none! flex h-full w-max whitespace-nowrap"
                style={{ animationPlayState: paused ? 'paused' : undefined }}
              >
                {/* The second pass closes the loop but should not double the tab stops. */}
                {[false, true].map(copy => (
                  <div key={String(copy)} aria-hidden={copy} className={copy ? 'flex motion-reduce:hidden' : 'flex'}>
                    {news.map((item, index) => (
                      <a
                        key={`${item.url}-${index}`}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={copy ? -1 : undefined}
                        className="flex items-center gap-3 border-r border-white/10 px-4 sm:px-6 text-xs text-foreground/85 hover:bg-white/5 hover:text-white focus-visible:-outline-offset-4 transition-colors"
                      >
                        <span>{item.title}</span>
                        <span className="font-mono text-[10px] uppercase tracking-wide text-primary">{item.source}</span>
                        <ExternalLink aria-hidden="true" className="size-3 text-muted-foreground" />
                      </a>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <button
              onClick={() => setPaused(p => !p)}
              aria-label={pauseLabel}
              title={pauseLabel}
              className="app-no-drag grid h-full w-10 shrink-0 place-items-center border-l border-border hover:bg-primary/10 hover:text-primary focus-visible:-outline-offset-4 transition-colors motion-reduce:hidden"
            >
              {paused ? <Play aria-hidden="true" className="size-3.5 text-primary" /> : <Pause aria-hidden="true" className="size-3.5" />}
            </button>
          </>
        )}

        <div
          className="wco-only h-full w-12 shrink-0 items-center justify-center border-l border-border"
          title={isES ? 'Arrastra para mover la ventana' : 'Drag to move the window'}
          aria-hidden="true"
        >
          <GripHorizontal className="size-4" />
        </div>
      </div>
    </aside>
  );
});
