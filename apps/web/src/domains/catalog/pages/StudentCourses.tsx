import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Check, ChevronDown, ListChecks, Lock, Maximize, MessageCircle, Pause, Play, Plus, ShoppingBag, Ticket, User } from 'lucide-react';
import { HttpError } from '@/app/api/client';
import { useSessionUser } from '@/app/auth/AuthContext';
import { useGo } from '@/app/shell/useGo';
import { formatMoney, formatNumber } from '@/shared/lib/money';
import { clock } from '@/shared/lib/time';
import { TONE_TEXT, isDarkTone, toneFromColor } from '@/shared/lib/tone';
import { Back, Button, Chip, CountUp, CourseCover, EmptyState, Hero, IconButton, Ring, SecH, View, useToast } from '@/shared/ui';
import { useStudentHome } from '@/domains/reporting/api/reports';
import { RedeemSheet } from '@/domains/billing/pages/WalletPage';
import { useCourse, useCourses, useLessonPlayer, useLessonProgress } from '../api/courses';

export function StudentCoursesPage() {
  const q = useCourses();
  const home = useStudentHome();
  const go = useGo();
  const toast = useToast();
  const [redeem, setRedeem] = useState(false);
  const progress = new Map(home.data?.courses.map((c) => [c.id, c.progressPct]) ?? []);
  const mine = q.data ?? [];
  const avg = mine.length ? Math.round(mine.reduce((a, c) => a + (progress.get(c.id) ?? 0), 0) / mine.length) : 0;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="royal" title="كورساتي" mini side={<Ring pct={avg} bottom="متوسط التقدم" onDark />}
        sub="كمّلي من مكان ما وقفتي. كل درس ليه 3 مشاهدات."
        figs={[{ value: mine.length, label: 'كورسات مشتركة فيها' }, { value: mine.reduce((a, c) => a + c.lessonsCount, 0), label: 'درس متاح' }]}
        acts={<>{home.data?.continueLesson && <Button variant="saffron" icon={Play} onClick={() => go(`/s/lessons/${home.data!.continueLesson!.lessonId}`)}>كمّلي آخر درس</Button>}<Button variant="line" icon={ShoppingBag} onClick={() => go('/s/store')}>كورسات جديدة</Button><Button variant="line" icon={Ticket} onClick={() => setRedeem(true)}>عندي كود</Button></>}
      />
      <SecH title="مشتركة فيها" />
      <div className="cgrid stagger" style={{ marginBottom: 32 }}>
        {mine.map((c) => {
          const p = progress.get(c.id) ?? 0;
          return (
            <button key={c.id} type="button" className="ccard lift" onClick={() => go(`/s/courses/${c.id}`)} aria-label={c.title}>
              <CourseCover tone={toneFromColor(c.coverColor)} symbol={c.coverSymbol} />
              <span className="cbody">
                <span className="ct">{c.title}</span><span className="cmeta">{c.lessonsCount} دروس، أ/ أحمد سامي</span>
                <span className="cprog"><span className="lbl"><span>خلّصتي</span><b>{p}%</b></span><span className="tr8"><i className="gx" style={{ width: `${p}%` }} /></span></span>
              </span>
            </button>
          );
        })}
      </div>
      <RedeemSheet open={redeem} onClose={() => setRedeem(false)} onDone={(b) => toast(`اتشحنت المحفظة، رصيدك ${formatMoney(b)}`, { icon: Ticket })} />
    </View>
  );
}

export function StudentCoursePage() {
  const { id = '' } = useParams();
  const q = useCourse(id);
  const go = useGo();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const c = q.data;
  const tone = c ? toneFromColor(c.coverColor) : 'royal';
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Back to="/s/courses" label="كورساتي" />
      {c && (
        <>
          <section className={`cd t-${tone} ${isDarkTone(tone) ? 'on-dark' : 'on-light'}`} style={{ color: TONE_TEXT[tone] }}>
            <span className="bigsym" aria-hidden>{c.coverSymbol}</span><span className="deco-ring" aria-hidden />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <Chip tone="glass" icon={User} style={{ color: 'inherit' }}>أ/ أحمد سامي</Chip>
              <h1 tabIndex={-1}>{c.title}</h1>
              <div className="figs" style={{ marginTop: 18 }}>
                <div className="fig"><span className="fig-v num">{c.lessonsCount}</span><span className="fig-l">درس</span></div>
                <div className="fig"><span className="fig-v num"><CountUp value={c.studentsCount} /></span><span className="fig-l">طالب مشترك</span></div>
                <div className="fig"><span className="fig-v num">{c.rating ?? 'جديد'}</span><span className="fig-l">التقييم</span></div>
              </div>
            </div>
            <div className="cd-acts"><Button variant={isDarkTone(tone) ? 'saffron' : 'ink'} icon={Play} onClick={() => go(`/s/courses/${c.id}/player`)}>ادخلي الكورس</Button></div>
          </section>
          <SecH title="المحتوى" sub={`${c.chapters.length} فصول`} />
          {c.chapters.map((ch, ci) => {
            const o = open[ch.id] ?? ci === 0;
            return (
              <div key={ch.id} className="chap" data-open={o}>
                <button type="button" className="chap-h" aria-expanded={o} onClick={() => setOpen((s) => ({ ...s, [ch.id]: !o }))}>
                  <span className="n">{ci + 1}</span><span><span className="ct">{ch.title}</span><span className="small muted" style={{ display: 'block' }}>{ch.lessons.length} دروس</span></span><ChevronDown className="chev" aria-hidden />
                </button>
                <div className="chap-b">
                  {ch.lessons.map((l) => (
                    <button key={l.id} type="button" className="les row-btn" style={{ width: '100%', textAlign: 'start' }} onClick={() => go(`/s/lessons/${l.id}`)}>
                      <span className="ic chip c-grey" style={{ height: 36, padding: 0, justifyContent: 'center' }}><Play aria-hidden /></span>
                      <span className="t1">{l.title}</span><span className="t2">{l.durationSec ? clock(l.durationSec) : l.type === 'PDF' ? 'ملف' : 'أسئلة'}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </View>
  );
}

/** /s/courses/:id/player — opens the course's first lesson (or the one the student is in the middle of). */
export function CoursePlayerRedirect() {
  const { id = '' } = useParams();
  const q = useCourse(id);
  const home = useStudentHome();
  if (q.isPending || home.isPending) return <View loading><span /></View>;
  const lessons = q.data?.chapters.flatMap((c) => c.lessons) ?? [];
  const resume = home.data?.continueLesson && lessons.find((l) => l.id === home.data!.continueLesson!.lessonId);
  const target = resume ?? lessons[0];
  if (!target) return <View error={q.error}><EmptyState panel icon={Play} title="مفيش دروس لسه">الدروس هتنزل هنا أول ما المستر ينشرها.</EmptyState></View>;
  return <Navigate to={`/s/lessons/${target.id}`} replace />;
}

const SAVE_EVERY_SEC = 15;

/**
 * Lesson player. Playback itself is simulated (no video provider yet); position, completion and the view limit
 * are real: the first play of a visit spends one view, and progress is saved every 15s, on pause and at the end.
 * Notes stay local to this screen (no notes endpoint).
 */
export function PlayerPage() {
  const { lessonId = '' } = useParams();
  const q = useLessonPlayer(lessonId);
  const save = useLessonProgress(lessonId);
  const user = useSessionUser();
  const toast = useToast();
  const go = useGo();
  const d = q.data;
  const total = d?.lesson.durationSec ?? 0;
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const viewStarted = useRef(false);
  const lastSaved = useRef(0);
  const [notes, setNotes] = useState<{ ts: string; t: string }[]>([]);

  useEffect(() => { viewStarted.current = false; lastSaved.current = 0; setPlaying(false); setNotes([]); }, [lessonId]);
  useEffect(() => { if (d) { setT(d.progress.positionSec >= total ? 0 : d.progress.positionSec); lastSaved.current = d.progress.positionSec; } }, [d?.lesson.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = (pos: number, extra: { completed?: boolean; newView?: boolean } = {}) => {
    lastSaved.current = pos;
    return save.mutateAsync({ positionSec: Math.round(pos), ...extra });
  };
  const fail = (x: unknown) => toast(x instanceof HttpError ? x.body.message : 'مقدرناش نحفظ تقدمك', { icon: Lock });

  useEffect(() => {
    if (!playing) return;
    const x = setInterval(() => setT((v) => Math.min(total, v + 1)), 1000);
    return () => clearInterval(x);
  }, [playing, total]);
  useEffect(() => {
    if (!playing) return;
    if (total && t >= total) { setPlaying(false); report(total, { completed: true }).then(() => toast('خلّصتي الدرس', { icon: Check }), fail); return; }
    if (t - lastSaved.current >= SAVE_EVERY_SEC) void report(t).catch(() => undefined);
  }, [t, playing]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = async () => {
    if (!d) return;
    if (!viewStarted.current) {
      if (d.progress.viewsLeft === 0) { toast('خلصت مشاهدات الدرس ده، اطلبي زيادة من المستر', { icon: Lock }); return; }
      try { await report(t, { newView: true }); viewStarted.current = true; } catch (x) { fail(x); return; }
    }
    setPlaying(true);
  };
  const pause = () => { setPlaying(false); if (Math.abs(t - lastSaved.current) >= 1) void report(t).catch(() => undefined); };
  const markDone = () => report(total || t, { completed: true }).then(() => toast('اتعلّم إنه خلص', { icon: Check }), fail);

  const p = d?.progress;
  const maxViews = d?.lesson.maxViews ?? null;
  const idx = d ? d.siblings.findIndex((s) => s.id === d.lesson.id) : -1;
  const next = d && idx >= 0 ? d.siblings[idx + 1] : undefined;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {d && p && (
        <>
          <Back to={`/s/courses/${d.course.id}`} label="رجوع للكورس" />
          <div className="player-grid stagger">
            <div>
              <div className="video" data-playing={playing}>
                <div className="vis"><span className="shape1" /><span className="shape2" /><span className="formula">{d.lesson.type === 'PDF' ? 'PDF' : d.chapter.title}</span></div>
                <span className="wm">{user.phone} {user.name}</span>
                {!playing && <button type="button" className="bigplay" aria-label="شغّل الدرس" onClick={() => void play()}><Play aria-hidden /></button>}
                <div className="vctl">
                  <IconButton label={playing ? 'إيقاف مؤقت' : 'تشغيل'} icon={playing ? Pause : Play} onClick={() => (playing ? pause() : void play())} />
                  <span className="t">{clock(t)} / {clock(total)}</span>
                  <span className="scrub" role="slider" aria-label="مكان الفيديو" aria-valuemin={0} aria-valuemax={total} aria-valuenow={t} aria-valuetext={clock(t)} tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setT((v) => Math.max(0, Math.min(total, v + (e.key === 'ArrowLeft' ? 10 : -10)))); } }}
                    onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setT(Math.round(((r.right - e.clientX) / r.width) * total)); }}>
                    <i style={{ width: `${total ? ((t / total) * 100).toFixed(1) : 0}%` }} />
                  </span>
                  <IconButton label="ملء الشاشة" icon={Maximize} onClick={(e) => void (e.currentTarget.closest('.video') as HTMLElement | null)?.requestFullscreen?.().catch(() => undefined)} />
                </div>
              </div>
              <h1 tabIndex={-1} style={{ fontSize: 'clamp(28px,3vw,32px)', marginTop: 18 }}>{d.lesson.title}</h1>
              <p className="muted">{d.course.title}، {d.chapter.title}</p>
              <div className="att">
                {maxViews !== null ? (
                  <>
                    <span className="dots" aria-hidden>{Array.from({ length: maxViews }, (_, i) => <i key={i} className={i < p.views ? 'used' : undefined} />)}</span>
                    <span style={{ flex: 1 }}><b>{p.viewsLeft ? `باقي لك ${p.viewsLeft} مشاهدات` : 'خلصت المشاهدات'}</b> <span className="small muted">من {maxViews} للدرس ده</span></span>
                  </>
                ) : <span style={{ flex: 1 }}><b>مشاهدات مفتوحة</b> <span className="small muted">الدرس ده من غير حد</span></span>}
                {p.completed ? <Chip tone="mint" icon={Check}>خلّصتيه</Chip> : <Button variant="ghost" size="sm" icon={Check} disabled={save.isPending} onClick={() => void markDone()}>خلّصته</Button>}
                {maxViews !== null && !p.viewsLeft && <Button variant="ghost" size="sm" icon={MessageCircle} onClick={() => go('/s/messages')}>اطلبي زيادة</Button>}
              </div>
              <div className="cprog" style={{ marginTop: 12 }}><span className="lbl"><span>اتفرّجتي على</span><b>{p.progressPct}%</b></span><span className="tr8"><i className="gx" style={{ width: `${p.progressPct}%` }} /></span></div>
              <section className="panel" style={{ marginTop: 18 }}>
                <SecH title="ملاحظاتك" sub="بتتحفظ مع الوقت في الفيديو، على الجهاز ده بس" />
                <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); const i = e.currentTarget.elements.namedItem('note') as HTMLInputElement; if (!i.value.trim()) return; setNotes((n) => [...n, { ts: clock(t), t: i.value.trim() }]); i.value = ''; toast('الملاحظة اتحفظت', { icon: Check }); }}>
                  <label className="sr" htmlFor="noteIn">اكتبي ملاحظة</label>
                  <input id="noteIn" name="note" placeholder="اكتبي ملاحظة عند الدقيقة دي" autoComplete="off" style={{ flex: 1, minWidth: 0, minHeight: 48, borderRadius: 999, border: '1px solid var(--line-2)', background: 'var(--surface)', padding: '0 16px' }} />
                  <Button type="submit" variant="royal" icon={Plus}><span className="bl">ضيفي</span></Button>
                </form>
                <div style={{ marginTop: 10 }}>{notes.map((n, i) => <div key={i} className="note"><span className="ts">{n.ts}</span><span>{n.t}</span></div>)}</div>
              </section>
            </div>
            <aside className="stack">
              <section className="list">
                <div style={{ padding: '16px 16px 8px' }}><h2 style={{ fontSize: 19 }}>{d.chapter.title}</h2><span className="small muted">{formatNumber(d.siblings.length)} دروس</span></div>
                {d.siblings.map((l) => (
                  <button key={l.id} type="button" className={'ch-item row-btn' + (l.completed ? ' done' : '')} aria-current={l.id === d.lesson.id ? 'true' : undefined}
                    onClick={() => { if (l.id !== d.lesson.id) { pause(); go(`/s/lessons/${l.id}`); } }}>
                    <span className="ic">{l.completed ? <Check aria-hidden /> : l.type === 'EXAM' ? <ListChecks aria-hidden /> : <Play aria-hidden />}</span>
                    <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>{l.title}</span><span className="small muted" style={{ direction: 'ltr' }}>{l.durationSec ? clock(l.durationSec) : l.type === 'PDF' ? 'ملف' : 'أسئلة'}</span>
                  </button>
                ))}
              </section>
              {next && <Button variant="royal" block icon={Play} onClick={() => { pause(); go(`/s/lessons/${next.id}`); }}>الدرس اللي بعده</Button>}
              <Button variant="ghost" block icon={MessageCircle} onClick={() => go('/s/messages')}>اسألي المستر</Button>
            </aside>
          </div>
        </>
      )}
    </View>
  );
}
