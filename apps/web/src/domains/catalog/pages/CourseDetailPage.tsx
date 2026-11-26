import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, ChevronDown, Eye, FilePenLine, FileText, ListChecks, MoreHorizontal, Pencil, Play, Plus, Rocket, Trash2, UploadCloud, Video, CheckCircle2, EyeOff } from 'lucide-react';
import type { Chapter, Lesson, LessonType } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { formatNumber, parsePounds, poundsFromPiastres } from '@/shared/lib/money';
import { TONE_TEXT, isDarkTone, toneFromColor } from '@/shared/lib/tone';
import { Back, Button, Chip, CountUp, EmptyState, Field, IconButton, LinkBtn, SecH, Seg, Sheet, Switch, Tabs, View, confetti, useToast } from '@/shared/ui';
import {
  moved, useArchiveCourse, useCourse, useCreateChapter, useCreateLesson, useDeleteChapter, useDeleteCourse, useDeleteLesson, usePublishCourse,
  useReorderChapters, useReorderLessons, useUpdateChapter, useUpdateCourse, useUpdateLesson,
} from '../api/courses';

const TYPE: Record<LessonType, { icon: typeof Play; tone: string; label: string }> = {
  VIDEO: { icon: Play, tone: 'c-royal', label: 'فيديو' },
  EXAM: { icon: ListChecks, tone: 'c-coral', label: 'امتحان' },
  PDF: { icon: FileText, tone: 'c-mint', label: 'ملف' },
  LIVE_RECORDING: { icon: Video, tone: 'c-saffron', label: 'تسجيل لايف' },
};
const dur = (sec: number | null, t: LessonType) => (sec ? `${Math.round(sec / 60)} د` : t === 'PDF' ? 'ملف' : 'أسئلة');

export function CourseDetailPage() {
  const { id = '' } = useParams();
  const q = useCourse(id);
  const publish = usePublishCourse(id);
  const addChapter = useCreateChapter(id);
  const toast = useToast();
  const [tab, setTab] = useState<'content' | 'students' | 'settings'>('content');
  const [adding, setAdding] = useState(false);
  const [openCh, setOpenCh] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<Lesson | null>(null);
  const [chEdit, setChEdit] = useState<Chapter | null>(null);
  const go = useGo();
  const reorderCh = useReorderChapters(id);
  const c = q.data;
  const moveChapter = async (i: number, delta: number) => {
    const ids = moved(c?.chapters.map((x) => x.id) ?? [], i, delta);
    if (!ids) return;
    try { await reorderCh.mutateAsync(ids); } catch (e) { toast(e instanceof HttpError ? e.body.message : 'مقدرناش نغيّر الترتيب', { warn: true }); }
  };

  const doPublish = async () => {
    try {
      await publish.mutateAsync(); await q.refetch();
      confetti(); toast(`«${c!.title}» اتنشر، الطلاب يقدروا يشتركوا دلوقتي`, { icon: Rocket });
    } catch (e) { toast(e instanceof HttpError ? e.body.message : 'مقدرناش ننشر الكورس', { warn: true }); }
  };
  const newChapter = async () => {
    const ch = await addChapter.mutateAsync(`فصل ${(c?.chapters.length ?? 0) + 1} جديد`);
    setOpenCh((o) => ({ ...o, [ch.id]: true }));
    toast('اتضاف فصل جديد، ضيف دروسه', { icon: Plus });
  };

  const tone = c ? toneFromColor(c.coverColor) : 'royal';
  const dark = isDarkTone(tone);
  const pub = c?.state === 'PUBLISHED';

  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Back to="/t/courses" label="كل الكورسات" />
      {c && (
        <>
          <section className={`cd t-${tone} ${dark ? 'on-dark' : 'on-light'}`} style={{ color: TONE_TEXT[tone] }}>
            <span className="bigsym" aria-hidden>{c.coverSymbol}</span><span className="deco-ring" aria-hidden />
            <div style={{ position: 'relative', zIndex: 1 }}>
              {pub ? <Chip tone="glass" icon={Check} style={{ color: 'inherit' }}>منشور للطلاب</Chip> : <Chip tone="ink" icon={Pencil}>مسودة، الطلاب مش شايفينه</Chip>}
              <h1 tabIndex={-1}>{c.title}</h1>
              <div className="figs" style={{ marginTop: 18 }}>
                <div className="fig"><span className="fig-v num">{c.chapters.length}</span><span className="fig-l">فصول</span></div>
                <div className="fig"><span className="fig-v num">{c.lessonsCount}</span><span className="fig-l">دروس</span></div>
                <div className="fig"><span className="fig-v num"><CountUp value={c.studentsCount} /></span><span className="fig-l">طالب مشترك</span></div>
                <div className="fig"><span className="fig-v num">{poundsFromPiastres(c.pricePiastres)}<small>ج</small></span><span className="fig-l">سعر الشهر</span></div>
              </div>
            </div>
            <div className="cd-acts">
              <Button variant={dark ? 'saffron' : 'ink'} icon={Plus} onClick={() => setAdding(true)}>أضف درس</Button>
              <Button variant="line" icon={Eye} onClick={() => go(`/t/courses/${c.id}/preview`)}>شوفه كطالب</Button>
              {!pub && <Button variant={dark ? 'white' : 'ink'} icon={Rocket} onClick={() => void doPublish()} disabled={publish.isPending}>انشر الكورس</Button>}
            </div>
          </section>
          <Tabs label="أقسام الكورس" value={tab} onChange={setTab} tabs={[{ value: 'content', label: 'المحتوى' }, { value: 'students', label: 'الطلاب' }, { value: 'settings', label: 'الإعدادات' }]} />
          <div className="tabpane fade-in" role="tabpanel" key={tab}>
            {tab === 'content' && (
              <>
                <SecH title="الفصول والدروس" action={<LinkBtn icon={Plus} onClick={() => void newChapter()}>فصل جديد</LinkBtn>} />
                {c.chapters.map((ch, ci) => (
                  <ChapterBlock key={ch.id} ch={ch} n={ci + 1} open={openCh[ch.id] ?? ci === 0} onToggle={() => setOpenCh((o) => ({ ...o, [ch.id]: !(o[ch.id] ?? ci === 0) }))} onMenu={setMenu}
                    onEdit={() => setChEdit(ch)} onMove={(d) => void moveChapter(ci, d)} first={ci === 0} last={ci === c.chapters.length - 1} />
                ))}
                {!c.chapters.length && <EmptyState panel title="لسه مفيش فصول">ابدأ بفصل وضيف فيه أول درس.</EmptyState>}
                <Button variant="ghost" block icon={Plus} style={{ marginTop: 14 }} onClick={() => setAdding(true)}>أضف درس</Button>
              </>
            )}
            {tab === 'students' && (pub ? (
              <section className="panel">
                <SecH title="المشتركين" />
                <div className="kpi-row"><div className="kpi"><span className="num">{formatNumber(c.studentsCount)}</span><span className="l">طالب مشترك</span></div><div className="kpi"><span className="num">{c.rating ?? '–'}</span><span className="l">التقييم</span></div><div className="kpi"><span className="num">{poundsFromPiastres(c.monthRevenuePiastres)}</span><span className="l">ج الشهر ده</span></div></div>
              </section>
            ) : (
              <EmptyState panel title="مفيش طلاب لسه" actions={<Button variant="royal" icon={Rocket} onClick={() => void doPublish()}>انشر الكورس</Button>}>انشر الكورس عشان الطلاب يقدروا يشتركوا فيه.</EmptyState>
            ))}
            {tab === 'settings' && <>
              <CourseSettings id={c.id} title={c.title} price={c.pricePiastres} published={pub} />
              <CourseDanger id={c.id} title={c.title} archived={!!c.archived} students={c.studentsCount} onDeleted={() => go('/t/courses')} />
            </>}
          </div>
          <AddLessonSheet open={adding} onClose={() => setAdding(false)} courseId={c.id} courseTitle={c.title} chapters={c.chapters} onAdded={(chId) => { setOpenCh((o) => ({ ...o, [chId]: true })); setTab('content'); }} />
          <LessonMenu courseId={c.id} lesson={menu} chapter={c.chapters.find((ch) => ch.id === menu?.chapterId) ?? null} onClose={() => setMenu(null)} />
          <ChapterSheet courseId={c.id} chapter={chEdit} onClose={() => setChEdit(null)} />
        </>
      )}
    </View>
  );
}

function ChapterBlock({ ch, n, open, onToggle, onMenu, onEdit, onMove, first, last }: {
  ch: Chapter; n: number; open: boolean; onToggle: () => void; onMenu: (l: Lesson) => void; onEdit: () => void; onMove: (delta: number) => void; first: boolean; last: boolean;
}) {
  const views = ch.lessons.reduce((a, l) => a + l.views, 0);
  return (
    <div className="chap" data-open={open}>
      <button type="button" className="chap-h" aria-expanded={open} onClick={onToggle}>
        <span className="n">{n}</span>
        <span><span className="ct">{ch.title}</span><span className="small muted" style={{ display: 'block' }}>{ch.lessons.length} دروس{views ? `، ${formatNumber(views)} مشاهدة` : ''}</span></span>
        <ChevronDown className="chev" aria-hidden />
      </button>
      <div className="chap-b">
        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', padding: '6px 10px' }}>
          <IconButton label={`حرّك ${ch.title} لفوق`} icon={ArrowUp} disabled={first} onClick={() => onMove(-1)} />
          <IconButton label={`حرّك ${ch.title} لتحت`} icon={ArrowDown} disabled={last} onClick={() => onMove(1)} />
          <IconButton label={`عدّل الفصل ${ch.title}`} icon={Pencil} onClick={onEdit} />
        </div>
        {ch.lessons.length ? ch.lessons.map((l) => {
          const t = TYPE[l.type];
          return (
            <div key={l.id} className="les">
              <span className={'ic chip ' + t.tone} style={{ height: 36, padding: 0, justifyContent: 'center' }}><t.icon aria-hidden /></span>
              <span className="t1">{l.title}{l.state === 'DRAFT' && <Chip tone="grey" icon={EyeOff}>مخفي</Chip>}<span className="m">{dur(l.durationSec, l.type)}{l.views ? `، ${formatNumber(l.views)} مشاهدة` : ''}</span></span>
              <span className="t2">{dur(l.durationSec, l.type)}</span>
              <span className="t2" style={{ minWidth: 90, textAlign: 'end' }}>{l.views ? <><Eye aria-hidden style={{ width: 14, height: 14, verticalAlign: -2 }} /> {formatNumber(l.views)}</> : 'لسه'}</span>
              <IconButton label={`خيارات الدرس ${l.title}`} icon={MoreHorizontal} onClick={() => onMenu(l)} />
            </div>
          );
        }) : <div className="empty" style={{ padding: 22 }}><p>الفصل فاضي. ضيف أول درس فيه.</p></div>}
      </div>
    </div>
  );
}

function AddLessonSheet({ open, onClose, courseId, courseTitle, chapters, onAdded }: { open: boolean; onClose: () => void; courseId: string; courseTitle: string; chapters: Chapter[]; onAdded: (chapterId: string) => void }) {
  const create = useCreateLesson(courseId);
  const toast = useToast();
  const [type, setType] = useState<LessonType>('VIDEO');
  const [file, setFile] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title')).trim();
    if (title.length < 2) { setErr('اكتب اسم الدرس'); return; }
    const chapterId = String(fd.get('chapter'));
    const views = String(fd.get('views'));
    await create.mutateAsync({ chapterId, title, type, durationSec: type === 'VIDEO' ? 46 * 60 : null, maxViews: views === 'open' ? null : Number(views) });
    setErr(null); setFile(false); onClose(); onAdded(chapterId);
    toast(`«${title}» اتضاف للكورس`, { icon: CheckCircle2 });
  };
  return (
    <Sheet open={open} onClose={onClose} title={`درس جديد في ${courseTitle}`}>
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <Field id="lesT" label="اسم الدرس" error={err}><input id="lesT" name="title" placeholder="مثلاً: البنزين العطري" aria-invalid={!!err} /></Field>
        <div className="f"><span className="lb" id="lesTyL">نوع الدرس</span>
          <Seg label="نوع الدرس" value={type} onChange={setType} options={[{ value: 'VIDEO', label: 'فيديو' }, { value: 'EXAM', label: 'امتحان' }, { value: 'PDF', label: 'ملف' }]} />
        </div>
        <div className="f-row">
          <Field id="lesC" label="الفصل"><select id="lesC" name="chapter" defaultValue={chapters.at(-1)?.id}>{chapters.map((ch) => <option key={ch.id} value={ch.id}>{ch.title}</option>)}</select></Field>
          <Field id="lesV" label="عدد المشاهدات المسموح"><select id="lesV" name="views" defaultValue="3"><option>2</option><option>3</option><option>5</option><option value="open">مفتوح</option></select></Field>
        </div>
        <button type="button" className={'drop' + (file ? ' ok' : '')} onClick={() => setFile(true)}>
          {file ? <><CheckCircle2 aria-hidden /><b>lesson.mp4</b><span className="small">جاهز يترفع</span></> : <><UploadCloud aria-hidden /><b>اختار ملف {type === 'PDF' ? 'الـ PDF' : 'الفيديو'}</b><span className="small">MP4 لحد 4 جيجا، بيتحمي بعلامة مائية باسم الطالب</span></>}
        </button>
        <Button type="submit" variant="royal" icon={Plus} disabled={create.isPending || !chapters.length}>ضيف الدرس</Button>
      </form>
    </Sheet>
  );
}

function CourseSettings({ id, title, price, published }: { id: string; title: string; price: number; published: boolean }) {
  const update = useUpdateCourse(id);
  const toast = useToast();
  const [sw, setSw] = useState({ store: published, wm: true, qa: true, lock: false });
  const flip = (k: keyof typeof sw, label: string) => (v: boolean) => {
    setSw((s) => ({ ...s, [k]: v }));
    toast((v ? 'اتفعّل: ' : 'اتقفل: ') + label, { undo: v ? undefined : () => setSw((s) => ({ ...s, [k]: true })) });
  };
  const rows: [keyof typeof sw, string, string][] = [
    ['store', 'ظاهر في متجر الطلاب', 'لو قفلته، المشتركين بس هيشوفوه'], ['wm', 'علامة مائية باسم الطالب', 'رقم موبايل الطالب بيظهر على الفيديو'],
    ['qa', 'أسئلة تحت الدروس', 'الطلاب يقدروا يسألوا عند دقيقة معيّنة'], ['lock', 'لازم يحل الواجب قبل الدرس اللي بعده', 'بيقفل الدرس الجاي لحد ما الواجب يتسلّم'],
  ];
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const p = parsePounds(String(fd.get('price')));
    if (p === null) { toast('اكتب سعر صحيح', { warn: true }); return; }
    await update.mutateAsync({ title: String(fd.get('title')).trim(), pricePiastres: p });
    toast('اتحفظت التعديلات', { icon: FilePenLine });
  };
  return (
    <div className="grid-2">
      <section className="list">
        {rows.map(([k, t1, t2]) => (
          <div key={k} className="set-row"><span className="grow"><span className="t1">{t1}</span><span className="t2">{t2}</span></span><Switch label={t1} checked={sw[k]} onChange={flip(k, t1)} /></div>
        ))}
      </section>
      <section className="panel">
        <form className="form" onSubmit={(e) => void save(e)}>
          <Field id="csN" label="اسم الكورس"><input id="csN" name="title" defaultValue={title} /></Field>
          <Field id="csP" label="سعر الشهر (ج)"><input id="csP" name="price" inputMode="numeric" dir="ltr" defaultValue={poundsFromPiastres(price).replace(/,/g, '')} /></Field>
          <Button type="submit" variant="royal" icon={Check} disabled={update.isPending}>احفظ التعديلات</Button>
        </form>
      </section>
    </div>
  );
}

/** Lesson actions: rename + view limit, hide/show, move within the chapter, delete. */
function LessonMenu({ courseId, lesson, chapter, onClose }: { courseId: string; lesson: Lesson | null; chapter: Chapter | null; onClose: () => void }) {
  const update = useUpdateLesson(courseId);
  const del = useDeleteLesson(courseId);
  const reorder = useReorderLessons(courseId);
  const toast = useToast();
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const close = () => { setConfirmDel(false); setErr(null); onClose(); };
  const fail = (e: unknown) => toast(e instanceof HttpError ? e.body.message : 'حصلت مشكلة، جرّب تاني', { warn: true });
  if (!lesson || !chapter) return <Sheet open={false} onClose={close} title="">{null}</Sheet>;
  const idx = chapter.lessons.findIndex((l) => l.id === lesson.id);
  const move = async (delta: number) => {
    const ids = moved(chapter.lessons.map((l) => l.id), idx, delta);
    if (!ids) return;
    try { await reorder.mutateAsync({ chapterId: chapter.id, ids }); close(); } catch (e) { fail(e); }
  };
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get('title') ?? '').trim();
    if (title.length < 2) { setErr('اكتب اسم الدرس'); return; }
    const views = String(fd.get('views'));
    try { await update.mutateAsync({ id: lesson.id, title, maxViews: views === 'open' ? null : Number(views) }); toast('الدرس اتعدّل', { icon: Check }); close(); } catch (x) { fail(x); }
  };
  const toggleHidden = async () => {
    const hide = lesson.state === 'PUBLISHED';
    try { await update.mutateAsync({ id: lesson.id, state: hide ? 'DRAFT' : 'PUBLISHED' }); toast(hide ? 'الدرس اتخفى من الطلاب' : 'الدرس رجع ظاهر للطلاب', { icon: hide ? EyeOff : Eye }); close(); } catch (x) { fail(x); }
  };
  const remove = async () => {
    try { await del.mutateAsync(lesson.id); toast(`«${lesson.title}» اتمسح`, { icon: Trash2 }); close(); } catch (x) { fail(x); }
  };
  return (
    <Sheet open onClose={close} title={lesson.title}>
      <form className="form" onSubmit={(e) => void save(e)} noValidate key={lesson.id}>
        <Field id="elT" label="اسم الدرس" error={err}><input id="elT" name="title" defaultValue={lesson.title} aria-invalid={!!err} /></Field>
        <Field id="elV" label="عدد المشاهدات المسموح">
          <select id="elV" name="views" defaultValue={lesson.maxViews === null ? 'open' : String(lesson.maxViews)}>
            {[...new Set([2, 3, 5, lesson.maxViews ?? 3])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}<option value="open">مفتوح</option>
          </select>
        </Field>
        <Button type="submit" variant="royal" icon={Check} disabled={update.isPending}>احفظ</Button>
      </form>
      <div className="list" style={{ marginTop: 16 }}>
        <button type="button" className="row row-btn" onClick={() => void toggleHidden()}>{lesson.state === 'PUBLISHED' ? <EyeOff aria-hidden /> : <Eye aria-hidden />}<span className="grow">{lesson.state === 'PUBLISHED' ? 'اخفيه من الطلاب' : 'اظهره للطلاب'}</span></button>
        <button type="button" className="row row-btn" disabled={idx <= 0} onClick={() => void move(-1)}><ArrowUp aria-hidden /><span className="grow">حرّكه لفوق</span></button>
        <button type="button" className="row row-btn" disabled={idx >= chapter.lessons.length - 1} onClick={() => void move(1)}><ArrowDown aria-hidden /><span className="grow">حرّكه لتحت</span></button>
        {confirmDel
          ? <button type="button" className="row row-btn" onClick={() => void remove()}><Trash2 aria-hidden /><span className="grow" style={{ color: 'var(--coral-text)' }}>متأكد؟ اضغط تاني للمسح نهائيًا</span></button>
          : <button type="button" className="row row-btn" onClick={() => setConfirmDel(true)}><Trash2 aria-hidden /><span className="grow">امسح الدرس</span></button>}
      </div>
    </Sheet>
  );
}

function ChapterSheet({ courseId, chapter, onClose }: { courseId: string; chapter: Chapter | null; onClose: () => void }) {
  const update = useUpdateChapter(courseId);
  const del = useDeleteChapter(courseId);
  const toast = useToast();
  const [confirmDel, setConfirmDel] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const close = () => { setConfirmDel(false); setErr(null); onClose(); };
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!chapter) return;
    const title = String(new FormData(e.currentTarget).get('title') ?? '').trim();
    if (title.length < 2) { setErr('اكتب اسم الفصل'); return; }
    try { await update.mutateAsync({ id: chapter.id, title }); toast('الفصل اتعدّل', { icon: Check }); close(); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نحفظ'); }
  };
  const remove = async () => {
    if (!chapter) return;
    try { await del.mutateAsync(chapter.id); toast(`«${chapter.title}» اتمسح بدروسه`, { icon: Trash2 }); close(); }
    catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نمسح'); }
  };
  return (
    <Sheet open={!!chapter} onClose={close} title="تعديل الفصل">
      {chapter && (
        <>
          <form className="form" onSubmit={(e) => void save(e)} noValidate key={chapter.id}>
            <Field id="ecT" label="اسم الفصل" error={err}><input id="ecT" name="title" defaultValue={chapter.title} aria-invalid={!!err} /></Field>
            <Button type="submit" variant="royal" icon={Check} disabled={update.isPending}>احفظ</Button>
          </form>
          <div className="list" style={{ marginTop: 16 }}>
            {confirmDel
              ? <button type="button" className="row row-btn" onClick={() => void remove()}><Trash2 aria-hidden /><span className="grow" style={{ color: 'var(--coral-text)' }}>هيتمسح الفصل و{chapter.lessons.length} دروس. اضغط تاني للتأكيد</span></button>
              : <button type="button" className="row row-btn" onClick={() => setConfirmDel(true)}><Trash2 aria-hidden /><span className="grow">امسح الفصل</span></button>}
          </div>
        </>
      )}
    </Sheet>
  );
}

/** Archive (reversible, keeps enrollments) or delete (only when nobody is enrolled). */
function CourseDanger({ id, title, archived, students, onDeleted }: { id: string; title: string; archived: boolean; students: number; onDeleted: () => void }) {
  const archive = useArchiveCourse(id);
  const del = useDeleteCourse(id);
  const toast = useToast();
  const [confirmDel, setConfirmDel] = useState(false);
  const fail = (e: unknown) => toast(e instanceof HttpError ? e.body.message : 'حصلت مشكلة، جرّب تاني', { warn: true });
  return (
    <section className="panel" style={{ marginTop: 18 }}>
      <SecH title="أرشفة أو مسح الكورس" sub={archived ? 'الكورس متأرشف: مش ظاهر في المتجر ولا عند الطلاب' : undefined} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Button variant="ghost" icon={archived ? ArchiveRestore : Archive} disabled={archive.isPending}
          onClick={() => void archive.mutateAsync(!archived).then(() => toast(archived ? `«${title}» رجع من الأرشيف` : `«${title}» اتأرشف`, { icon: Archive }), fail)}>
          {archived ? 'رجّعه من الأرشيف' : 'أرشف الكورس'}
        </Button>
        {confirmDel
          ? <Button variant="coral" icon={Trash2} disabled={del.isPending} onClick={() => void del.mutateAsync().then(() => { toast(`«${title}» اتمسح`, { icon: Trash2 }); onDeleted(); }, (e) => { setConfirmDel(false); fail(e); })}>متأكد؟ امسح نهائيًا</Button>
          : <Button variant="line" icon={Trash2} onClick={() => setConfirmDel(true)}>امسح الكورس</Button>}
      </div>
      {students > 0 && <p className="small muted" style={{ marginTop: 10 }}>فيه {formatNumber(students)} طالب مشترك، فالمسح مش هينفع. استخدم الأرشفة.</p>}
    </section>
  );
}
