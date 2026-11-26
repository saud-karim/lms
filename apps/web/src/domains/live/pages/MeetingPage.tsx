import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Hand, Mic, MonitorUp, PhoneOff, Radio, Send, Users, Video } from 'lucide-react';
import { useGo } from '@/app/shell/useGo';
import { clock, initials } from '@/shared/lib/time';
import { Avatar, Button, Chip, Sheet, useToast } from '@/shared/ui';
import { useEndLive, useLiveSessions, useStartLive } from '../api/live';

const PARTS = ['رنا شريف', 'مريم خالد', 'كريم أشرف', 'حبيبة وليد', 'زياد حسن', 'مازن رامي', 'سلمى عادل', 'عمر طارق', 'فرح مصطفى', 'آدم إبراهيم', 'ملك هشام', 'يوسف محمود'];
const SEED = [
  { n: 'رنا شريف', m: 'مساء الخير يا مستر' }, { n: 'كريم أشرف', m: 'هو إضافة HBr على البروبين بتمشي بماركونيكوف؟' },
  { n: 'حبيبة وليد', m: 'الصوت واضح تمام' }, { n: 'زياد حسن', m: 'ممكن تعيد المعادلة الأخيرة؟' },
];
const MORE = [{ n: 'مريم خالد', m: 'فهمت يا مستر، شكراً' }, { n: 'عمر طارق', m: 'طب لو الألكين متماثل؟' }, { n: 'سلمى عادل', m: 'هو ده هييجي في الامتحان؟' }, { n: 'مازن رامي', m: 'ممكن مثال تاني' }];
const TILE_BG = ['#262A38', '#232B52', '#3A3520', '#1F3A33'];

/** Live class screen (simulated stage): REC timer, participant tiles, chat that keeps arriving, end → recordings. */
export function MeetingPage() {
  const { id = '' } = useParams();
  const live = useLiveSessions();
  const start = useStartLive();
  const end = useEndLive();
  const go = useGo();
  const toast = useToast();
  const session = live.data?.find((l) => l.id === id);
  const [t0] = useState(Date.now());
  const [now, setNow] = useState(Date.now());
  const [chat, setChat] = useState(SEED.map((m) => ({ ...m, isNew: false })));
  const [side, setSide] = useState<'chat' | 'ppl'>('chat');
  const [ctl, setCtl] = useState({ mic: false, cam: false, share: false });
  const [confirm, setConfirm] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => { if (!started.current && id) { started.current = true; start.mutate(id); toast('اللايف بدأ والتسجيل شغال', { icon: Radio }); } }, [id, start, toast]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    let k = 0;
    const t = setInterval(() => {
      const m = MORE[k++];
      if (!m) { clearInterval(t); return; }
      setChat((c) => [...c.map((x) => ({ ...x, isNew: false })), { ...m, isNew: true }]);
    }, 6000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight }); }, [chat]);

  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('msg') as HTMLInputElement;
    if (!input.value.trim()) return;
    setChat((c) => [...c.map((x) => ({ ...x, isNew: false })), { n: 'أ/ أحمد سامي', m: input.value.trim(), isNew: true }]);
    input.value = '';
  };
  const finish = async () => {
    setConfirm(false);
    await end.mutateAsync(id);
    go('/t/live');
    toast('الحصة خلصت، التسجيل بيتجهّز', { icon: Video });
  };
  const toggle = (k: keyof typeof ctl, on: string, off: string, icon: typeof Mic) => { setCtl((c) => ({ ...c, [k]: !c[k] })); toast(ctl[k] ? off : on, { icon }); };

  return (
    <div className="wrap view">
      <div className="meet">
        <div>
          <div className="meet-top">
            <span className="rec-dot" aria-label="بيسجّل">REC {clock((now - t0) / 1000)}</span>
            <h1 style={{ fontSize: 19, color: '#fff' }}>{session?.title ?? 'اللايف'}</h1>
            <span className="chip" style={{ background: '#2A2E3D', color: '#fff' }}><Users aria-hidden />{198 + (chat.length - SEED.length) * 3} حاضر</span>
          </div>
          <div className="stage-main">
            <div className="board">
              <h3>إضافة HBr على البروبين</h3>
              <p>CH₃–CH=CH₂ + HBr → CH₃–CHBr–CH₃</p>
              <p style={{ fontSize: 'clamp(11px,1.4vw,16px)', color: '#586074', direction: 'rtl', fontWeight: 700 }}>الهيدروجين بيروح للكربون اللي عليه هيدروجين أكتر</p>
            </div>
            <span className="who">أ/ أحمد سامي بيشارك الشاشة</span>
          </div>
          <div className="tiles">
            {PARTS.map((n, i) => (
              <div key={n} className={'tile' + (i === 2 ? ' speaking' : '')} style={{ background: TILE_BG[i % 4] }} title={n}>
                {initials(n)}{(i === 4 || i === 7) && <span className="hand"><Hand aria-hidden /></span>}
              </div>
            ))}
          </div>
          <div className="meet-ctl">
            <button type="button" className="mc" aria-pressed={ctl.mic} aria-label="كتم المايك" onClick={() => toggle('mic', 'المايك مقفول', 'المايك شغال', Mic)}><Mic aria-hidden /></button>
            <button type="button" className="mc" aria-pressed={ctl.cam} aria-label="قفل الكاميرا" onClick={() => toggle('cam', 'الكاميرا مقفولة', 'الكاميرا شغالة', Video)}><Video aria-hidden /></button>
            <button type="button" className="mc" aria-pressed={ctl.share} aria-label="وقف مشاركة الشاشة" onClick={() => toggle('share', 'وقفت مشاركة الشاشة', 'بتشارك الشاشة', MonitorUp)}><MonitorUp aria-hidden /></button>
            <button type="button" className="mc" aria-label="الإيدين المرفوعة" onClick={() => { setSide('ppl'); toast('2 طلاب رافعين إيديهم', { icon: Hand }); }}><Hand aria-hidden /></button>
            <button type="button" className="mc end" onClick={() => setConfirm(true)}><PhoneOff aria-hidden />إنهاء الحصة</button>
          </div>
        </div>
        <aside className="side" aria-label="الشات والحضور">
          <div className="side-tabs">
            <button type="button" aria-pressed={side === 'chat'} onClick={() => setSide('chat')}>الشات</button>
            <button type="button" aria-pressed={side === 'ppl'} onClick={() => setSide('ppl')}>الحضور</button>
          </div>
          <div className="chat" ref={chatRef} aria-live="polite" hidden={side !== 'chat'}>
            {chat.map((c, i) => <div key={i} className={'msg' + (c.isNew ? ' new' : '')}><b>{c.n}</b>{c.m}</div>)}
          </div>
          <div className="plist" hidden={side !== 'ppl'}>
            {PARTS.map((n, i) => (
              <div key={n} className="p"><Avatar name={n} i={i} /><span className="grow">{n}</span>{(i === 4 || i === 7) && <Chip tone="saffron" icon={Hand}>رافع إيده</Chip>}</div>
            ))}
          </div>
          <form className="chat-f" onSubmit={send} hidden={side !== 'chat'}>
            <label className="sr" htmlFor="chatIn">اكتب رسالة للطلاب</label>
            <input id="chatIn" name="msg" placeholder="اكتب للطلاب..." autoComplete="off" />
            <button className="mc" style={{ width: 44, height: 44, background: 'var(--saffron)', color: 'var(--ink)' }} type="submit" aria-label="ابعت"><Send aria-hidden /></button>
          </form>
        </aside>
      </div>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="تنهي الحصة؟">
        <p>التسجيل هيتقفل ويتجهّز في مكتبة التسجيلات، والطلاب هيخرجوا من الميتنج.</p>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <Button variant="coral" icon={PhoneOff} style={{ flex: 1 }} onClick={() => void finish()} disabled={end.isPending}>إنهاء الحصة</Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>كمّل</Button>
        </div>
        {end.isError && <p className="small" style={{ color: 'var(--coral-text)', marginTop: 10 }}><AlertTriangle aria-hidden style={{ width: 14, height: 14 }} /> مقدرناش ننهي الحصة، جرّب تاني</p>}
      </Sheet>
    </div>
  );
}
