
import React, { useState, useRef, useEffect } from 'react';
import { Search, MapPin, X } from 'lucide-react';
import { MAJOR_CITIES } from '../constants';
import { City } from '../types';
import { t } from '../src/lib/i18n';
import { fold, localizePlace } from '../src/lib/placeNames';

interface LocationSearchProps {
  onSelectCity: (city: City) => void;
}

export const LocationSearch: React.FC<LocationSearchProps> = ({ onSelectCity }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const lowerQuery = fold(query.trim());
    const filtered = MAJOR_CITIES.filter(
      city => 
        fold(`${city.name} ${city.country} ${localizePlace(city.name)} ${localizePlace(city.country)}`).includes(lowerQuery)
    );
    const begins = (city: City) => fold(localizePlace(city.name)).startsWith(lowerQuery) || fold(city.name).startsWith(lowerQuery);
    setResults(filtered.sort((a, b) => Number(begins(b)) - Number(begins(a))));
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (city: City) => {
    containerRef.current?.querySelector('input')?.blur();
    onSelectCity(city);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false); }}
      onKeyDown={e => { if (e.key === 'Escape') setIsOpen(false); }}>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-4 w-4 text-muted-foreground" />
        </div>
        <input
          type="text"
          aria-label={t('Search for a city or country...')}
          onKeyDown={e => {
            if (e.key === 'Enter' && isOpen && results.length) {
              handleSelect(results[0]);
            }
          }}
          className="cm-field block w-full pl-10 pr-8 py-2.5 leading-5 sm:text-sm"
          placeholder={t('Search for a city or country...')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
        />
        {query && (
          <button 
            className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-white transition-colors"
            onClick={() => setQuery('')}
            aria-label={t('Clear search')}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && results.length > 0 && (
        <div className="cm-popover absolute z-50 mt-1 w-full max-h-[min(15rem,45dvh)] overflow-auto py-1 text-base sm:text-sm">
          {results.map((city) => (
            <button
              key={`${city.name}-${city.country}`}
              onMouseDown={e => e.preventDefault()}
              onClick={() => handleSelect(city)}
              className="w-full text-left px-4 py-3 hover:bg-secondary focus-visible:bg-secondary focus-visible:-outline-offset-2 flex items-center gap-3 transition-colors border-b border-white/10 last:border-0"
            >
              <div className="p-1.5 bg-secondary rounded-full text-primary">
                <MapPin className="h-3.5 w-3.5" />
              </div>
              <div className="flex flex-col">
                <span className="font-medium text-zinc-200">{localizePlace(city.name)}</span>
                <span className="text-xs text-muted-foreground">{localizePlace(city.country)} • {localizePlace(city.timezone?.split('/').pop()?.replace(/_/g, ' ') ?? '')}</span>
              </div>
            </button>
          ))}
        </div>
      )}
      
      {isOpen && query.trim().length >= 2 && results.length === 0 && (
        <div className="cm-popover absolute z-50 mt-1 w-full py-4 text-center text-sm text-muted-foreground">
          {t('No locations found')}
        </div>
      )}
    </div>
  );
};
