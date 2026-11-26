import { useSyncExternalStore } from 'react';

let selected: string | null = null;
const subs = new Set<() => void>();

export const create = {
  use(): [string | null, (id: string) => void] {
    const v = useSyncExternalStore((fn) => { subs.add(fn); return () => { subs.delete(fn); }; }, () => selected);
    return [v, (id) => { selected = id; subs.forEach((f) => f()); }];
  },
};
