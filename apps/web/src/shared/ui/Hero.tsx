import type { ReactNode } from 'react';
import type { Tone } from '@/shared/lib/tone';
import { isDarkTone } from '@/shared/lib/tone';
import { CountUp, ElementTile, type Elem, cx } from './primitives';

export type Figure = {
  label: string;
  /** Numeric figures count up on entry. */
  value?: number;
  /** Pre-rendered figure (non numeric, e.g. "4.8" or a timer). */
  raw?: ReactNode;
  suffix?: string;
  className?: string;
  onClick?: () => void;
  pressed?: boolean;
};

export function Fig({ f }: { f: Figure }) {
  const v = (
    <>
      <span className="fig-v num">{f.raw ?? <CountUp value={f.value ?? 0} />}{f.suffix && <small>{f.suffix}</small>}</span>
      <span className="fig-l">{f.label}</span>
    </>
  );
  return f.onClick
    ? <button type="button" className={cx('fig', f.className)} onClick={f.onClick} aria-pressed={!!f.pressed}>{v}</button>
    : <div className={cx('fig', f.className)}>{v}</div>;
}

/**
 * Per-section colour block: title + one line, then a figures strip and actions; the side slot shows data
 * specific to the section (ring, histogram, element tile...). `mini` keeps the side, shrunk, in the corner on phone.
 */
export function Hero({ tone, title, sub, figs, figsNode, below, acts, side, element, mini, pre, after }: {
  tone: Tone; title: ReactNode; sub?: ReactNode; figs?: Figure[]; figsNode?: ReactNode; below?: ReactNode; acts?: ReactNode;
  side?: ReactNode; element?: Elem; mini?: boolean; pre?: ReactNode; after?: ReactNode;
}) {
  const dark = isDarkTone(tone);
  const inner = side ?? (element ? <ElementTile e={element} /> : null);
  const isMini = !!inner && (mini ?? (!!element && !side));
  const row = figsNode ?? (figs?.length ? <div className="figs">{figs.map((f) => <Fig key={f.label} f={f} />)}</div> : null);
  return (
    <section className={cx('ph', `t-${tone}`, dark ? 'on-dark' : 'on-light', isMini && 'has-mini')} aria-label={typeof title === 'string' ? title : undefined}>
      <span className="deco-ring" aria-hidden />
      <div className="ph-main" style={{ position: 'relative', zIndex: 1 }}>
        {pre}
        <h1 tabIndex={-1}>{title}</h1>
        {sub && <p className="ph-sub">{sub}</p>}
        {below}
        {(row || acts) && <div className="ph-row">{row}{acts && <div className="ph-acts">{acts}</div>}</div>}
        {after}
      </div>
      {inner && <div className={cx('ph-side', isMini && 'mini-side')}>{inner}</div>}
    </section>
  );
}

export const ELEMS = {
  courses: { s: 'C', z: 6, nm: 'كربون', w: '12.011' }, students: { s: 'N', z: 7, nm: 'نيتروجين', w: '14.007' },
  exams: { s: 'Au', z: 79, nm: 'ذهب', w: '196.97' }, codes: { s: 'Si', z: 14, nm: 'سيليكون', w: '28.085' },
  attend: { s: 'Fe', z: 26, nm: 'حديد', w: '55.845' }, settings: { s: 'Ti', z: 22, nm: 'تيتانيوم', w: '47.867' },
  shw: { s: 'O', z: 8, nm: 'أكسجين', w: '15.999' }, rank: { s: 'Pt', z: 78, nm: 'بلاتين', w: '195.08' },
  wallet: { s: 'Ag', z: 47, nm: 'فضة', w: '107.87' }, phome: { s: 'He', z: 2, nm: 'هيليوم', w: '4.0026' },
} satisfies Record<string, Elem>;
