import {
  Bell, BookOpen, FilePenLine, Home, LayoutGrid, ListChecks, MessageCircle, Receipt, ScanLine, Settings2, ShoppingBag, Ticket, Trophy, Users, Video, Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Area } from '@/app/auth/AuthContext';

export type NavItem = { key: string; label: string; icon: LucideIcon; to: string; tone?: string };
type AreaNav = { main: NavItem[]; more: NavItem[]; phone: string[] };

export const NAV: Record<Area, AreaNav> = {
  t: {
    main: [
      { key: 'dash', label: 'الرئيسية', icon: Home, to: '/t' },
      { key: 'courses', label: 'الكورسات', icon: BookOpen, to: '/t/courses', tone: 'c-royal' },
      { key: 'students', label: 'الطلاب', icon: Users, to: '/t/students', tone: 'c-grey' },
      { key: 'live', label: 'اللايف', icon: Video, to: '/t/live', tone: 'c-coral' },
      { key: 'exams', label: 'الامتحانات', icon: ListChecks, to: '/t/exams', tone: 'c-mint' },
      { key: 'money', label: 'الفلوس', icon: Wallet, to: '/t/money', tone: 'c-saffron' },
    ],
    more: [
      { key: 'thw', label: 'الواجبات', icon: FilePenLine, to: '/t/homework', tone: 'c-coral' },
      { key: 'codes', label: 'الأكواد', icon: Ticket, to: '/t/codes', tone: 'c-royal' },
      { key: 'inbox', label: 'الرسائل', icon: MessageCircle, to: '/t/messages', tone: 'c-royal' },
      { key: 'attend', label: 'الحضور', icon: ScanLine, to: '/t/attendance', tone: 'c-mint' },
      { key: 'tnotif', label: 'الإشعارات', icon: Bell, to: '/t/notifications', tone: 'c-saffron' },
      { key: 'settings', label: 'الإعدادات', icon: Settings2, to: '/t/settings', tone: 'c-grey' },
    ],
    phone: ['dash', 'courses', 'students', 'live'],
  },
  s: {
    main: [
      { key: 'shome', label: 'الرئيسية', icon: Home, to: '/s' },
      { key: 'scourses', label: 'كورساتي', icon: BookOpen, to: '/s/courses', tone: 'c-royal' },
      { key: 'sexams', label: 'الامتحانات', icon: ListChecks, to: '/s/exams', tone: 'c-mint' },
      { key: 'shw', label: 'الواجبات', icon: FilePenLine, to: '/s/homework', tone: 'c-coral' },
      { key: 'rank', label: 'الترتيب', icon: Trophy, to: '/s/rank', tone: 'c-saffron' },
    ],
    more: [
      { key: 'store', label: 'المتجر', icon: ShoppingBag, to: '/s/store', tone: 'c-royal' },
      { key: 'wallet', label: 'المحفظة', icon: Wallet, to: '/s/wallet', tone: 'c-saffron' },
      { key: 'smsg', label: 'الرسائل', icon: MessageCircle, to: '/s/messages', tone: 'c-royal' },
      { key: 'snotif', label: 'الإشعارات', icon: Bell, to: '/s/notifications', tone: 'c-saffron' },
      { key: 'ssettings', label: 'الإعدادات', icon: Settings2, to: '/s/settings', tone: 'c-grey' },
    ],
    phone: ['shome', 'scourses', 'sexams', 'rank'],
  },
  p: {
    main: [
      { key: 'phome', label: 'التقرير', icon: Home, to: '/p/report' },
      { key: 'ppay', label: 'المدفوعات', icon: Receipt, to: '/p/payments' },
      { key: 'pmsg', label: 'الرسائل', icon: MessageCircle, to: '/p/messages' },
      { key: 'pnotif', label: 'الإشعارات', icon: Bell, to: '/p/notifications' },
    ],
    more: [
      { key: 'psettings', label: 'الإعدادات', icon: Settings2, to: '/p/settings', tone: 'c-grey' },
    ],
    phone: ['phome', 'ppay', 'pmsg', 'pnotif'],
  },
};
export const MORE_ICON = LayoutGrid;

/** The nav item a path belongs to (longest matching prefix; area roots match exactly). */
export function activeItem(area: Area, path: string): NavItem | undefined {
  const all = [...NAV[area].main, ...NAV[area].more];
  return all
    .filter((n) => (n.to === '/' + area ? path === n.to || path === n.to + '/' : path === n.to || path.startsWith(n.to + '/')))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

/** Position in the nav, used to pick the View Transition direction. Deeper pages count as forward. */
export function navIndex(area: Area | null, path: string): number {
  if (!area) return 0;
  const all = [...NAV[area].main, ...NAV[area].more];
  const a = activeItem(area, path);
  const i = a ? all.indexOf(a) : 0;
  return i * 10 + (a ? Math.min(9, path.slice(a.to.length).split('/').filter(Boolean).length) : 0);
}
