/** Money arrives from the API as integer piastres (1 جنيه = 100). Display uses Latin digits. */
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** 21240000 → "212,400" (whole pounds; fractions kept only when present). */
export function poundsFromPiastres(piastres: number): string {
  if (!Number.isFinite(piastres)) return '0';
  return nf.format(Math.round(piastres) / 100);
}

/** 21240000 → "212,400 ج"; negative values keep a real minus sign: "−4,851 ج". */
export function formatMoney(piastres: number): string {
  const s = poundsFromPiastres(Math.abs(piastres));
  return (piastres < 0 ? '−' : '') + s + ' ج';
}

/** Parse a user-typed amount in pounds ("450", "1,250.5", "٤٥٠") into piastres. Returns null when invalid. */
export function parsePounds(input: string): number | null {
  const latin = input.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(latin)) return null;
  return Math.round(parseFloat(latin) * 100);
}

export function formatNumber(n: number): string {
  return Number(n).toLocaleString('en-US');
}

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const AR_MONTHS_SHORT = ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'];
/** "2026-11" → "نوفمبر" (or short "نوف"). Leaves any other label untouched. */
export function monthLabel(m: string, short = false): string {
  const match = /^(\d{4})-(\d{1,2})$/.exec(m);
  if (!match) return m;
  const i = Number(match[2]) - 1;
  return (short ? AR_MONTHS_SHORT : AR_MONTHS)[i] ?? m;
}
