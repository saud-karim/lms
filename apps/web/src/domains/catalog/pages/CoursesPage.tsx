import { useState } from 'react';
import { Plus, Ticket } from 'lucide-react';
import { CreateCourseRequest } from '@hessa/contracts';
import { useGo } from '@/app/shell/useGo';
import { parsePounds } from '@/shared/lib/money';
import { TONE_TEXT, toneFromColor } from '@/shared/lib/tone';
import { Button, ELEMS, ElementTile, Field, Hero, SecH, Sheet, View, useToast } from '@/shared/ui';
import { useCourses, useCreateCourse } from '../api/courses';
import { AddCourseCard, CourseCard } from '../components/CourseCard';

const COVERS = [
  { sym: 'ΔH', color: '#F4B73F', label: 'ΔH، الحرارية' },
  { sym: 'NaCl', color: '#17A884', label: 'NaCl، الأملاح' },
  { sym: 'Fe', color: '#141A33', label: 'Fe، العناصر الانتقالية' },
  { sym: 'C', color: '#2238C9', label: 'C، الكربون' },
];

export function CoursesPage() {
  const q = useCourses();
  const go = useGo();
  const [adding, setAdding] = useState(false);
  const list = q.data ?? [];
  const pub = list.filter((c) => c.state === 'PUBLISHED');
  const studs = pub.reduce((a, c) => a + c.studentsCount, 0);
  const rev = pub.reduce((a, c) => a + c.monthRevenuePiastres, 0);
  const rated = pub.filter((c) => c.rating !== null);
  const avgRating = rated.length ? (rated.reduce((a, c) => a + (c.rating ?? 0), 0) / rated.length).toFixed(1) : '–';

  const thumbs = (
    <div className="thumbs" role="group" aria-label="افتح كورس">
      {list.slice(0, 5).map((c) => {
        const t = toneFromColor(c.coverColor);
        return <button key={c.id} type="button" className={'t-' + t} style={{ color: TONE_TEXT[t] }} onClick={() => go(`/t/courses/${c.id}`)} aria-label={c.title} title={c.title}><span aria-hidden>{c.coverSymbol}</span></button>;
      })}
    </div>
  );
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="royal" title="الكورسات" mini
        sub={`${list.length} كورسات، ${pub.length} منشورين و${list.length - pub.length} مسودة.`}
        side={<>{thumbs}<ElementTile e={ELEMS.courses} /></>}
        figs={[{ value: studs, label: 'طالب مشترك' }, { value: Math.round(rev / 100), label: 'إيراد الشهر', suffix: 'ج' }, { raw: avgRating, label: 'متوسط التقييم' }]}
        acts={<><Button variant="saffron" icon={Plus} onClick={() => setAdding(true)}>كورس جديد</Button><Button variant="line" icon={Ticket} onClick={() => go('/t/codes')}>الأكواد</Button></>}
      />
      <SecH title="كل الكورسات" sub="مرتبة بالأحدث" />
      <div className="cgrid stagger">
        {list.map((c) => <CourseCard key={c.id} c={c} onOpen={() => go(`/t/courses/${c.id}`)} />)}
        <AddCourseCard onClick={() => setAdding(true)} />
      </div>
      <NewCourseSheet open={adding} onClose={() => setAdding(false)} onCreated={(id) => go(`/t/courses/${id}`)} />
    </View>
  );
}

function NewCourseSheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const create = useCreateCourse();
  const toast = useToast();
  const [err, setErr] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const cover = COVERS.find((c) => c.sym === fd.get('cover')) ?? COVERS[0]!;
    const price = parsePounds(String(fd.get('price')));
    const r = CreateCourseRequest.safeParse({ title: String(fd.get('title')).trim(), grade: '3 ث', pricePiastres: price ?? -1, billing: 'MONTHLY', coverSymbol: cover.sym, coverColor: cover.color });
    if (!r.success || price === null) {
      const m: Record<string, string> = {};
      r.error?.issues.forEach((i) => { m[String(i.path[0])] = i.path[0] === 'title' ? 'اكتب اسم الكورس (3 حروف على الأقل)' : 'اكتب سعر صحيح'; });
      if (price === null) m.pricePiastres = 'اكتب سعر صحيح';
      setErr(m); return;
    }
    setErr({});
    const c = await create.mutateAsync(r.data);
    onClose(); toast(`«${c.title}» اتعمل كمسودة، ضيف دروسه`, { icon: Plus }); onCreated(c.id);
  };
  return (
    <Sheet open={open} onClose={onClose} title="كورس جديد">
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <Field id="ncT" label="اسم الكورس" error={err.title}><input id="ncT" name="title" placeholder="مثلاً: الكيمياء الحرارية" aria-invalid={!!err.title} /></Field>
        <div className="f-row">
          <Field id="ncP" label="سعر الشهر (ج)" error={err.pricePiastres}><input id="ncP" name="price" inputMode="numeric" defaultValue="400" dir="ltr" aria-invalid={!!err.pricePiastres} /></Field>
          <Field id="ncY" label="رمز الغلاف"><select id="ncY" name="cover">{COVERS.map((c) => <option key={c.sym} value={c.sym}>{c.label}</option>)}</select></Field>
        </div>
        <Button type="submit" variant="royal" icon={Plus} disabled={create.isPending}>اعمل الكورس كمسودة</Button>
      </form>
    </Sheet>
  );
}
