import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useDragControls, type MotionStyle, type PanInfo } from 'motion/react';
import { AlertTriangle, Check, Undo2, X, type LucideIcon } from 'lucide-react';
import { reducedMotion } from '@/shared/lib/time';

export const isPhone = () => typeof window !== 'undefined' && window.innerWidth <= 1023;

/* ======================= Sheet / menu ======================= */
const FOCUSABLE = 'button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])';

/**
 * Modal sheet: centred spring dialog on desktop, bottom sheet with a drag handle on phone.
 * With `anchor` it renders as a dropdown menu on desktop. Esc closes, Tab is trapped, focus returns to the opener.
 */
export function Sheet({ open, onClose, title, children, anchor, wide, label, raw, initialFocus }: {
  open: boolean; onClose: () => void; title?: string; children: ReactNode; anchor?: HTMLElement | null;
  wide?: boolean; label?: string; raw?: boolean; initialFocus?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const drag = useDragControls();
  const asMenu = !!anchor && !isPhone();
  const [pos, setPos] = useState<React.CSSProperties>({});

  useLayoutEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    if (asMenu && anchor) {
      const r = anchor.getBoundingClientRect();
      setPos(r.left + r.width / 2 < innerWidth / 2 ? { top: r.bottom + 8, left: Math.max(16, r.left) } : { top: r.bottom + 8, right: Math.max(16, innerWidth - r.right) });
    }
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>(initialFocus ?? (asMenu ? '.menu-it' : 'input,select,textarea,button:not([data-close])')) ?? el?.querySelector<HTMLElement>('button');
    first?.focus();
    return () => { const o = opener.current as HTMLElement | null; if (o && document.body.contains(o)) o.focus({ preventScroll: true }); };
  }, [open, asMenu, anchor, initialFocus]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current; if (!el) return;
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key === 'Tab') {
        const fs = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
        if (!fs.length) return;
        const a = fs[0]!, z = fs[fs.length - 1]!;
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && el.querySelector('.menu-it')) {
        e.preventDefault();
        const its = Array.from(el.querySelectorAll<HTMLElement>('.menu-it'));
        const i = its.indexOf(document.activeElement as HTMLElement);
        its[(i + (e.key === 'ArrowDown' ? 1 : -1) + its.length) % its.length]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const phone = isPhone();
  const onDragEnd = (_: unknown, info: PanInfo) => { if (info.offset.y > 110 || info.velocity.y > 600) onClose(); };

  return createPortal(
    <div className={'ov' + (asMenu ? ' as-menu' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} dir="rtl" lang="ar">
      <motion.div
        ref={ref}
        className={'sheet' + (wide ? ' wide' : '') + (raw ? ' pal' : '')}
        role="dialog" aria-modal="true"
        aria-label={raw ? label : undefined} aria-labelledby={raw ? undefined : 'shT'}
        style={asMenu ? (pos as MotionStyle) : undefined}
        drag={phone && !reducedMotion() ? 'y' : false} dragListener={false} dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={onDragEnd}
      >
        <div className="grab" aria-hidden onPointerDown={(e) => drag.start(e)} style={{ touchAction: 'none', cursor: 'grab', padding: '6px 0' }} />
        {raw ? children : (
          <>
            <div className="sheet-h" onPointerDown={(e) => phone && drag.start(e)}>
              <h2 id="shT">{title}</h2>
              <button type="button" className="icon-btn" data-close aria-label="اقفل" onClick={onClose}><X aria-hidden /></button>
            </div>
            <div className="sheet-b">{children}</div>
          </>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}

/* ======================= Toasts ======================= */
type ToastOpts = { icon?: LucideIcon; warn?: boolean; undo?: () => void };
type ToastItem = ToastOpts & { id: number; msg: string; out?: boolean };
const ToastCtx = createContext<(msg: string, o?: ToastOpts) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const kill = useCallback((id: number) => {
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, out: true } : x)));
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 260);
  }, []);
  const push = useCallback((msg: string, o: ToastOpts = {}) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-2), { id, msg, ...o }]);
    setTimeout(() => kill(id), o.undo ? 5200 : 2800);
  }, [kill]);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => {
          const I = t.icon ?? (t.warn ? AlertTriangle : Check);
          return (
            <div key={t.id} className={'toast' + (t.warn ? ' warn' : '') + (t.out ? ' out' : '')}>
              <span className="ti"><I aria-hidden /></span>
              <span>{t.msg}</span>
              {t.undo && (
                <button type="button" className="undo" onClick={() => { kill(t.id); t.undo?.(); push('رجّعناها زي ما كانت', { icon: Undo2 }); }}>
                  <Undo2 aria-hidden style={{ width: 15, height: 15, verticalAlign: -3, marginInlineEnd: 4 }} />تراجع
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ======================= Confetti ======================= */
export function confetti() {
  if (reducedMotion() || typeof document === 'undefined') return;
  let cv = document.getElementById('confetti') as HTMLCanvasElement | null;
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'confetti'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); }
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const royal = getComputedStyle(document.documentElement).getPropertyValue('--royal').trim() || '#2238C9';
  const cols = [royal, '#F4B73F', '#17A884', '#E8553A', '#141A33'];
  const ox = innerWidth / 2, oy = innerHeight * 0.42;
  const ps = Array.from({ length: 120 }, (_, i) => {
    const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9;
    return { x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, w: 6 + Math.random() * 7, h: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[i % cols.length]!, round: Math.random() < 0.3 };
  });
  const t0 = performance.now();
  const f = (now: number) => {
    const el = now - t0; ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of ps) {
      p.vy += 0.28; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - el / 1700); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (el < 1700) requestAnimationFrame(f); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(f);
}
