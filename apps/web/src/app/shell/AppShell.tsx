import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import {
  Bell, ChevronDown, GraduationCap, HeartHandshake, LogOut, Moon, Presentation, Repeat, Search, Settings2, Sun,
} from 'lucide-react';
import { areaOf, homeOf, useAuth, useSessionUser, type Area } from '@/app/auth/AuthContext';
import { Avatar, Button, EmptyState, Sheet, useToast } from '@/shared/ui';
import { useNotifications } from '@/domains/communication/api/communication';
import { NotificationList } from '@/domains/communication/pages/NotificationsPage';
import { MORE_ICON, NAV, activeItem, type NavItem } from './nav';
import { useGo } from './useGo';
import { useTheme } from './theme';

const ROLE_LABEL: Record<Area, string> = { t: 'مدرس الكيمياء', s: 'طالبة، 3 ثانوي', p: 'ولي أمر' };
const SWITCH = [
  { role: 'teacher', area: 't', label: 'مدرس', who: 'أ/ أحمد سامي', icon: Presentation },
  { role: 'student', area: 's', label: 'طالب', who: 'مريم خالد', icon: GraduationCap },
  { role: 'parent', area: 'p', label: 'ولي أمر', who: 'خالد عبد الرحمن', icon: HeartHandshake },
] as const;

type Menu = null | { kind: 'acct' | 'more' | 'moreSheet' | 'palette' | 'notif'; anchor?: HTMLElement | null };

export function AppShell() {
  const user = useSessionUser();
  const { demo, logout } = useAuth();
  const area = areaOf(user.role);
  const nav = NAV[area];
  const loc = useLocation();
  const go = useGo();
  const toast = useToast();
  const { dark, toggle } = useTheme();
  const cur = activeItem(area, loc.pathname);
  const inMore = !!cur && nav.more.includes(cur);
  const [menu, setMenu] = useState<Menu>(null);
  const notes = useNotifications();
  const close = () => setMenu(null);

  /* condensing header */
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let q = false;
    const on = () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; setScrolled(window.scrollY > 8); }); };
    window.addEventListener('scroll', on, { passive: true }); on();
    return () => window.removeEventListener('scroll', on);
  }, []);

  /* phone: once the hero scrolls away, the page title moves into the top bar */
  const [title, setTitle] = useState<{ text: string; show: boolean }>({ text: '', show: false });
  useEffect(() => {
    const main = document.getElementById('main'); if (!main || typeof IntersectionObserver === 'undefined') return;
    let io: IntersectionObserver | null = null;
    const bind = () => {
      io?.disconnect();
      const h1 = main.querySelector('h1');
      const box = main.querySelector('.ph, .hero, .s-hero, .cd, .page-h, .ex-top') ?? h1;
      if (!h1 || !box) return;
      const home = cur && (cur.key === 'dash' || cur.key === 'shome');
      setTitle({ text: home ? cur.label : (h1.textContent ?? '').trim(), show: false });
      io = new IntersectionObserver(([e]) => setTitle((t) => ({ ...t, show: !!e && !e.isIntersecting && e.boundingClientRect.top < 60 })), { rootMargin: '-60px 0px 0px 0px', threshold: 0 });
      io.observe(box);
    };
    bind();
    const mo = new MutationObserver(() => { if (!main.querySelector('[aria-busy]')) bind(); });
    mo.observe(main, { childList: true, subtree: false });
    return () => { io?.disconnect(); mo.disconnect(); };
  }, [loc.pathname, cur]);

  /* pill indicator follows the active tab */
  const tabsRef = useRef<HTMLElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const ind = indRef.current, a = tabsRef.current?.querySelector<HTMLElement>('.pill-tab[aria-current]');
    if (!ind) return;
    if (!a) { ind.style.width = '0'; return; }
    if (first.current) ind.style.transition = 'none';
    ind.style.width = a.offsetWidth + 'px';
    ind.style.transform = `translateX(${a.offsetLeft}px)`;
    if (first.current) { void ind.offsetWidth; ind.style.transition = ''; first.current = false; }
  });

  /* Ctrl/Cmd+K opens search */
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setMenu({ kind: 'palette' }); } };
    document.addEventListener('keydown', on);
    return () => document.removeEventListener('keydown', on);
  }, []);

  const goItem = (n: NavItem) => { close(); go(n.to === '/p/report' ? homeOf(user) : n.to); };
  const switchTo = async (s: (typeof SWITCH)[number]) => {
    close();
    const u = await demo(s.role);
    go(homeOf(u));
    toast({ teacher: 'رجعت لحساب المدرس', student: 'بتشوف التطبيق كطالبة', parent: 'بتشوف التطبيق كولي أمر' }[s.role], { icon: Repeat });
  };
  const doLogout = async () => { close(); await logout(); toast('خرجت من حسابك', { icon: LogOut }); };
  const phoneItems = nav.phone.map((k) => [...nav.main, ...nav.more].find((n) => n.key === k)!);
  const phoneRest = [...nav.main, ...nav.more].filter((n) => !nav.phone.includes(n.key));
  const curInPhoneMore = !!cur && phoneRest.includes(cur);
  const avCls = area === 'p' ? 2 : area === 's' ? 1 : 0;

  return (
    <div id="app" dir="rtl" lang="ar">
      <header className={'top' + (scrolled ? ' scrolled' : '') + (title.show ? ' show-title' : '')}>
        <div className="top-in">
          <button type="button" className="logo" onClick={() => go(homeOf(user))} aria-label="حصّة، الرئيسية">
            <span className="logo-mark"><span>ح</span></span><span className="lt">حصّة</span>
          </button>
          <span className="top-title" aria-hidden>{title.text}</span>
          <nav className="tabs" aria-label="الأقسام" ref={tabsRef}>
            <span className="tab-ind" ref={indRef} />
            {nav.main.map((n) => (
              <button key={n.key} type="button" className="pill-tab" data-tip={n.label} aria-label={n.label} aria-current={cur === n ? 'page' : undefined} onClick={() => goItem(n)}>
                <span className="pi"><n.icon aria-hidden /></span><span className="pl">{n.label}</span>
              </button>
            ))}
            {nav.more.length > 0 && (
              <button type="button" className="pill-tab" aria-haspopup="menu" aria-expanded={menu?.kind === 'more'} aria-current={inMore ? 'page' : undefined}
                onClick={(e) => setMenu({ kind: 'more', anchor: e.currentTarget })}>
                {inMore ? cur!.label : 'المزيد'}<ChevronDown aria-hidden />
              </button>
            )}
          </nav>
          <span className="top-sp" />
          <button type="button" className="search-trig" onClick={() => setMenu({ kind: 'palette' })} aria-label="بحث">
            <Search aria-hidden /><span className="st-l">دوّر على أي حاجة</span><kbd>Ctrl K</kbd>
          </button>
          <button type="button" className="icon-btn mob-only" onClick={() => setMenu({ kind: 'palette' })} aria-label="بحث"><Search aria-hidden /></button>
          <button type="button" className="icon-btn" onClick={() => setMenu({ kind: 'notif' })} aria-label={notes.data?.unread ? `الإشعارات، ${notes.data.unread} جديدة` : 'الإشعارات'}><Bell aria-hidden />{!!notes.data?.unread && <span className="dot" aria-hidden />}</button>
          <button type="button" className="acct" aria-haspopup="menu" aria-expanded={menu?.kind === 'acct'} aria-label={`حسابك: ${user.name}`}
            onClick={(e) => setMenu({ kind: 'acct', anchor: e.currentTarget })}>
            <Avatar name={user.name} i={avCls} /><span className="an">{user.name}</span><ChevronDown aria-hidden />
          </button>
        </div>
      </header>

      <main id="main"><Outlet /></main>

      <nav className="bottom" aria-label="التنقل الرئيسي">
        {phoneItems.map((n) => (
          <button key={n.key} type="button" className="tab-b" aria-current={cur === n ? 'page' : undefined} onClick={() => goItem(n)}>
            <span className="tb-ic"><n.icon aria-hidden /></span>{n.label}
          </button>
        ))}
        {phoneRest.length > 0 && (
          <button type="button" className="tab-b" aria-current={curInPhoneMore ? 'page' : undefined} onClick={() => setMenu({ kind: 'moreSheet' })}>
            <span className="tb-ic"><MORE_ICON aria-hidden /></span>المزيد
          </button>
        )}
      </nav>

      {/* account menu */}
      <Sheet open={menu?.kind === 'acct'} onClose={close} title="حسابك" anchor={menu?.anchor}>
        <div className="menu-hd"><Avatar name={user.name} i={avCls} size="md" /><span><b>{user.name}</b><span>{ROLE_LABEL[area]}</span></span></div>
        <div className="menu-sep" />
        <div className="pal-g">شوف التطبيق كـ</div>
        {SWITCH.filter((s) => s.area !== area).map((s) => (
          <button key={s.role} type="button" className="menu-it" role="menuitem" onClick={() => void switchTo(s)}>
            <s.icon aria-hidden /><span className="grow">{s.label}<small>{s.who}</small></span>
          </button>
        ))}
        <div className="menu-sep" />
        {<button type="button" className="menu-it" role="menuitem" onClick={() => { close(); go(`/${area}/settings`); }}><Settings2 aria-hidden /><span className="grow">الإعدادات</span></button>}
        <button type="button" className="menu-it" role="menuitem" onClick={() => { close(); toggle(); toast(dark ? 'رجعنا للوضع العادي' : 'الوضع الليلي اشتغل', { icon: Moon }); }}>
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}<span className="grow">{dark ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
        </button>
        <button type="button" className="menu-it" role="menuitem" onClick={() => void doLogout()}><LogOut aria-hidden /><span className="grow">اخرج</span></button>
      </Sheet>

      {/* desktop "more" dropdown */}
      <Sheet open={menu?.kind === 'more'} onClose={close} title="المزيد" anchor={menu?.anchor}>
        {nav.more.map((n) => (
          <button key={n.key} type="button" className="menu-it" role="menuitem" aria-current={cur === n ? 'page' : undefined} onClick={() => goItem(n)}>
            <n.icon aria-hidden /><span className="grow">{n.label}</span>
          </button>
        ))}
      </Sheet>

      {/* phone "more" sheet */}
      <Sheet open={menu?.kind === 'moreSheet'} onClose={close} title="المزيد">
        <div className="more-grid">
          {phoneRest.map((n) => (
            <button key={n.key} type="button" aria-current={cur === n ? 'page' : undefined} onClick={() => goItem(n)}>
              <span className={'ico-box ' + (n.tone ?? 'c-grey')}><n.icon aria-hidden /></span>{n.label}
            </button>
          ))}
        </div>
        <div className="list" style={{ marginTop: 16 }}>
          <button type="button" className="row row-btn" onClick={(e) => setMenu({ kind: 'acct', anchor: e.currentTarget })}>
            <Repeat aria-hidden /><span className="grow"><span className="t1">غيّر الحساب</span><span className="t2">شوف التطبيق كطالب أو ولي أمر</span></span>
          </button>
          <button type="button" className="row row-btn" onClick={() => void doLogout()}><LogOut aria-hidden /><span className="grow"><span className="t1">اخرج</span></span></button>
        </div>
      </Sheet>

      <Sheet open={menu?.kind === 'notif'} onClose={close} title="الإشعارات">
        {notes.data?.items.length ? (
          <>
            <NotificationList items={notes.data.items.slice(0, 5)} />
            <Button variant="ghost" block style={{ marginTop: 12 }} onClick={() => { close(); go(`/${area}/notifications`); }}>كل الإشعارات</Button>
          </>
        ) : <EmptyState icon={Bell} title="مفيش إشعارات جديدة">هنبلّغك هنا أول ما حاجة تحصل.</EmptyState>}
      </Sheet>

      <Palette open={menu?.kind === 'palette'} onClose={close} items={[...nav.main, ...nav.more]} onPick={goItem} />
    </div>
  );
}

function Palette({ open, onClose, items, onPick }: { open: boolean; onClose: () => void; items: NavItem[]; onPick: (n: NavItem) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  useEffect(() => { if (open) { setQ(''); setSel(0); } }, [open]);
  const list = items.filter((n) => !q.trim() || n.label.includes(q.trim()));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (s + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % Math.max(1, list.length)); }
    if (e.key === 'Enter' && list[sel]) { e.preventDefault(); onPick(list[sel]!); }
  };
  return (
    <Sheet open={open} onClose={onClose} raw label="بحث">
      <div className="pal-in"><Search aria-hidden />
        <input aria-label="دوّر على صفحة" placeholder="دوّر على صفحة" value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} onKeyDown={onKey}
          role="combobox" aria-expanded="true" aria-controls="palRes" aria-activedescendant={list[sel] ? 'pal-' + list[sel]!.key : undefined} />
      </div>
      <div className="pal-res" id="palRes" role="listbox" aria-label="النتايج">
        <div className="pal-g">الصفحات</div>
        {list.map((n, i) => (
          <button key={n.key} id={'pal-' + n.key} type="button" role="option" className="pal-it" aria-selected={i === sel} onMouseEnter={() => setSel(i)} onClick={() => onPick(n)}>
            <n.icon aria-hidden /><span className="grow">{n.label}</span>
          </button>
        ))}
        {!list.length && <div className="empty"><p>مفيش صفحة بالاسم ده.</p></div>}
      </div>
    </Sheet>
  );
}
