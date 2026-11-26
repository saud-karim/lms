/** Africa/Cairo calendar helpers. Storage is UTC; business days/months are Cairo wall time. */
const TZ = 'Africa/Cairo';
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short',
});
const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export interface CairoParts { year: number; month: number; day: number; hour: number; minute: number; second: number; weekday: number }

export function cairoParts(d: Date): CairoParts {
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
  return {
    year: Number(p.year), month: Number(p.month), day: Number(p.day),
    hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second), weekday: WEEKDAYS[p.weekday] ?? 0,
  };
}

function offsetMs(d: Date): number {
  const p = cairoParts(d);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallAsUtc - (d.getTime() - d.getUTCMilliseconds());
}

/** UTC instant of a Cairo wall-clock time (month is 1-12). */
export function cairoWallToUtc(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  return new Date(guess - offsetMs(new Date(guess)));
}

export function startOfCairoDay(d: Date): Date {
  const p = cairoParts(d);
  return cairoWallToUtc(p.year, p.month, p.day);
}

export function startOfCairoMonth(d: Date, monthsBack = 0): Date {
  const p = cairoParts(d);
  let y = p.year;
  let m = p.month - monthsBack;
  while (m < 1) { m += 12; y -= 1; }
  return cairoWallToUtc(y, m, 1);
}

export function cairoMonthKey(d: Date): string {
  const p = cairoParts(d);
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
}

/** Date-only value (UTC midnight of the Cairo calendar day), for @db.Date columns. */
export function cairoDateOnly(d: Date): Date {
  const p = cairoParts(d);
  return new Date(Date.UTC(p.year, p.month - 1, p.day));
}

export function cairoHM(d: Date): string {
  const p = cairoParts(d);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

export const DAY_MS = 86_400_000;
