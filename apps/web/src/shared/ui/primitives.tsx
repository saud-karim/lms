import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { formatNumber } from '@/shared/lib/money';
import { initials, reducedMotion } from '@/shared/lib/time';
import type { Tone } from '@/shared/lib/tone';
import { TONE_TEXT } from '@/shared/lib/tone';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

/* ---------------- Button (with done-state morph) ---------------- */
export type ButtonVariant = 'ink' | 'royal' | 'saffron' | 'mint' | 'coral' | 'white' | 'ghost' | 'line';
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant; size?: 'sm'; block?: boolean; icon?: LucideIcon;
  /** When set, the button shows its done state (mint + drawn tick) with this label. */
  doneLabel?: string | null;
};
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = 'ghost', size, block, icon: I, doneLabel, className, children, type = 'button', ...rest }, ref,
) {
  const width = useRef<number | undefined>();
  const inner = useRef<HTMLButtonElement | null>(null);
  if (!doneLabel && inner.current) width.current = inner.current.offsetWidth;
  return (
    <button
      ref={(el) => { inner.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }}
      type={type}
      className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', block && 'btn-block', doneLabel && 'is-done', className)}
      style={doneLabel && width.current ? { minWidth: width.current, ...rest.style } : rest.style}
      aria-live={doneLabel ? 'polite' : undefined}
      {...rest}
    >
      {doneLabel ? (<><Check aria-hidden />{doneLabel}</>) : (<>{I && <I aria-hidden />}{children}</>)}
    </button>
  );
});

/** Flash a done label on a button for `ms`, then return to normal. */
export function useMorph(ms = 1500): [string | null, (label: string, keep?: boolean) => void] {
  const [label, setLabel] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(t.current), []);
  return [label, (l, keep) => { setLabel(l); clearTimeout(t.current); if (!keep) t.current = setTimeout(() => setLabel(null), ms); }];
}

export function IconButton({ label, icon: I, dot, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon; dot?: boolean }) {
  return (
    <button type="button" className={cx('icon-btn', className)} aria-label={label} {...rest}>
      <I aria-hidden />{dot && <span className="dot" />}
    </button>
  );
}

/* ---------------- Chips ---------------- */
export type ChipTone = 'mint' | 'coral' | 'saffron' | 'royal' | 'grey' | 'ink' | 'glass';
export function Chip({ tone = 'grey', icon: I, children, className, style }: { tone?: ChipTone; icon?: LucideIcon; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <span className={cx('chip', `c-${tone}`, className)} style={style}>{I && <I aria-hidden />}{children}</span>;
}

export type ChipOption<T extends string> = { value: T; label: string; count?: number; icon?: LucideIcon };
export function FilterChips<T extends string>({ label, options, value, onChange, className, style }: {
  label: string; options: ChipOption<T>[]; value: T; onChange: (v: T) => void; className?: string; style?: React.CSSProperties;
}) {
  return (
    <div className={cx('chips-scroll', className)} role="group" aria-label={label} style={style}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip-btn" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.icon && <o.icon aria-hidden />}{o.label}{o.count !== undefined && <> <span className="cnt">{formatNumber(o.count)}</span></>}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Count up (once per view entry) ---------------- */
export function CountUp({ value, suffix = '', duration = 1100 }: { value: number; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0));
  const from = useRef(0);
  useEffect(() => {
    if (reducedMotion()) { setShown(value); return; }
    let raf = 0; const start = from.current; const t0 = performance.now() + 120;
    const f = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / duration)), e = 1 - Math.pow(1 - p, 4);
      setShown(Math.round(start + (value - start) * e));
      if (p < 1) raf = requestAnimationFrame(f); else from.current = value;
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <span>{formatNumber(shown)}{suffix}</span>;
}

/* ---------------- Avatar ---------------- */
const AV = ['', 'av-c', 'av-m', 'av-t'];
export function Avatar({ name, i = 0, size = 'sm', className, style }: { name: string; i?: number; size?: 'xs' | 'sm' | 'lg' | 'md'; className?: string; style?: React.CSSProperties }) {
  return <span className={cx('avatar', size !== 'md' && `av-${size}`, AV[i % 4], className)} style={style} aria-hidden>{initials(name)}</span>;
}

/* ---------------- Empty state ---------------- */
export function EmptyState({ icon: I, title, children, actions, panel }: { icon?: LucideIcon; title: string; children?: ReactNode; actions?: ReactNode; panel?: boolean }) {
  return (
    <div className={cx('empty', panel && 'panel')}>
      {I && <span className="e-ic"><I aria-hidden /></span>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div className="e-acts">{actions}</div>}
    </div>
  );
}

/* ---------------- Skeleton ---------------- */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="بنحمّل">
      <div className="sk sk-hero" />
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {[110, 90, 130].map((w) => <span key={w} className="sk" style={{ height: 40, width: w, borderRadius: 999 }} />)}
      </div>
      <div className="list">
        {Array.from({ length: 7 }, (_, i) => <div key={i} className="sk-row"><span className="sk a" /><span className="sk b" /><span className="sk c" /></div>)}
      </div>
    </div>
  );
}

/* ---------------- Section header ---------------- */
export function SecH({ title, sub, action, style }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; style?: React.CSSProperties }) {
  return <div className="sec-h" style={style}><h2>{title}</h2>{sub && <span className="sub">{sub}</span>}{action}</div>;
}
export function LinkBtn({ children, onClick, icon: I, style, className }: { children: ReactNode; onClick?: () => void; icon?: LucideIcon; style?: React.CSSProperties; className?: string }) {
  return <button type="button" className={cx('link-btn', className)} onClick={onClick} style={style}>{I && <I aria-hidden />}{children}</button>;
}

/* ---------------- Element tile + course cover ---------------- */
export type Elem = { s: string; z: number; nm: string; w: string };
export function ElementTile({ e }: { e: Elem }) {
  return <div className="elt" aria-hidden><span className="et"><span className="z">{e.z}</span><span className="w">{e.w}</span></span><span className="s">{e.s}</span><span className="nm">{e.nm}</span></div>;
}
export function CourseCover({ tone, symbol, children }: { tone: Tone; symbol: string; children?: ReactNode }) {
  return (
    <span className={`cover t-${tone}`} style={{ color: TONE_TEXT[tone] }}>
      <span className="cover-in"><span className="orb" aria-hidden /><span className="sym" aria-hidden>{symbol}</span></span>
      {children}
    </span>
  );
}

/* ---------------- Tabs (underlined) ---------------- */
export function Tabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    // RTL: ArrowLeft moves forward.
    const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + tabs.length) % tabs.length;
    onChange(tabs[n]!.value); refs.current[n]?.focus();
  };
  return (
    <div className="seg-tabs" role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button key={t.value} ref={(el) => { refs.current[i] = el; }} type="button" className="handle" role="tab" aria-selected={value === t.value}
          tabIndex={value === t.value ? 0 : -1} onClick={() => onChange(t.value)} onKeyDown={(e) => onKey(e, i)}>{t.label}</button>
      ))}
    </div>
  );
}

/* ---------------- Segmented control ---------------- */
export function Seg<T extends string>({ label, options, value, onChange, dark, id }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; dark?: boolean; id?: string }) {
  return (
    <div className={cx('seg', dark && 'seg-dark')} role="group" aria-label={label} id={id}>
      {options.map((o) => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>
  );
}

/* ---------------- Form fields ---------------- */
export function Field({ id, label, error, children, hint }: { id: string; label: string; error?: string | null; hint?: string; children: ReactNode }) {
  return (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="small muted">{hint}</span>}
      {error && <div className="err" id={id + '-err'} role="alert">{error}</div>}
    </div>
  );
}
export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" className="sw handle" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} />;
}
