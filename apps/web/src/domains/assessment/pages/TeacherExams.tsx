import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarClock, CheckCheck, ChevronLeft, Download, Library, PartyPopper, Pencil, Plus, Radio, Rocket, Save, Search, Send, Trash2, Video, X } from 'lucide-react';
import { ExamSummary, QuestionRequest, type TeacherQuestion } from '@hessa/contracts';
import { z } from 'zod';
import { HttpError } from '@/app/api/client';
import { usePagedList } from '@/app/api/usePagedList';
import { useGo } from '@/app/shell/useGo';
import { formatNumber } from '@/shared/lib/money';
import { fmtDayTime, fmtShort } from '@/shared/lib/time';
import {
  Avatar, Back, Button, Chip, EmptyState, Field, FilterChips, Hero, Hist, IconButton, Ring, SecH, Seg, Sheet, View, confetti, useMorph, useToast,
} from '@/shared/ui';
import { useCourses } from '@/domains/catalog/api/courses';
import {
  useCreateExam, useCreateQuestion, useDeleteQuestion, useExamDetail, useExamResults, usePublishExam, useQuestionBank, useSaveExamDraft,
  useUpdateExam, useUpdateQuestion,
} from '../api/exams';

type St = 'ALL' | ExamSummary['status'];
const DIFF = { EASY: ['سهل', 'mint'], MEDIUM: ['متوسط', 'saffron'], HARD: ['صعب', 'coral'] } as const;
const LETTERS = 'أبجد';

function ExamCard({ e, onOpen }: { e: ExamSummary; onOpen: () => void }) {
  const done = e.status === 'CLOSED', live = e.status === 'OPEN';
  const I = done ? CheckCheck : live ? Radio : CalendarClock;
  return (
    <button type="button" className="ex-card lift" onClick={onOpen}>
      <span className={'ex-ic ' + (done ? 'c-mint' : live ? 'c-coral' : 'c-royal')}><I aria-hidden /></span>
      <span style={{ minWidth: 0 }}>
        <span className="t1">{e.title}</span>
        <span className="t2">
          {done ? <Chip tone="mint">خلص</Chip> : live ? <Chip tone="coral"><span className="live-pulse" />شغّال</Chip> : <Chip tone="royal">{e.status === 'DRAFT' ? 'مسودة' : 'متحدد'}</Chip>}
          <span>{e.courseTitle}</span><span>{fmtDayTime(e.opensAt)}</span><span>{e.questionsCount} سؤال، {e.durationMin} دقيقة</span>
        </span>
      </span>
      <span className="ex-end">
        {done ? <><span className="ex-avg"><span className="num">{e.avgScore ?? '–'}%</span><span className="l">المتوسط</span></span><ChevronLeft aria-hidden /></>
          : live ? <span className="ex-avg"><span className="num">{formatNumber(e.submissions)}</span><span className="l">سلّموا</span></span>
            : <span className="btn btn-ghost btn-sm"><Pencil aria-hidden />عدّل</span>}
      </span>
    </button>
  );
}

export function ExamsPage() {
  const q = usePagedList(['exams'], 'listExams', z.array(ExamSummary), 20);
  const go = useGo();
  const toast = useToast();
  const [f, setF] = useState<St>('ALL');
  const list = q.items;
  const lastClosed = list.find((e) => e.status === 'CLOSED');
  const res = useExamResults(lastClosed?.id ?? '');
  const n = (s: St) => list.filter((e) => s === 'ALL' || e.status === s).length;
  const closed = list.filter((e) => e.avgScore !== null);
  const avg = closed.length ? Math.round(closed.reduce((a, e) => a + (e.avgScore ?? 0), 0) / closed.length) : 0;
  const shown = list.filter((e) => f === 'ALL' || e.status === f);
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="mint" title="الامتحانات" mini
        sub={`${n('OPEN')} امتحان شغّال دلوقتي و${n('SCHEDULED')} متحدد. التصحيح أوتوماتيك والنتايج بتوصل لأولياء الأمور.`}
        side={lastClosed && res.data ? <Hist title={lastClosed.title} avg={lastClosed.avgScore ?? 0} dist={res.data.distribution.map((d) => d.count)} onClick={() => go(`/t/exams/${lastClosed.id}/results`)} /> : undefined}
        figs={[{ value: avg, suffix: '%', label: 'متوسط الامتحانات' }, { value: list.reduce((a, e) => a + e.submissions, 0), label: 'تسليم' }, { value: list.length, label: 'امتحان من أول السنة' }]}
        acts={<><Button variant="ink" icon={Plus} onClick={() => go('/t/exams/new')}>امتحان جديد</Button><Button variant="line" icon={Library} onClick={() => go('/t/exams/new')}>بنك الأسئلة</Button></>}
      />
      <div className="sec-h">
        <FilterChips label="حالة الامتحان" value={f} onChange={setF} options={[
          { value: 'ALL', label: 'الكل', count: n('ALL') }, { value: 'OPEN', label: 'شغّال', count: n('OPEN') },
          { value: 'SCHEDULED', label: 'متحدد', count: n('SCHEDULED') }, { value: 'CLOSED', label: 'خلص', count: n('CLOSED') },
        ]} />
      </div>
      <div className="stagger">
        {shown.length ? shown.map((e) => (
          <ExamCard key={e.id} e={e} onOpen={() => (e.status === 'CLOSED' ? go(`/t/exams/${e.id}/results`) : e.status === 'OPEN' ? toast(`${formatNumber(e.submissions)} طالب سلّموا لحد دلوقتي`, { icon: Radio }) : go(`/t/exams/${e.id}/edit`))} />
        )) : <EmptyState panel title="مفيش امتحانات هنا">اعمل امتحان جديد من بنك الأسئلة في دقيقتين.</EmptyState>}
      </div>
      {q.hasNextPage && <Button variant="ghost" block style={{ marginTop: 12 }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>اعرض أكتر ({list.length} من {q.total})</Button>}
    </View>
  );
}

/* ---------------- builder ---------------- */
export function ExamBuilderPage() {
  const { id: editId } = useParams();
  const detail = useExamDetail(editId ?? null);
  const bank = useQuestionBank();
  const courses = useCourses();
  const create = useCreateExam();
  const saveDraft = useSaveExamDraft();
  const update = useUpdateExam(editId ?? '');
  const publishExam = usePublishExam();
  const delQ = useDeleteQuestion();
  const go = useGo();
  const toast = useToast();
  const [qEdit, setQEdit] = useState<z.infer<typeof TeacherQuestion> | 'new' | null>(null);
  const [title, setTitle] = useState('امتحان الألكينات والألكاينات');
  const [courseId, setCourseId] = useState('org');
  const [dur, setDur] = useState('30');
  const [opens, setOpens] = useState('tomorrow');
  const [sel, setSel] = useState<string[]>(['q1', 'q2', 'q8']);
  const [last, setLast] = useState<string | null>(null);
  const [lv, setLv] = useState<'ALL' | keyof typeof DIFF>('ALL');
  const [qq, setQq] = useState('');
  const all = bank.data ?? [];
  const byId = useMemo(() => new Map(all.map((x) => [x.id, x])), [all]);
  const filtered = all.filter((x) => (lv === 'ALL' || x.difficulty === lv) && (!qq.trim() || x.text.includes(qq.trim()) || (x.chapterTitle ?? '').includes(qq.trim())));
  const d = detail.data;
  const locked = !!d && d.attemptsCount > 0;
  const [loadedId, setLoadedId] = useState<string | null>(null);
  useEffect(() => {
    if (!d || loadedId === d.id) return;
    setLoadedId(d.id); setTitle(d.title); setCourseId(d.courseId); setDur(String(d.durationMin)); setSel(d.questionIds);
  }, [d, loadedId]);
  const fail = (e: unknown, fallback: string) => toast(e instanceof HttpError ? e.body.message : fallback, { warn: true });
  const saveEdit = async (andPublish: boolean) => {
    if (!editId || !d) return;
    if (!title.trim()) { toast('اكتب عنوان الامتحان', { warn: true }); return; }
    try {
      await update.mutateAsync({ title: title.trim(), durationMin: Number(dur), ...(locked ? {} : { questionIds: sel }) });
      if (andPublish) await publishExam.mutateAsync(editId);
      toast(andPublish ? 'الامتحان اتنشر' : 'التعديلات اتحفظت', { icon: andPublish ? Rocket : Save });
      go('/t/exams');
    } catch (e) { fail(e, 'مقدرناش نحفظ الامتحان'); }
  };
  const draft = async () => {
    if (!title.trim() || !sel.length) { toast('اكتب العنوان واختار سؤال واحد على الأقل', { warn: true }); return; }
    const opensAt = new Date(opens === 'now' ? Date.now() : Date.now() + 86400000).toISOString();
    try { await saveDraft.mutateAsync({ title: title.trim(), courseId, opensAt, durationMin: Number(dur), questionIds: sel }); toast('اتحفظ كمسودة', { icon: Save }); go('/t/exams'); }
    catch (e) { fail(e, 'مقدرناش نحفظ المسودة'); }
  };
  const removeQ = async (qid: string) => {
    try { await delQ.mutateAsync(qid); setSel((s) => s.filter((x) => x !== qid)); toast('السؤال اتمسح من البنك', { icon: Trash2 }); }
    catch (e) { fail(e, 'مقدرناش نمسح السؤال'); }
  };
  const counts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  sel.forEach((id) => { const d = byId.get(id)?.difficulty; if (d) counts[d]++; });

  const remove = (id: string) => {
    if (locked) { toast('في طلاب بدأوا الامتحان، الأسئلة مقفولة', { warn: true }); return; }
    const at = sel.indexOf(id);
    setSel((s) => s.filter((x) => x !== id));
    toast('السؤال اتشال', { icon: X, undo: () => setSel((s) => { const n = [...s]; n.splice(at, 0, id); return n; }) });
  };
  const publish = async () => {
    if (!title.trim()) { toast('اكتب عنوان الامتحان', { warn: true }); return; }
    if (sel.length < 3) { toast('ضيف 3 أسئلة على الأقل', { warn: true }); return; }
    const opensAt = new Date(opens === 'now' ? Date.now() : Date.now() + 86400000).toISOString();
    await create.mutateAsync({ title: title.trim(), courseId, opensAt, durationMin: Number(dur), questionIds: sel });
    confetti(); toast(`«${title}» اتنشر، وهيفتح ${opens === 'now' ? 'دلوقتي' : 'بكرة'}`, { icon: Rocket });
    go('/t/exams');
  };

  return (
    <View loading={bank.isPending || (!!editId && detail.isPending)} error={bank.error ?? detail.error} onRetry={() => { void bank.refetch(); void detail.refetch(); }}>
      <Back to="/t/exams" label="الامتحانات" />
      <div className="page-h"><div><h1 tabIndex={-1}>{editId ? 'تعديل الامتحان' : 'امتحان جديد'}</h1><p>{locked ? 'في طلاب بدأوا الامتحان: تقدر تعدّل العنوان والمدة بس، الأسئلة مقفولة.' : 'اختار الأسئلة من البنك، وشوف شكلها عند الطالب قبل ما تنشر.'}</p></div></div>
      <div className="grid-2 stagger">
        <div className="stack">
          <section className="panel"><div className="form">
            <Field id="bT" label="عنوان الامتحان"><input id="bT" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <div className="f-row">
              <Field id="bC" label="الكورس"><select id="bC" value={courseId} disabled={!!editId} onChange={(e) => setCourseId(e.target.value)}>{courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
              <Field id="bD" label="المدة"><select id="bD" value={dur} onChange={(e) => setDur(e.target.value)}>{['15', '20', '30', '45', '60'].map((d) => <option key={d} value={d}>{d} دقيقة</option>)}</select></Field>
            </div>
            {!editId && <Field id="bW" label="يفتح"><select id="bW" value={opens} onChange={(e) => setOpens(e.target.value)}><option value="tomorrow">بكرة، نفس الميعاد</option><option value="now">دلوقتي</option></select></Field>}
          </div></section>
          <section>
            <SecH title="أسئلة الامتحان" sub="كده الطالب هيشوفها" />
            {sel.length ? sel.map((id, i) => {
              const x = byId.get(id); if (!x) return null;
              return (
                <div key={id} className={'mcq' + (id === last ? ' new' : '')}>
                  <div className="qh"><span className="qn">{i + 1}</span><span className="qt">{x.text}</span><IconButton label="شيل السؤال" icon={X} onClick={() => remove(id)} /></div>
                  <div className="ops">{x.choices.map((o, j) => <span key={j} className={'op' + (j === x.correctIndex ? ' ok' : '')}><span className="k">{LETTERS.charAt(j)}</span>{o}</span>)}</div>
                </div>
              );
            }) : <EmptyState panel title="لسه مفيش أسئلة">اختار من بنك الأسئلة اللي جنبك.</EmptyState>}
          </section>
        </div>
        <section className="list" style={{ position: 'sticky', top: 90 }}>
          <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--line)' }}>
            <SecH title="بنك الأسئلة" sub={`${all.length} سؤال`} style={{ marginBottom: 8 }} action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => setQEdit('new')}>سؤال جديد</Button>} />
            <div className="field-s" style={{ minWidth: 0, marginBottom: 10 }}><Search aria-hidden /><label className="sr" htmlFor="bQ">دوّر في البنك</label><input id="bQ" placeholder="دوّر بالموضوع أو الكلمة" value={qq} onChange={(e) => setQq(e.target.value)} autoComplete="off" /></div>
            <FilterChips label="الصعوبة" value={lv} onChange={setLv} options={[
              { value: 'ALL', label: 'الكل', count: all.length },
              ...(['EASY', 'MEDIUM', 'HARD'] as const).map((k) => ({ value: k, label: DIFF[k][0], count: all.filter((x) => x.difficulty === k).length })),
            ]} />
          </div>
          <div style={{ maxHeight: '62vh', overflowY: 'auto' }}>
            {filtered.map((x) => {
              const added = sel.includes(x.id);
              return (
                <div key={x.id} className={'qb-item' + (added ? ' added' : '')}>
                  <span className="qt">{x.text}</span>
                  <span className="qm"><Chip tone={DIFF[x.difficulty][1]}>{DIFF[x.difficulty][0]}</Chip>{x.chapterTitle && <Chip tone="grey">{x.chapterTitle}</Chip>}<span className="sp" />
                    <IconButton label={`عدّل السؤال: ${x.text}`} icon={Pencil} onClick={() => setQEdit(x)} />
                    <IconButton label={`امسح السؤال: ${x.text}`} icon={Trash2} onClick={() => void removeQ(x.id)} />
                    {added ? <Chip tone="mint" icon={CheckCheck}>اتضاف</Chip> : <Button variant="ink" size="sm" icon={Plus} disabled={locked} onClick={() => { setSel((s) => [...s, x.id]); setLast(x.id); }}>ضيف</Button>}
                  </span>
                </div>
              );
            })}
            {!filtered.length && <div className="empty"><p>مفيش أسئلة بالفلتر ده.</p></div>}
          </div>
        </section>
      </div>
      <div className="builder-bar">
        <span className="bb-s"><span><b>{sel.length}</b> سؤال</span><span><b>{sel.length * 2}</b> درجة</span><span>{counts.EASY} سهل، {counts.MEDIUM} متوسط، {counts.HARD} صعب</span></span>
        {editId ? (
          <>
            <Button variant="ghost" icon={Save} onClick={() => void saveEdit(false)} disabled={update.isPending}>احفظ التعديلات</Button>
            {d?.state === 'DRAFT' && <Button variant="mint" icon={Rocket} onClick={() => void saveEdit(true)} disabled={update.isPending || publishExam.isPending}>احفظ وانشر</Button>}
          </>
        ) : (
          <>
            <Button variant="ghost" icon={Save} onClick={() => void draft()} disabled={saveDraft.isPending}>احفظ كمسودة</Button>
            <Button variant="mint" icon={Rocket} onClick={() => void publish()} disabled={create.isPending}>انشر الامتحان</Button>
          </>
        )}
      </div>
      <QuestionSheet value={qEdit} onClose={() => setQEdit(null)} />
    </View>
  );
}

/** Create or edit a bank question (MCQ). */
function QuestionSheet({ value, onClose }: { value: z.infer<typeof TeacherQuestion> | 'new' | null; onClose: () => void }) {
  const createQ = useCreateQuestion();
  const updateQ = useUpdateQuestion();
  const toast = useToast();
  const editing = value && value !== 'new' ? value : null;
  const [diff, setDiff] = useState<keyof typeof DIFF>('MEDIUM');
  const [errs, setErrs] = useState<Record<string, string>>({});
  useEffect(() => { setDiff(editing?.difficulty ?? 'MEDIUM'); setErrs({}); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const choices = [0, 1, 2, 3].map((i) => String(f.get('c' + i) ?? '').trim()).filter(Boolean);
    const parsed = QuestionRequest.safeParse({
      text: String(f.get('text') ?? ''), choices, correctIndex: Number(f.get('correct') ?? 0), difficulty: diff,
      chapterTitle: String(f.get('chapter') ?? '').trim() || null,
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      for (const i of parsed.error.issues) m[String(i.path[0])] ??= i.message;
      setErrs(m); return;
    }
    try {
      if (editing) await updateQ.mutateAsync({ id: editing.id, ...parsed.data });
      else await createQ.mutateAsync(parsed.data);
      toast(editing ? 'السؤال اتعدّل' : 'السؤال اتضاف للبنك', { icon: CheckCheck });
      onClose();
    } catch (x) { setErrs({ text: x instanceof HttpError ? x.body.message : 'مقدرناش نحفظ السؤال' }); }
  };
  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? 'تعديل سؤال' : 'سؤال جديد'}>
      {value && (
        <form className="form" onSubmit={(e) => void submit(e)} noValidate key={editing?.id ?? 'new'}>
          <Field id="qT" label="نص السؤال" error={errs.text}><textarea id="qT" name="text" rows={3} defaultValue={editing?.text} aria-invalid={!!errs.text} /></Field>
          {[0, 1, 2, 3].map((i) => (
            <Field key={i} id={'qC' + i} label={`الاختيار ${LETTERS.charAt(i)}${i > 1 ? ' (اختياري)' : ''}`} error={i === 0 ? errs.choices : undefined}>
              <input id={'qC' + i} name={'c' + i} defaultValue={editing?.choices[i] ?? ''} />
            </Field>
          ))}
          <div className="f-row">
            <Field id="qK" label="الإجابة الصح" error={errs.correctIndex}>
              <select id="qK" name="correct" defaultValue={String(editing?.correctIndex ?? 0)}>{[0, 1, 2, 3].map((i) => <option key={i} value={i}>{LETTERS.charAt(i)}</option>)}</select>
            </Field>
            <Field id="qCh" label="الفصل (اختياري)"><input id="qCh" name="chapter" defaultValue={editing?.chapterTitle ?? ''} /></Field>
          </div>
          <div className="f"><span className="lb">الصعوبة</span>
            <Seg label="الصعوبة" value={diff} onChange={setDiff} options={(['EASY', 'MEDIUM', 'HARD'] as const).map((k) => ({ value: k, label: DIFF[k][0] }))} />
          </div>
          <Button type="submit" variant="royal" icon={CheckCheck} disabled={createQ.isPending || updateQ.isPending}>{editing ? 'احفظ السؤال' : 'ضيف للبنك'}</Button>
        </form>
      )}
    </Sheet>
  );
}

/* ---------------- results ---------------- */
export function ExamResultsPage() {
  const { id = '' } = useParams();
  const q = useExamResults(id);
  const toast = useToast();
  const [sent, setSent] = useMorph();
  const [exported, setExported] = useMorph();
  const [cong, setCong] = useMorph();
  const r = q.data;
  const total = r ? r.distribution.reduce((a, d) => a + d.count, 0) : 0;
  const passed = r ? r.distribution.slice(1).reduce((a, d) => a + d.count, 0) : 0;
  const pass = total ? Math.round((passed / total) * 100) : 0;
  const mx = r ? Math.max(1, ...r.distribution.map((d) => d.count)) : 1;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Back to="/t/exams" label="الامتحانات" />
      {r && (
        <>
          <Hero tone="mint" title={r.exam.title} mini side={<Ring pct={pass} bottom="نجحوا" />}
            sub={`${r.exam.courseTitle}، ${fmtShort(r.exam.opensAt)}. ${formatNumber(r.exam.submissions)} طالب سلّموا.`}
            figs={[{ value: r.exam.avgScore ?? 0, suffix: '%', label: 'المتوسط' }, { value: r.top[0]?.score ?? 0, suffix: '%', label: 'أعلى درجة' }, { value: r.exam.submissions, label: 'تسليم' }]}
            acts={<>
              <Button variant="ink" icon={Send} doneLabel={sent} onClick={() => { setSent('النتايج اتبعتت', true); toast(`النتايج اتبعتت لـ${formatNumber(r.exam.submissions)} ولي أمر على واتساب`, { icon: Send }); }}>ابعت النتايج لأولياء الأمور</Button>
              <Button variant="line" icon={Download} doneLabel={exported} onClick={() => { setExported('بيتنزل'); toast('شيت الدرجات بيتنزل', { icon: Download }); }}>شيت الدرجات</Button>
            </>}
          />
          <div className="grid-2 stagger">
            <div className="stack">
              <section className="panel">
                <SecH title="توزيع الدرجات" sub="عدد الطلاب في كل شريحة" />
                <div className="dist" role="img" aria-label={r.distribution.map((d) => `${d.bucket}: ${d.count}`).join('، ')}>
                  {r.distribution.map((d, i) => (
                    <div key={d.bucket} className={'g' + (i === 0 ? ' lo' : i === 1 ? ' mid' : '')}><b>{formatNumber(d.count)}</b><i className="gy" style={{ height: `${Math.round((d.count / mx) * 100)}%`, ['--i' as string]: i }} /><span>{d.bucket}</span></div>
                  ))}
                </div>
              </section>
              {r.hardest[0] && (
                <section className="panel">
                  <SecH title="أصعب سؤال" action={<Chip tone="coral">{r.hardest[0].correctRate}% بس جاوبوه صح</Chip>} />
                  <p style={{ fontWeight: 700, marginBottom: 12, lineHeight: 1.7 }}>{r.hardest[0].questionText}</p>
                  <div className="optbar ok"><span className="k">✓</span><span className="tr"><i className="gx" style={{ width: `${r.hardest[0].correctRate}%` }} /><span>الإجابة الصح</span></span><span className="v">{r.hardest[0].correctRate}%</span></div>
                  <Button variant="ghost" size="sm" icon={Video} style={{ marginTop: 12 }} onClick={() => toast('هنفتحلك تسجيل جديد ويتضاف تحت السؤال', { icon: Video })}>سجّل شرح للسؤال ده</Button>
                </section>
              )}
            </div>
            <section className="list">
              <SecH title="الأوائل" sub={`من ${formatNumber(r.exam.submissions)} طالب`} style={{ padding: '14px 20px 0' }} />
              {r.top.map((t, i) => (
                <div key={t.studentName} className={'lb-row' + (i === 0 ? ' me' : '')}><span className="pos">{i + 1}</span><Avatar name={t.studentName} i={i} /><div style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>{t.studentName}</div><span className="num" style={{ fontSize: 18 }}>{t.score}%</span></div>
              ))}
              <div style={{ padding: '14px 20px' }}>
                <Button variant="ghost" block icon={PartyPopper} doneLabel={cong} onClick={() => { setCong('التهنئة اتبعتت'); confetti(); toast('اتبعتت تهنئة للأوائل وأولياء أمورهم', { icon: PartyPopper }); }}>ابعت تهنئة للأوائل</Button>
              </div>
            </section>
          </div>
        </>
      )}
    </View>
  );
}
