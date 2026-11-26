import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarClock, CheckCheck, Flag, Play, Send, Timer, Trophy, X, Zap } from 'lucide-react';
import type { AttemptResult } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { clock, fmtDayTime } from '@/shared/lib/time';
import { Back, Button, Chip, EmptyState, Hero, IconButton, Ring, SecH, Sheet, View, confetti, useToast } from '@/shared/ui';
import { useExams, useStartAttempt, useSubmitAttempt } from '../api/exams';

const LETTERS = 'أبجد';
const resultKey = (examId: string) => ['attempt-result', examId];

export function StudentExamsPage() {
  const q = useExams();
  const go = useGo();
  const qc = useQueryClient();
  const list = q.data ?? [];
  const open = list.filter((e) => e.status === 'OPEN');
  const next = list.filter((e) => e.status === 'SCHEDULED');
  const done = list.filter((e) => e.status === 'CLOSED');
  const mine = list.map((e) => ({ e, r: qc.getQueryData<AttemptResult>(resultKey(e.id)) })).filter((x) => x.r);
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="mint" title="الامتحانات" mini side={<Ring pct={88} bottom="متوسطك" />}
        sub={open.length ? `عندك ${open.length === 1 ? 'امتحان مفتوح' : open.length + ' امتحانات مفتوحة'} دلوقتي${next[0] ? `، و«${next[0].title}» ${fmtDayTime(next[0].opensAt)}` : ''}.` : 'مفيش امتحانات مفتوحة دلوقتي.'}
        figs={[{ value: done.length, label: 'امتحانات خلصت' }, { value: 2, label: 'ترتيبك في آخر امتحان' }, { value: 100, suffix: '%', label: 'أعلى درجة' }]}
        acts={open[0] && <Button variant="ink" icon={Zap} onClick={() => go(`/s/exams/${open[0]!.id}/attempt`)}>ابدأي {open[0].title}</Button>}
      />
      <div className="grid-2 stagger">
        <div className="stack">
          <section>
            <SecH title="مفتوح دلوقتي" />
            {open.length ? open.map((e) => (
              <div key={e.id} className="ex-card">
                <span className="ex-ic c-coral"><Zap aria-hidden /></span>
                <span style={{ minWidth: 0 }}><span className="t1">{e.title}</span><span className="t2"><Chip tone="coral"><span className="live-pulse" />مفتوح</Chip><span>{e.questionsCount} أسئلة</span><span>{e.durationMin} دقايق</span></span></span>
                <span className="ex-end"><Button variant="ink" size="sm" onClick={() => go(`/s/exams/${e.id}/attempt`)}>ابدأي</Button></span>
              </div>
            )) : <EmptyState panel title="مفيش حاجة مفتوحة">أول ما المستر يفتح امتحان هيظهر هنا.</EmptyState>}
          </section>
          <section>
            <SecH title="الجاية" />
            {next.map((e) => (
              <div key={e.id} className="ex-card">
                <span className="ex-ic c-royal"><CalendarClock aria-hidden /></span>
                <span style={{ minWidth: 0 }}><span className="t1">{e.title}</span><span className="t2"><span>{fmtDayTime(e.opensAt)}</span><span>{e.questionsCount} سؤال، {e.durationMin} دقيقة</span></span></span>
                <span className="ex-end"><Chip tone="royal">قريب</Chip></span>
              </div>
            ))}
          </section>
        </div>
        <section>
          <SecH title="خلصت" />
          <div className="list">
            {mine.map(({ e, r }) => (
              <button key={e.id} type="button" className="row row-btn" onClick={() => go(`/s/exams/${e.id}/result`)}>
                <span className="ico-box c-mint"><CheckCheck aria-hidden /></span><span className="grow"><span className="t1">{e.title}</span><span className="t2">النهارده، راجعي إجاباتك</span></span>
                <span className="num" style={{ fontSize: 18 }}>{r!.score}/{r!.max}</span>
              </button>
            ))}
            {done.map((e) => (
              <div key={e.id} className="row"><span className="ico-box c-mint"><CheckCheck aria-hidden /></span><span className="grow"><span className="t1">{e.title}</span><span className="t2">{fmtDayTime(e.opensAt)}، متوسط الدفعة {e.avgScore}%</span></span></div>
            ))}
          </div>
        </section>
      </div>
    </View>
  );
}

/** Timed attempt with a question navigator; auto-submits when time is up. Leaving asks for confirmation. */
export function AttemptPage() {
  const { id = '' } = useParams();
  const start = useStartAttempt();
  const submit = useSubmitAttempt();
  const exams = useExams();
  const qc = useQueryClient();
  const go = useGo();
  const toast = useToast();
  const [cur, setCur] = useState(0);
  const [ans, setAns] = useState<Record<number, number>>({});
  const [flag, setFlag] = useState<Record<number, boolean>>({});
  const [now, setNow] = useState(Date.now());
  const [exit, setExit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const began = useRef(false);
  const finished = useRef(false);
  const exam = exams.data?.find((e) => e.id === id);

  useEffect(() => { if (!began.current) { began.current = true; start.mutate(id); } }, [id, start]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const a = start.data;
  const left = a ? Math.max(0, Math.round((Date.parse(a.endsAt) - now) / 1000)) : 0;

  const finish = async (auto = false) => {
    if (!a || finished.current) return;
    finished.current = true;
    setConfirmSubmit(false);
    const r = await submit.mutateAsync({ attemptId: a.attemptId, answers: a.questions.map((q, i) => ({ questionId: q.id, choiceIndex: ans[i] ?? null })) });
    qc.setQueryData(resultKey(id), r);
    if (auto) toast('الوقت خلص، الامتحان اتسلّم لوحده', { icon: Timer, warn: true });
    go(`/s/exams/${id}/result`, { replace: true });
    if (r.score >= r.max - 1) setTimeout(confetti, 350);
  };
  useEffect(() => { if (a && left <= 0) void finish(true); });

  if (start.isError) {
    const msg = start.error instanceof HttpError ? start.error.body.message : 'مقدرناش نفتح الامتحان';
    return <div className="wrap"><Back to="/s/exams" label="الامتحانات" /><EmptyState panel title={msg} actions={<Button variant="royal" onClick={() => go('/s/exams')}>رجوع للامتحانات</Button>} /></div>;
  }
  if (!a) return <View loading />;
  const q = a.questions[cur]!;
  const answered = Object.keys(ans).length;
  return (
    <div className="wrap view enter">
      <div className="ex-top in">
        <IconButton label="اخرجي من الامتحان" icon={X} onClick={() => setExit(true)} />
        <div className="grow"><h1 style={{ fontSize: 24 }} tabIndex={-1}>{exam?.title ?? 'الامتحان'}</h1><span className="small muted">{exam?.courseTitle}، محاولة واحدة</span></div>
        <span className={'timer' + (left < 60 ? ' low' : '')} role="timer" aria-label={`الوقت الباقي ${clock(left)}`}><Timer aria-hidden /><span>{clock(left)}</span></span>
      </div>
      <div className="ex-layout in" style={{ ['--d' as string]: 1 }}>
        <div>
          <div className="ex-prog" aria-hidden><i style={{ width: `${(answered / a.questions.length) * 100}%` }} /></div>
          <div className="q-card fade-in" key={cur}>
            <span className="qno">سؤال {cur + 1} من {a.questions.length}</span>
            <h2>{q.text}</h2>
            <div role="radiogroup" aria-label="الاختيارات">
              {q.choices.map((o, j) => (
                <button key={j} type="button" className="opt" role="radio" aria-checked={ans[cur] === j} onClick={() => setAns((s) => ({ ...s, [cur]: j }))}>
                  <span className="k">{LETTERS.charAt(j)}</span><span>{o}</span>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 14, flexWrap: 'wrap' }}>
              <Button variant="ghost" icon={ArrowRight} disabled={cur === 0} onClick={() => setCur((c) => c - 1)}>السابق</Button>
              <Button variant="ghost" icon={Flag} aria-pressed={!!flag[cur]} onClick={() => setFlag((f) => ({ ...f, [cur]: !f[cur] }))}>{flag[cur] ? 'متعلّم للمراجعة' : 'علّمي للمراجعة'}</Button>
              {cur < a.questions.length - 1
                ? <Button variant="ink" onClick={() => setCur((c) => c + 1)}>التالي<ArrowLeft aria-hidden /></Button>
                : <Button variant="mint" icon={Send} onClick={() => setConfirmSubmit(true)}>سلّمي</Button>}
            </div>
          </div>
        </div>
        <aside className="panel">
          <SecH title={<span style={{ fontSize: 17 }}>الأسئلة</span>} sub={<><span>{answered}</span> من {a.questions.length}</>} style={{ minHeight: 0 }} />
          <div className="navq">
            {a.questions.map((_, i) => (
              <button key={i} type="button" className={ans[i] !== undefined ? 'ans' : ''} aria-current={i === cur ? 'true' : undefined} onClick={() => setCur(i)}
                aria-label={`سؤال ${i + 1}${ans[i] !== undefined ? '، متجاوب' : ''}${flag[i] ? '، متعلّم' : ''}`}>{i + 1}{flag[i] && <span className="fl" />}</button>
            ))}
          </div>
          <div className="legend"><span><i style={{ background: 'var(--royal)' }} />اتجاوب</span><span><i style={{ background: 'var(--coral)', borderRadius: '50%' }} />للمراجعة</span></div>
          <Button variant="mint" block icon={Send} style={{ marginTop: 16 }} onClick={() => setConfirmSubmit(true)}>سلّمي الامتحان</Button>
        </aside>
      </div>
      <Sheet open={confirmSubmit} onClose={() => setConfirmSubmit(false)} title="تسلّمي الامتحان؟">
        <p>{answered < a.questions.length ? `فاضل ${a.questions.length - answered} أسئلة من غير إجابة.` : 'جاوبتي على كل الأسئلة.'} بعد التسليم مش هتقدري تعدّلي.</p>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <Button variant="mint" icon={Send} style={{ flex: 1 }} onClick={() => void finish()} disabled={submit.isPending}>سلّمي</Button>
          <Button variant="ghost" onClick={() => setConfirmSubmit(false)}>راجعي الأول</Button>
        </div>
      </Sheet>
      <Sheet open={exit} onClose={() => setExit(false)} title="تخرجي من الامتحان؟">
        <p>الوقت شغّال ومش هيقف. لو خرجتي إجاباتك هتتسلّم زي ما هي.</p>
        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <Button variant="coral" style={{ flex: 1 }} onClick={() => { setExit(false); void finish(); }}>سلّمي واخرجي</Button>
          <Button variant="ghost" onClick={() => setExit(false)}>كمّلي</Button>
        </div>
      </Sheet>
    </div>
  );
}

export function AttemptResultPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const go = useGo();
  const exams = useExams();
  const r = qc.getQueryData<AttemptResult>(resultKey(id));
  const exam = exams.data?.find((e) => e.id === id);
  if (!r) return <div className="wrap"><Back to="/s/exams" label="الامتحانات" /><EmptyState panel title="مفيش نتيجة محفوظة للامتحان ده" actions={<Button variant="royal" onClick={() => go('/s/exams')}>رجوع للامتحانات</Button>}>النتيجة بتظهر هنا بعد ما تسلّمي من نفس الجهاز.</EmptyState></div>;
  const pct = Math.round((r.score / r.max) * 100);
  return (
    <View>
      <Back to="/s/exams" label="الامتحانات" />
      <Hero tone="mint" mini title={pct >= 80 ? 'برافو يا مريم!' : pct >= 50 ? 'كويس، بس فيه حاجات تتراجع' : 'محتاجة نراجع الدرس تاني'}
        sub={`${exam?.title ?? ''}. الإجابات الصح والغلط تحت.`}
        side={<Ring pct={pct} top={`${r.score}/${r.max}`} bottom={`${pct}%`} />}
        figs={[{ value: r.score, label: 'صح' }, { value: r.max - r.score, label: 'غلط' }, { raw: <span className="ltr">+{r.score * 10}</span>, label: 'نقطة كسبتيها' }]}
        acts={<><Button variant="ink" icon={Play} onClick={() => go('/s/courses')}>راجعي الدرس</Button><Button variant="line" icon={Trophy} onClick={() => go('/s/rank')}>شوفي الترتيب</Button></>}
      />
      <SecH title="مراجعة الإجابات" />
      <div className="stagger">
        {r.review.map((x, i) => {
          const ok = x.chosen === x.correct;
          return (
            <div key={x.questionId} className="mcq">
              <div className="qh"><span className="qn">{i + 1}</span><span className="qt">{x.text}</span></div>
              <div className="ops">{x.choices.map((o, j) => <span key={j} className={'op' + (j === x.correct ? ' ok' : j === x.chosen ? ' bad' : '')}><span className="k">{LETTERS.charAt(j)}</span>{o}</span>)}</div>
              <p className="small" style={{ marginTop: 10, color: ok ? 'var(--mint-text)' : 'var(--coral-text)', fontWeight: 700 }}>{x.chosen === null ? 'ما جاوبتيش' : ok ? 'إجابة صح' : 'إجابتك غلط'}</p>
            </div>
          );
        })}
      </div>
    </View>
  );
}
