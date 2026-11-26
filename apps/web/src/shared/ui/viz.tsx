import type { ReactNode } from 'react';
import { formatNumber } from '@/shared/lib/money';

/* Bars, rings and segments carry the classes .gx / .gy / .rg so the entrance animation fills them. */

export const RING_ON_DARK = ['var(--saffron)', 'rgba(255,255,255,.2)'] as const;
export const RING_ON_LIGHT = ['var(--ink)', 'rgba(16,19,31,.14)'] as const;

export function RingSvg({ pct, color, track, size = 170 }: { pct: number; color: string; track: string; size?: number }) {
  const r = size / 2 - 12, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={12} />
      <circle className="rg" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={12} strokeLinecap="round"
        strokeDasharray={c.toFixed(1)} strokeDashoffset={off.toFixed(1)} style={{ ['--c' as string]: c.toFixed(1) }} />
    </svg>
  );
}

/** Ring with a centred figure, as used in hero side slots. */
export function Ring({ pct, top, bottom, onDark }: { pct: number; top?: ReactNode; bottom?: string; onDark?: boolean }) {
  const [color, track] = onDark ? RING_ON_DARK : RING_ON_LIGHT;
  const t = top ?? `${pct}%`;
  return (
    <div className="ring-m" role="img" aria-label={`${bottom ?? ''} ${typeof t === 'string' ? t : pct + '%'}`}>
      <RingSvg pct={pct} color={color} track={track} size={132} />
      <div className="c" aria-hidden><b>{t}</b>{bottom && <span>{bottom}</span>}</div>
    </div>
  );
}

/** Vertical month bars (dashboard revenue). Heights are px of a 58px track. */
export function MonthBars({ items, label }: { items: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...items.map((m) => m.value));
  return (
    <div className="bars" role="img" aria-label={label}>
      {items.map((m, i) => (
        <div key={m.label} className={'bar' + (i === items.length - 1 ? ' cur' : '')}>
          <i className="gy" style={{ height: Math.round((m.value / max) * 58), ['--i' as string]: i }} />
          <span>{m.label.slice(0, 3)}</span>
        </div>
      ))}
    </div>
  );
}

export function Sparkline({ values, className = 'rev-spark' }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values), min = Math.min(...values), span = max - min || 1;
  const step = 60 / (values.length - 1);
  const pts = values.map((v, i) => [62 - i * step, 25 - Math.round(((v - min) / span) * 21)] as const);
  const last = pts[pts.length - 1]!;
  return (
    <svg className={className} viewBox="0 0 66 28" aria-hidden>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={3} fill="currentColor" />
    </svg>
  );
}

/** Horizontal labelled bar rows (revenue by centre). */
export function HBars({ items, format = formatNumber }: { items: { label: string; value: number }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...items.map((x) => x.value));
  return (
    <>
      {items.map((c, i) => (
        <div key={c.label} className="hbar">
          <span>{c.label}</span>
          <span className="tr"><i className="gx" style={{ width: `${Math.round((c.value / max) * 100)}%`, ['--i' as string]: i }} /></span>
          <span className="v">{format(c.value)}</span>
        </div>
      ))}
    </>
  );
}

/** Stacked share bar + legend (payment methods). */
export function StackBar({ items, label }: { items: { label: string; value: number; color: string }[]; label: string }) {
  const tot = items.reduce((a, x) => a + x.value, 0) || 1;
  return (
    <>
      <div className="stack-bar" role="img" aria-label={label}>
        {items.map((m, i) => <i key={m.label} className="gx" style={{ width: `${((m.value / tot) * 100).toFixed(1)}%`, background: m.color, ['--i' as string]: i }} />)}
      </div>
      <div className="leg">
        {items.map((m) => (
          <div key={m.label} className="li"><i style={{ background: m.color }} /><span>{m.label}</span><b>{formatNumber(m.value)}</b><span className="p">{Math.round((m.value / tot) * 100)}%</span></div>
        ))}
      </div>
    </>
  );
}

/** Students segment bar: clickable proportional segments + legend; both act as filters. */
export type Segment<T extends string> = { key: T; label: string; count: number; color: string };
export function SegmentBar<T extends string>({ segments, active, onPick }: { segments: Segment<T>[]; active: string; onPick: (k: T) => void }) {
  const on = segments.some((s) => s.key === active);
  return (
    <div className="segbar" data-on={on ? '' : undefined}>
      <div className="sb-track" aria-hidden>
        {segments.map((s, i) => (
          <button key={s.key} type="button" tabIndex={-1} className="gx" aria-pressed={active === s.key} title={`${s.label}، ${formatNumber(s.count)}`}
            onClick={() => onPick(s.key)} style={{ flex: `${Math.max(s.count, 1)} 1 0`, background: s.color, ['--i' as string]: i }} />
        ))}
      </div>
    </div>
  );
}
export function SegmentLegend<T extends string>({ segments, active, onPick, total }: { segments: Segment<T>[]; active: string; onPick: (k: T) => void; total: number }) {
  return (
    <div className="seg-leg" role="group" aria-label="فلتر الطلاب حسب الحالة">
      {segments.map((s) => {
        const p = (s.count / Math.max(1, total)) * 100;
        return (
          <button key={s.key} type="button" aria-pressed={active === s.key} onClick={() => onPick(s.key)}>
            <i style={{ background: s.color }} aria-hidden />
            <span><b>{formatNumber(s.count)}</b> {s.label}<span className="pc" style={{ display: 'block' }}>{p < 10 ? p.toFixed(1) : Math.round(p)}% من الطلاب</span></span>
          </button>
        );
      })}
    </div>
  );
}

/** Score distribution histogram (exam hero side). */
export function Hist({ title, avg, dist, onClick }: { title: string; avg: number; dist: number[]; onClick?: () => void }) {
  const mx = Math.max(1, ...dist), cols = ['var(--coral)', 'var(--saffron)', 'var(--mint)', 'var(--mint)', 'var(--mint)'], lb = ['‹50', '50', '65', '75', '85+'];
  return (
    <button type="button" className="hist" onClick={onClick} aria-label={`توزيع درجات ${title}، المتوسط ${avg}%، افتح النتيجة`}>
      <span className="ht"><span>{title.replace(/^امتحان\s*/, '')}</span><span>متوسط {avg}%</span></span>
      <span className="hb" aria-hidden>{dist.map((v, i) => <span key={i}><i className="gy" style={{ height: `${Math.max(6, Math.round((v / mx) * 100))}%`, background: cols[i], ['--i' as string]: i }} /></span>)}</span>
      <span className="hl" aria-hidden>{lb.map((x) => <span key={x}>{x}</span>)}</span>
    </button>
  );
}

/** Mini progress bar with % label (tables). */
export function MiniBar({ value, color, i = 0, width }: { value: number; color: string; i?: number; width?: number }) {
  return (
    <span className="minibar">
      <span className="tr" style={width ? { width } : undefined}><i className="gx" style={{ width: `${value}%`, background: color, ['--i' as string]: i }} /></span>
      <span>{value}%</span>
    </span>
  );
}
