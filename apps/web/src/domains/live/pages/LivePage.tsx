import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, CalendarPlus, Check, Copy, Film, Link2, Play, Plus, Video, XCircle } from 'lucide-react';
import type { LiveSession, Recording } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { formatNumber } from '@/shared/lib/money';
import { clock, fmtDay, fmtShort, fmtTime, pad2 } from '@/shared/lib/time';
import { Button, Chip, Field, Hero, IconButton, LinkBtn, SecH, Sheet, View, useToast } from '@/shared/ui';
import { useCourses, useCourse } from '@/domains/catalog/api/courses';
import { useAttachRecording, useCancelLive, useLiveSessions, useRecordings, useRescheduleLive, useScheduleLive } from '../api/live';

function useNow(ms = 1000) {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
const isToday = (iso: string) => fmtShort(iso) === fmtShort(new Date().toISOString());

export function LivePage() {
  const live = useLiveSessions();
  const recs = useRecordings();
  const go = useGo();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [scheduling, setScheduling] = useState(sp.get('new') === '1');
  const [attach, setAttach] = useState<Recording | null>(null);
  const [manage, setManage] = useState<LiveSession | null>(null);
  const now = useNow();
  const next = live.data?.[0];
  const left = next ? Math.max(0, Math.floor((Date.parse(next.startsAt) - now) / 1000)) : 0;
  const parts = [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60];

  // Announce once when a recording finishes processing.
  const [ready, setReady] = useState<Set<string>>(new Set());
  useEffect(() => {
    recs.data?.forEach((r) => {
      if (r.status === 'READY' && Date.now() - Date.parse(r.createdAt) < 600000 && !ready.has(r.id)) {
        setReady((s) => new Set(s).add(r.id));
        toast('التسجيل جاهز، ضيفه للكورس', { icon: Film });
      }
    });
  }, [recs.data, ready, toast]);

  const copy = (url: string) => { void navigator.clipboard?.writeText(url).catch(() => {}); toast('اتنسخ اللينك', { icon: Copy }); };
  const side = next && (
    <div className="cd-hero on-dark" role="timer" aria-label="الوقت الباقي على اللايف">
      <span className="lb">اللايف الجاي، {isToday(next.startsAt) ? 'النهارده' : fmtDay(next.startsAt)} {fmtTime(next.startsAt)}</span>
      <div className="dg">{parts.map((p, i) => <span key={i}><b>{pad2(p)}</b><small>{['ساعة', 'دقيقة', 'ثانية'][i]}</small></span>)}</div>
      <span className="small" style={{ color: 'var(--night-muted)' }}>{next.audience}، {formatNumber(next.invitedCount)} طالب جالهم إشعار</span>
    </div>
  );

  return (
    <View loading={live.isPending || recs.isPending} error={live.error ?? recs.error} onRetry={() => { void live.refetch(); void recs.refetch(); }}>
      <Hero tone="coral" title="اللايف" mini={false} side={side}
        sub={next ? `«${next.title}» ${isToday(next.startsAt) ? 'النهارده' : fmtDay(next.startsAt)} ${fmtTime(next.startsAt)}. الحصص بتتسجّل وتنزل للطلاب لوحدها.` : 'مفيش لايفات متحددة. حدّد واحد والطلاب هيوصلهم إشعار.'}
        figs={[
          ...(next ? [{ raw: <span className="ltr">{parts.map(pad2).join(':')}</span>, label: 'باقي على اللايف الجاي', className: 'cdm' }] : []),
          { value: live.data?.length ?? 0, label: 'لايفات متحددة' },
          { value: recs.data?.length ?? 0, label: 'تسجيلات في المكتبة' },
          { value: 86, suffix: '%', label: 'متوسط حضور اللايف' },
        ]}
        acts={<>{next && <Button variant="ink" icon={Video} onClick={() => go(`/t/live/${next.id}/meeting`)}>ابدأ اللايف دلوقتي</Button>}<Button variant="line" icon={CalendarPlus} onClick={() => setScheduling(true)}>لايف جديد</Button></>}
      />
      <div className="grid-2 stagger">
        <section>
          <SecH title="مكتبة التسجيلات" sub={`${recs.data?.length ?? 0} تسجيلات`} />
          <div className="rgrid">
            {recs.data?.map((r) => (
              <article key={r.id} className="rcard lift">
                <span className="thumb"><span className="t-dot" aria-hidden /><span className="board"><span>{r.title.split(' ')[0]}</span></span><span className="dur">{clock(r.durationSec)}</span>{r.status === 'READY' && <span className="pl"><Play aria-hidden /></span>}</span>
                <div className="rb">
                  <span className="t1">{r.title}</span>
                  <span className="small muted">{fmtDay(r.createdAt)}</span>
                  {r.status === 'PROCESSING' ? (
                    <>
                      <div className="procbar" role="progressbar" aria-label="تجهيز التسجيل" aria-valuenow={r.progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${r.progress}%` }} /></div>
                      <span className="small muted">بنجهّز التسجيل، {r.progress}%</span>
                    </>
                  ) : r.attachedLessonId ? <Chip tone="mint" icon={Check} style={{ alignSelf: 'flex-start' }}>في الكورس</Chip>
                    : <Button variant="saffron" size="sm" icon={Plus} style={{ alignSelf: 'flex-start' }} onClick={() => setAttach(r)}>ضيفه للكورس</Button>}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section>
          <SecH title="الجدول" action={<LinkBtn icon={Plus} onClick={() => setScheduling(true)}>لايف جديد</LinkBtn>} />
          <div className="list">
            {live.data?.map((x, i) => (
              <div key={x.id} className="sched">
                <span className="d"><b>{isToday(x.startsAt) ? 'النهارده' : fmtDay(x.startsAt).split('،')[0]}</b><span>{fmtShort(x.startsAt)}، {fmtTime(x.startsAt)}</span></span>
                <span style={{ minWidth: 0 }}><span className="t1" style={{ fontWeight: 700, display: 'block' }}>{x.title}</span><span className="small muted">{x.audience}، {formatNumber(x.invitedCount)} طالب</span></span>
                <span className="act">
                  {x.status === 'CANCELLED' ? <Chip tone="coral" icon={XCircle}>اتلغى</Chip> : x.status === 'ENDED' ? <Chip tone="grey">خلص</Chip> : <>
                    {i === 0 ? <Button variant="royal" size="sm" icon={Video} onClick={() => go(`/t/live/${x.id}/meeting`)}>ابدأ</Button>
                      : <Button variant="ghost" size="sm" icon={Copy} aria-label={`انسخ لينك ${x.title}`} onClick={() => copy(x.meetUrl)}><span className="bl">انسخ اللينك</span></Button>}
                    {x.status === 'SCHEDULED' && <IconButton label={`غيّر المعاد أو الغي ${x.title}`} icon={CalendarClock} onClick={() => setManage(x)} />}
                  </>}
                </span>
              </div>
            ))}
          </div>
          <div className="panel" style={{ marginTop: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
            <span className="ico-box c-royal"><Link2 aria-hidden /></span>
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block' }}>جوجل ميت متوصّل</b><span className="small muted">التسجيل بيتحفظ لوحده</span></span>
            <Chip tone="mint" icon={Check}>شغّال</Chip>
          </div>
        </section>
      </div>
      <ScheduleSheet open={scheduling} onClose={() => { setScheduling(false); if (sp.has('new')) setSp({}, { replace: true }); }} />
      <AttachSheet rec={attach} onClose={() => setAttach(null)} />
      <ManageLiveSheet session={manage} onClose={() => setManage(null)} />
    </View>
  );
}

/** Reschedule or cancel a scheduled live; invited students get a notification either way. */
function ManageLiveSheet({ session, onClose }: { session: LiveSession | null; onClose: () => void }) {
  const cancel = useCancelLive();
  const reschedule = useRescheduleLive();
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const close = () => { setErr(null); setConfirm(false); onClose(); };
  const local = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!session) return;
    const v = String(new FormData(e.currentTarget).get('at') ?? '');
    const at = new Date(v);
    if (!v || Number.isNaN(at.getTime())) { setErr('اختار معاد صحيح'); return; }
    try { await reschedule.mutateAsync({ id: session.id, startsAt: at.toISOString() }); toast('المعاد اتغيّر والطلاب هيوصلهم إشعار', { icon: CalendarClock }); close(); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نغيّر المعاد'); }
  };
  const doCancel = async () => {
    if (!session) return;
    try { await cancel.mutateAsync(session.id); toast(`«${session.title}» اتلغى والطلاب اتبلغوا`, { icon: XCircle }); close(); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نلغي اللايف'); }
  };
  return (
    <Sheet open={!!session} onClose={close} title={session?.title ?? ''}>
      {session && (
        <>
          <form className="form" onSubmit={(e) => void save(e)} noValidate key={session.id}>
            <Field id="rlAt" label="المعاد الجديد" error={err}><input id="rlAt" name="at" type="datetime-local" dir="ltr" defaultValue={local(session.startsAt)} aria-invalid={!!err} /></Field>
            <Button type="submit" variant="royal" icon={CalendarClock} disabled={reschedule.isPending}>غيّر المعاد</Button>
          </form>
          <div style={{ marginTop: 18 }}>
            {confirm
              ? <Button variant="coral" icon={XCircle} onClick={() => void doCancel()} disabled={cancel.isPending}>متأكد؟ الغي اللايف</Button>
              : <Button variant="line" icon={XCircle} onClick={() => setConfirm(true)}>الغي اللايف</Button>}
          </div>
        </>
      )}
    </Sheet>
  );
}

function ScheduleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const courses = useCourses();
  const schedule = useScheduleLive();
  const toast = useToast();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const when = String(fd.get('when'));
    const startsAt = new Date(when ? when : Date.now() + 86400000).toISOString();
    const l = await schedule.mutateAsync({ title: String(fd.get('title')), courseId: String(fd.get('course')) || null, startsAt, durationMin: Number(fd.get('dur')), audience: String(fd.get('aud')), recordAutomatically: true });
    onClose(); toast(`«${l.title}» اتحدد، والطلاب هيوصلهم إشعار`, { icon: CalendarPlus });
  };
  const tomorrow = new Date(Date.now() + 86400000); tomorrow.setMinutes(0, 0, 0);
  const local = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  return (
    <Sheet open={open} onClose={onClose} title="لايف جديد">
      <form className="form" onSubmit={(e) => void submit(e)}>
        <Field id="lvT" label="عنوان الحصة"><input id="lvT" name="title" defaultValue="الكحولات: التحضير والخواص" required minLength={3} /></Field>
        <div className="f-row">
          <Field id="lvW" label="الميعاد"><input id="lvW" name="when" type="datetime-local" dir="ltr" defaultValue={local} /></Field>
          <Field id="lvD" label="المدة"><select id="lvD" name="dur" defaultValue="90"><option value="60">ساعة</option><option value="90">ساعة ونص</option><option value="120">ساعتين</option></select></Field>
        </div>
        <div className="f-row">
          <Field id="lvC" label="الكورس"><select id="lvC" name="course">{courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          <Field id="lvA" label="مين يحضر"><select id="lvA" name="aud"><option>كل المجموعات</option><option>مجموعة مدينة نصر</option><option>أونلاين</option></select></Field>
        </div>
        <Button type="submit" variant="royal" icon={CalendarPlus} disabled={schedule.isPending}>حدّد اللايف</Button>
      </form>
    </Sheet>
  );
}

function AttachSheet({ rec, onClose }: { rec: Recording | null; onClose: () => void }) {
  const courses = useCourses();
  const [courseId, setCourseId] = useState('org');
  const course = useCourse(courseId);
  const attach = useAttachRecording();
  const toast = useToast();
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rec) return;
    const chapterId = String(new FormData(e.currentTarget).get('chapter'));
    await attach.mutateAsync({ id: rec.id, chapterId, title: rec.title });
    onClose(); toast('التسجيل اتضاف للكورس، والطلاب هيلاقوه في الفصل', { icon: Film });
  };
  return (
    <Sheet open={!!rec} onClose={onClose} title="ضيف التسجيل للكورس">
      {rec && <p className="muted" style={{ marginBottom: 12 }}>«{rec.title}»، {clock(rec.durationSec)}</p>}
      <form className="form" onSubmit={(e) => void submit(e)}>
        <Field id="rcC" label="الكورس"><select id="rcC" value={courseId} onChange={(e) => setCourseId(e.target.value)}>{courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
        <Field id="rcCh" label="الفصل"><select id="rcCh" name="chapter" key={courseId}>{course.data?.chapters.map((ch) => <option key={ch.id} value={ch.id}>{ch.title}</option>)}</select></Field>
        <Button type="submit" variant="saffron" icon={Plus} disabled={attach.isPending || !course.data?.chapters.length}>ضيفه للكورس</Button>
      </form>
    </Sheet>
  );
}
