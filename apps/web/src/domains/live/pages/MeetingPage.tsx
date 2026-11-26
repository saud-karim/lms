import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Hand, MessagesSquare, Mic, MonitorUp, PhoneOff, Radio, Users, Video } from 'lucide-react';
import { useGo } from '@/app/shell/useGo';
import { clock, initials } from '@/shared/lib/time';
import { Avatar, Button, Chip, Sheet, useToast } from '@/shared/ui';
import { useEndLive, useLiveSessions, useStartLive } from '../api/live';

const PARTS = ['رنا شريف', 'مريم خالد', 'كريم أشرف', 'حبيبة وليد', 'زياد حسن', 'مازن رامي', 'سلمى عادل', 'عمر طارق', 'فرح مصطفى', 'آدم إبراهيم', 'ملك هشام', 'يوسف محمود'];
const TILE_BG = ['#262A38', '#232B52', '#3A3520', '#1F3A33'];

/**
 * Live class screen (simulated stage): REC timer, participant tiles, end → recordings.
 * There is no in-app live chat backend yet: chat happens inside the Meet room, so the side panel says so.
 */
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
  const [side, setSide] = useState<'chat' | 'ppl'>('chat');
  const [ctl, setCtl] = useState({ mic: false, cam: false, share: false });
  const [confirm, setConfirm] = useState(false);
  const started = useRef(false);

  useEffect(() => { if (!started.current && id) { started.current = true; start.mutate(id); toast('اللايف بدأ والتسجيل شغال', { icon: Radio }); } }, [id, start, toast]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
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
            <span className="chip" style={{ background: '#2A2E3D', color: '#fff' }}><Users aria-hidden />{session?.invitedCount ?? 0} مدعو</span>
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
          <div className="chat" hidden={side !== 'chat'}>
            <div className="empty" style={{ padding: 22, textAlign: 'center' }}>
              <MessagesSquare aria-hidden />
              <p style={{ fontWeight: 700 }}>الشات جوه جوجل ميت</p>
              <p className="small muted">رسايل الطلاب أثناء اللايف بتظهر في أوضة الميت نفسها، مش هنا.</p>
              {session?.meetUrl && <a className="btn btn-ghost btn-sm" href={session.meetUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />افتح الميت</a>}
            </div>
          </div>
          <div className="plist" hidden={side !== 'ppl'}>
            {PARTS.map((n, i) => (
              <div key={n} className="p"><Avatar name={n} i={i} /><span className="grow">{n}</span>{(i === 4 || i === 7) && <Chip tone="saffron" icon={Hand}>رافع إيده</Chip>}</div>
            ))}
          </div>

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
