import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate, type NavigateOptions } from 'react-router-dom';
import { reducedMotion } from '@/shared/lib/time';
import type { Area } from '@/app/auth/AuthContext';
import { navIndex } from './nav';

type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
type VTDoc = Document & { startViewTransition?: (cb: () => void) => VT };

/** Navigate with a direction-aware View Transition (fwd / back / same) when the browser supports it. */
export function useGo() {
  const nav = useNavigate();
  const loc = useLocation();
  return useCallback((to: string, opts?: NavigateOptions) => {
    const area = (/^\/(t|s|p)(\/|$)/.exec(to)?.[1] ?? null) as Area | null;
    const from = navIndex(area, loc.pathname), next = navIndex(area, to);
    document.documentElement.setAttribute('data-nav', next > from ? 'fwd' : next < from ? 'back' : 'same');
    const run = () => { flushSync(() => nav(to, opts)); window.scrollTo(0, 0); };
    const doc = document as VTDoc;
    if (doc.startViewTransition && !reducedMotion() && !document.hidden) {
      try {
        const vt = doc.startViewTransition(run);
        const noop = () => {};
        vt.ready.catch(noop); vt.finished.catch(noop); vt.updateCallbackDone.catch(noop);
      } catch { run(); }
    } else run();
  }, [nav, loc.pathname]);
}
