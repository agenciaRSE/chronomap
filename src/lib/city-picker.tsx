import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import citiesData from '../cities.json';
import { fold, localizeRecord, localizePlace } from './placeNames';

// Shared city search-picker used by the flight and jet-lag tool islands.
type City = { slug: string; name: string; country: string; tz: string; alt?: string };
export const CITIES: City[] = (citiesData as City[]).map((c) => localizeRecord(c, ['name', 'country']));
export type Endpoint = { name: string; tz: string; slug?: string };

export const cityByTz = (tz: string) => CITIES.find((c) => c.tz === tz);
export const cityLabel = (tz: string) => cityByTz(tz)?.name ?? localizePlace(tz.split('/').pop()!.replace(/_/g, ' '));

export const CityPicker: React.FC<{ value: Endpoint; onChange: (e: Endpoint) => void; label: string; options?: City[] }> = ({ value, onChange, label, options }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const results = useMemo(
    () => {
      const q = fold(query.trim());
      if (!q) return options ? options.slice(0, 6) : [];
      return (options ?? CITIES).filter((c) => fold(`${c.name} ${c.country} ${c.alt ?? ''}`).includes(q)).slice(0, 6);
    },
    [query, options]
  );
  return (
    <div className="relative min-w-0"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
      <span className="cm-label block mb-1.5">{label}</span>
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={open ? query : value.name}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => { setQuery(''); setOpen(true); }}
          aria-label={label}
          className="cm-field w-full pl-9 pr-3 py-2.5 text-sm"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute z-20 mt-1 w-full cm-popover p-1 max-h-60 overflow-y-auto">
          {results.map((c) => (
            <button
              key={c.slug}
              onMouseDown={event => event.preventDefault()}
              onClick={() => { onChange({ name: c.name, tz: c.tz, slug: c.slug }); setOpen(false); }}
              className="block w-full text-left px-4 py-2 text-sm text-zinc-300 rounded-lg hover:bg-secondary hover:text-white transition-colors"
            >
              {c.name}<span className="text-zinc-600"> · {c.country}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
