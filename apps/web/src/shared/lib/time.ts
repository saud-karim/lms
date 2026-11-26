const TZ = 'Africa/Cairo';

/** seconds → "mm:ss" (or "h:mm:ss" past an hour). */
export function clock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n: number) => (n < 10 ? '0' : '') + n;
  return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
}
export const pad2 = (n: number) => (n < 10 ? '0' : '') + n;

const dayFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const shortFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: TZ, day: 'numeric', month: 'long' });

export const fmtDay = (iso: string) => dayFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso)).replace(' م', 'م').replace(' ص', 'ص');
export const fmtShort = (iso: string) => shortFmt.format(new Date(iso));
export const fmtDayTime = (iso: string) => `${fmtDay(iso)}، ${fmtTime(iso)}`;

const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
/** Whole calendar days (Africa/Cairo) from `now` to `iso`: 0 = same day, 1 = tomorrow, -1 = yesterday. */
export function calendarDaysFrom(iso: string, now: Date = new Date()): number {
  const day = (d: Date) => Date.parse(keyFmt.format(d) + 'T00:00:00Z');
  return Math.round((day(new Date(iso)) - day(now)) / 86_400_000);
}

export function initials(name: string): string {
  const p = name.replace(/^(أ\/|م\/)\s*/, '').split(' ');
  return (p[0]?.charAt(0) ?? '') + (p[1]?.charAt(0) ?? '');
}

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
