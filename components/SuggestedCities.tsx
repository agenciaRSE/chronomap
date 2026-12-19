import React from 'react';
import { CityDial } from './CityDial';
import { Plus } from 'lucide-react';
import { formatInTimeZone } from 'date-fns-tz';
import { MAJOR_CITIES } from '../constants';
import type { City } from '../types';
import { localizePlace } from '../src/lib/placeNames';
import { t } from '../src/lib/i18n';

const names = ['New York', 'London', 'Madrid', 'Dubai', 'Tokyo', 'Sydney'];
const cities = names.map(name => MAJOR_CITIES.find(city => city.name === name)!);

type Props = { minute: number; onSelect: (city: City) => void };

export const SuggestedCities = React.memo(function SuggestedCities({ minute, onSelect }: Props) {
  const date = new Date(minute * 60000);
  return (
    <section className="suggested-cities flex flex-col h-full">
      <h3 className="text-sm font-medium text-slate-100">{t('Add a city')}</h3>
      <p className="text-xs leading-relaxed text-zinc-400 mt-1 mb-5">{t('Search for a city or click on the map to compare times.')}</p>
      <h4 className="text-[10px] tracking-[.15em] uppercase font-mono text-zinc-400 mb-1">{t('Suggested cities')}</h4>
      {cities.map(city => {
        const [clock, offset] = formatInTimeZone(date, city.timezone, 'HH:mm xxx').split(' ');
        return (
          <button key={city.name} onClick={() => onSelect(city)}
            className="group w-full flex gap-3 items-center px-1 border-b border-white/8 hover:bg-white/5 transition-colors text-left">
            <CityDial clock={clock} />
            <span className="flex-1 text-[14px] font-medium">
              {localizePlace(city.name)}
              <span className="block font-mono text-[10px] text-slate-400">UTC{offset.slice(0, 3)}</span>
            </span>
            <span className="font-mono text-base tabular-nums">{clock}</span>
            <Plus size={16} className="text-slate-500 group-hover:text-white" />
          </button>
        );
      })}
    </section>
  );
});
