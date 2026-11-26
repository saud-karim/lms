import { useState } from 'react';
import { AlarmClock, Check, FilePenLine, Plus, Send, Users } from 'lucide-react';
import { TeacherHomework, type StudentHomework } from '@hessa/contracts';
import { z } from 'zod';
import { HttpError } from '@/app/api/client';
import { usePagedList } from '@/app/api/usePagedList';
import { formatNumber } from '@/shared/lib/money';
import { fmtDayTime } from '@/shared/lib/time';
import { Button, Chip, EmptyState, Field, Hero, MiniBar, Ring, SecH, Sheet, Tabs, View, confetti, useToast } from '@/shared/ui';
import { useCourses } from '@/domains/catalog/api/courses';
import { useCreateHomework, useMyHomework, useSubmitHomework } from '../api/homework';

/* ───────────── student ───────────── */

export function StudentHomeworkPage() {
  const q = useMyHomework();
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [open, setOpen] = useState<StudentHomework | null>(null);
  const hw = q.data ?? [];
  const todo = hw.filter((h) => !h.done), done = hw.filter((h) => h.done);
  const list = tab === 'todo' ? todo : [...done].reverse();
  const pct = hw.length ? Math.round((done.length / hw.length) * 100) : 0;
  const late = todo.filter((h) => h.overdue).length;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="coral" title="الواجبات" mini side={<Ring pct={pct} top={`${done.length}/${hw.length}`} bottom="اتسلّم" />}
        sub={todo.length ? `عندك ${todo.length} واجبات مفتوحة${late ? `، منهم ${late} عدّى ميعادهم` : ''}.` : 'خلّصتي كل الواجبات، برافو.'}
        figs={[{ value: todo.length, label: 'مطلوب' }, { value: done.length, label: 'اتسلّم' }, { value: late, label: 'متأخر' }]} />
      <Tabs label="الواجبات" value={tab} onChange={setTab} tabs={[{ value: 'todo', label: `مطلوب (${todo.length})` }, { value: 'done', label: `اتسلّم (${done.length})` }]} />
      <div className="tabpane fade-in" role="tabpanel" key={tab}>
        <div className="list">
          {list.length ? list.map((h) => <StudentHomeworkRow key={h.id} h={h} onSubmit={() => setOpen(h)} />)
            : <EmptyState title="مفيش واجبات هنا">الواجبات الجديدة بتنزل بعد كل درس.</EmptyState>}
        </div>
      </div>
      <SubmitSheet hw={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function StudentHomeworkRow({ h, onSubmit }: { h: StudentHomework; onSubmit: () => void }) {
  const soon = !h.done && !h.overdue && Date.parse(h.dueAt) - Date.now() < 86400000;
  return (
    <div className="hw">
      <span className="box" style={{ background: h.done ? 'var(--mint)' : h.overdue || soon ? 'var(--coral)' : 'var(--saffron-soft)', color: 'var(--ink)' }}>
        {h.done ? <Check aria-hidden /> : h.overdue || soon ? <AlarmClock aria-hidden /> : <FilePenLine aria-hidden />}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700 }}>{h.title}</div>
        <div className="small muted">{h.courseTitle}، {h.done && h.submittedAt ? 'اتسلّم ' + fmtDayTime(h.submittedAt) : 'آخر ميعاد ' + fmtDayTime(h.dueAt)}</div>
      </div>
      {h.done ? <Chip tone="mint">اتسلّم</Chip> : (
        <>
          {h.overdue && <Chip tone="coral">متأخر</Chip>}
          <Button variant={h.overdue ? 'ghost' : 'royal'} size="sm" icon={Send} onClick={onSubmit}>سلّمي</Button>
        </>
      )}
    </div>
  );
}

function SubmitSheet({ hw, onClose }: { hw: StudentHomework | null; onClose: () => void }) {
  const submit = useSubmitHomework();
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = String(new FormData(e.currentTarget).get('body') ?? '').trim();
    if (!hw) return;
    if (!body) { setErr('اكتبي الحل أو لينك الصورة'); return; }
    try { await submit.mutateAsync({ id: hw.id, body }); setErr(null); onClose(); confetti(); toast('الواجب اتسلّم', { icon: Check }); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نسلّم الواجب، جرّبي تاني'); }
  };
  return (
    <Sheet open={!!hw} onClose={onClose} title={hw?.title ?? 'تسليم الواجب'}>
      <form className="form" onSubmit={(e) => void onSubmit(e)} noValidate>
        {hw?.description && <p className="muted">{hw.description}</p>}
        {hw && <p className="small muted">آخر ميعاد {fmtDayTime(hw.dueAt)}{hw.overdue ? '، هيتسجّل متأخر' : ''}</p>}
        <Field id="hwBody" label="الحل" error={err}><textarea id="hwBody" name="body" rows={6} maxLength={5000} aria-invalid={!!err} /></Field>
        <Button type="submit" variant="royal" icon={Send} disabled={submit.isPending}>سلّمي الواجب</Button>
      </form>
    </Sheet>
  );
}

/* ───────────── teacher ───────────── */

export function TeacherHomeworkPage() {
  const q = usePagedList(['homework', 'teacher'], 'listHomework', z.array(TeacherHomework), 20);
  const [create, setCreate] = useState(false);
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const hw = q.items;
  const openList = hw.filter((h) => !h.late), closed = hw.filter((h) => h.late);
  const missing = closed.reduce((a, h) => a + Math.max(0, h.assigned - h.submissions), 0);
  const rate = hw.length ? Math.round((hw.reduce((a, h) => a + h.submissions, 0) / Math.max(1, hw.reduce((a, h) => a + h.assigned, 0))) * 100) : 0;
  const list = tab === 'open' ? [...openList].reverse() : closed;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="coral" title="الواجبات" mini side={<Ring pct={rate} top={`${rate}%`} bottom="نسبة التسليم" />}
        sub="اعمل واجب لأي كورس، والطلاب المشتركين بيوصلهم إشعار."
        figs={[{ value: openList.length, label: 'مفتوح' }, { value: closed.length, label: 'اتقفل' }, { value: missing, label: 'تسليم ناقص' }]}
        acts={<Button variant="ink" icon={Plus} onClick={() => setCreate(true)}>واجب جديد</Button>} />
      <Tabs label="الواجبات" value={tab} onChange={setTab} tabs={[{ value: 'open', label: `مفتوح (${openList.length})` }, { value: 'closed', label: `اتقفل (${closed.length})` }]} />
      <div className="tabpane fade-in" role="tabpanel" key={tab}>
        <SecH title={tab === 'open' ? 'الواجبات المفتوحة' : 'الواجبات اللي ميعادها عدّى'} />
        <div className="list">
          {list.length ? list.map((h, i) => <TeacherHomeworkRow key={h.id} h={h} i={i} />)
            : <EmptyState title="مفيش واجبات هنا" actions={<Button variant="royal" icon={Plus} onClick={() => setCreate(true)}>واجب جديد</Button>}>ابدأ بواجب على آخر درس.</EmptyState>}
        </div>
        {q.hasNextPage && <Button variant="ghost" block style={{ marginTop: 12 }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>اعرض أكتر ({hw.length} من {q.total})</Button>}
      </div>
      <CreateHomeworkSheet open={create} onClose={() => setCreate(false)} />
    </View>
  );
}

function TeacherHomeworkRow({ h, i }: { h: TeacherHomework; i: number }) {
  const pct = h.assigned ? Math.round((h.submissions / h.assigned) * 100) : 0;
  return (
    <div className="row">
      <span className={'ico-box ' + (h.late ? 'c-grey' : 'c-coral')}><FilePenLine aria-hidden /></span>
      <span className="grow"><span className="t1">{h.title}</span><span className="t2">{h.courseTitle}، آخر ميعاد {fmtDayTime(h.dueAt)}</span></span>
      <MiniBar value={pct} color={pct >= 70 ? 'var(--mint)' : pct >= 40 ? 'var(--saffron)' : 'var(--coral)'} i={i} width={90} />
      <Chip tone="grey" icon={Users}>{formatNumber(h.submissions)}/{formatNumber(h.assigned)}</Chip>
    </div>
  );
}

function CreateHomeworkSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const courses = useCourses();
  const create = useCreateHomework();
  const toast = useToast();
  const [err, setErr] = useState<string | null>(null);
  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get('title') ?? '').trim();
    const due = String(f.get('due') ?? '');
    if (title.length < 3) { setErr('اكتب عنوان للواجب (3 حروف على الأقل)'); return; }
    if (!due) { setErr('حدد آخر ميعاد للتسليم'); return; }
    try {
      await create.mutateAsync({ courseId: String(f.get('course')), title, description: String(f.get('desc') ?? ''), dueAt: new Date(due).toISOString() });
      setErr(null); onClose(); toast('الواجب نزل للطلاب', { icon: Check });
    } catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نعمل الواجب'); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="واجب جديد">
      <form className="form" onSubmit={(e) => void onSubmit(e)} noValidate>
        <Field id="hwC" label="الكورس">
          <select id="hwC" name="course">{courses.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
        </Field>
        <Field id="hwT" label="العنوان"><input id="hwT" name="title" autoComplete="off" placeholder="واجب الألكينات" /></Field>
        <Field id="hwD" label="التفاصيل"><textarea id="hwD" name="desc" rows={3} placeholder="حل أسئلة 1 لـ 15 من الملزمة" /></Field>
        <Field id="hwDue" label="آخر ميعاد" error={err}><input id="hwDue" name="due" type="datetime-local" dir="ltr" aria-invalid={!!err} /></Field>
        <Button type="submit" variant="royal" icon={Plus} disabled={create.isPending || !courses.data?.length}>انشر الواجب</Button>
      </form>
    </Sheet>
  );
}
