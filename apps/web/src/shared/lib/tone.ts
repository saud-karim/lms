export type Tone = 'royal' | 'night' | 'mint' | 'saffron' | 'coral';
const BY_HEX: Record<string, Tone> = { '#2238C9': 'royal', '#141A33': 'night', '#17A884': 'mint', '#F4B73F': 'saffron', '#E8553A': 'coral' };
export const toneFromColor = (hex: string): Tone => BY_HEX[hex.toUpperCase()] ?? 'royal';
export const isDarkTone = (t: Tone) => t === 'royal' || t === 'night';
export const TONE_TEXT: Record<Tone, string> = { royal: '#fff', night: 'var(--on-night)', mint: 'var(--ink)', saffron: 'var(--ink)', coral: 'var(--ink)' };
export const scoreColor = (v: number) => (v >= 80 ? 'var(--mint)' : v >= 65 ? 'var(--saffron)' : 'var(--coral)');
