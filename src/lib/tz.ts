import { isES } from './i18n';

// Shared IANA-timezone helpers (Intl only, no tz lib). Used by the comparator
// and meeting-planner islands; covered by test/tz.test.ts.

export function part(d: Date, tz: string, opts: Intl.DateTimeFormatOptions, type: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }).formatToParts(d).find((p) => p.type === type)?.value ?? '';
}

export function fmt(d: Date, tz: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }).format(d);
}

// Minutes east of UTC for `tz` at instant `d` (handles DST + half-hour offsets).
export function offsetMin(d: Date, tz: string): number {
  const s = part(d, tz, { timeZoneName: 'shortOffset' }, 'timeZoneName'); // GMT+9, GMT, GMT-3:30
  const m = s.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}

// HH:mm (24h) of an instant in a zone — the value shape an <input type="time"> wants.
export const hm24 = (d: Date, tz: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(d);

// Calendar Y/M/D (mo is 1-based) of an instant as seen in a zone.
export function ymdInTz(d: Date, tz: string): { y: number; mo: number; d: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value);
  return { y: g('year'), mo: g('month'), d: g('day') };
}

// Local hour 0-23 of an instant in a zone.
export const hourInTz = (d: Date, tz: string): number =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(d)) % 24;

// Display labels use the page language. Numeric offsets and calendar maths above stay locale independent.
export const timeLabel = (d: Date, tz: string): string =>
  isES ? hm24(d, tz) : new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d);

// "Mon, Jul 6" style local date in a zone.
export const dayLabel = (d: Date, tz: string): string =>
  new Intl.DateTimeFormat(isES ? 'es-ES' : 'en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(d);

// Resolve a wall-clock time in `tz` (mo is 1-based) to a real UTC instant. Two passes:
// the offset at the wall time read as UTC can be on the wrong side of a DST change
// that happens within the zone's offset of it. A time skipped or repeated by the
// change itself resolves to one of its valid readings.
export function wallToUtc(y: number, mo: number, d: number, hh: number, mm: number, tz: string): Date {
  const asUTC = Date.UTC(y, mo - 1, d, hh, mm);
  const guess = new Date(asUTC - offsetMin(new Date(asUTC), tz) * 60000);
  return new Date(asUTC - offsetMin(guess, tz) * 60000);
}

// Calendar days between the same instant seen from two zones (+1 = `to` is on the next day).
export function dayDelta(d: Date, from: string, to: string): number {
  const a = ymdInTz(d, from), b = ymdInTz(d, to);
  return Math.round((Date.UTC(b.y, b.mo - 1, b.d) - Date.UTC(a.y, a.mo - 1, a.d)) / 86400000);
}

// "UTC+5:30" / "UTC−4" from minutes east of UTC.
export function utcLabel(min: number): string {
  const a = Math.abs(min);
  return `UTC${min < 0 ? '−' : '+'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
}
