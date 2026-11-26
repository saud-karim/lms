import { useCallback, useEffect, useState } from 'react';

const systemDark = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
export function currentDark(): boolean {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : systemDark();
}

/** Light/dark toggle persisted in localStorage; follows the OS until the user picks. */
export function useTheme() {
  const [dark, setDark] = useState(currentDark);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const on = () => setDark(currentDark());
    mq?.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);
  const toggle = useCallback(() => {
    const d = !currentDark();
    document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light');
    try { localStorage.setItem('hessa-theme', d ? 'dark' : 'light'); } catch { /* private mode */ }
    setDark(d);
  }, []);
  return { dark, toggle };
}
