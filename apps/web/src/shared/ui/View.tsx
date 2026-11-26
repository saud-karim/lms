import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ArrowRight, RotateCcw, WifiOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState, PageSkeleton } from './primitives';

/**
 * Page wrapper: one orchestrated entrance per view (children rise in sequence; bars/rings fill via .enter),
 * a skeleton while the first query loads, and a direction-aware error state.
 */
export function View({ loading, error, onRetry, children, className }: {
  loading?: boolean; error?: unknown; onRetry?: () => void; children?: ReactNode; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const ready = !loading && !error;
  useLayoutEffect(() => {
    if (!ready || !ref.current) return;
    const seen = new Set<Element>();
    let i = 0;
    ref.current.querySelectorAll(':scope > *, :scope .stagger > *').forEach((el) => {
      if (el.classList.contains('stagger') && el.parentElement !== ref.current) return;
      if (seen.has(el)) return;
      seen.add(el);
      el.classList.add('in');
      (el as HTMLElement).style.setProperty('--d', String(Math.min(i++, 9)));
    });
  }, [ready]);
  if (loading) return <div className="wrap" aria-busy="true"><PageSkeleton /></div>;
  if (error) {
    return (
      <div className="wrap">
        <EmptyState panel icon={WifiOff} title="مش قادرين نجيب البيانات دلوقتي"
          actions={onRetry && <Button variant="royal" size="sm" icon={RotateCcw} onClick={onRetry}>جرّب تاني</Button>}>
          {(error as Error).message || 'اتأكد من النت وجرّب تاني.'}
        </EmptyState>
      </div>
    );
  }
  return <div ref={ref} className={'wrap view enter' + (className ? ' ' + className : '')}>{children}</div>;
}

export function Back({ to, label }: { to: string; label: string }) {
  const nav = useNavigate();
  return <button type="button" className="link-btn back" onClick={() => nav(to)}><ArrowRight aria-hidden />{label}</button>;
}

/** Table on desktop, card list on phone (CSS swaps .tbl and .st-list at the breakpoint). */
export function ResponsiveTable<T>({ rows, columns, card, onOpen, rowKey, empty }: {
  rows: T[]; rowKey: (r: T) => string; onOpen?: (r: T) => void; empty?: ReactNode;
  columns: { head: string; cell: (r: T, i: number) => ReactNode; className?: string }[];
  card: (r: T, i: number) => ReactNode;
}) {
  if (!rows.length) return <div className="list">{empty}</div>;
  return (
    <>
      <table className="tbl">
        <thead><tr>{columns.map((c) => <th key={c.head} className={c.className}>{c.head}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r)} tabIndex={onOpen ? 0 : undefined} onClick={onOpen && (() => onOpen(r))}
              onKeyDown={onOpen && ((e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r); } })}>
              {columns.map((c) => <td key={c.head} className={c.className}>{c.cell(r, i)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="st-list"><div className="list">{rows.map((r, i) => <Fragment key={rowKey(r)}>{card(r, i)}</Fragment>)}</div></div>
    </>
  );
}
