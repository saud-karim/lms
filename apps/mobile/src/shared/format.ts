/** Latin digits everywhere (product decision), Arabic words. */
const int = (n: number) => Math.round(n).toLocaleString('en-US');

/** Integer piastres → "1,250 ج" (drops .00). */
export function egp(piastres: number): string {
  const pounds = piastres / 100;
  const s = Number.isInteger(pounds) ? int(pounds) : pounds.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${s} ج`;
}

export const num = int;
export const pct = (n: number) => `${int(n)}%`;

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const pad = (n: number) => String(n).padStart(2, '0');

export function time(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'ص' : 'م'}`;
}
export function date(iso: string): string {
  const d = new Date(iso);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export const dateTime = (iso: string) => `${date(iso)} · ${time(iso)}`;

export function duration(sec: number | null | undefined): string {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${pad(m % 60)} ساعة` : `${m} دقيقة`;
}

export function relative(iso: string, now = Date.now()): string {
  const diff = Math.round((now - new Date(iso).getTime()) / 60000);
  if (diff < 1) return 'دلوقتي';
  if (diff < 60) return `من ${diff} دقيقة`;
  if (diff < 1440) return `من ${Math.floor(diff / 60)} ساعة`;
  return date(iso);
}
