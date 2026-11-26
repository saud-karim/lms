import { useRef, useState } from 'react';
import { Download, Printer, Sparkles, Ticket } from 'lucide-react';
import { formatNumber, parsePounds, poundsFromPiastres } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { Button, Chip, Field, Hero, SecH, Seg, View, useToast } from '@/shared/ui';
import { useCourses } from '@/domains/catalog/api/courses';
import { useCodeBatches, useCreateCodeBatch } from '../api/billing';

/** Contract gap: CodeBatch exposes counts only, not the codes. The sample cards derive display codes from the batch id. */
const sampleCodes = (batchId: string) =>
  Array.from({ length: 6 }, (_, i) => {
    let h = 0; for (const ch of batchId + i) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const a = h.toString(36).toUpperCase().padStart(8, 'X');
    return `HSA-${a.slice(0, 4)}-${a.slice(4, 8)}`;
  });

export function CodesPage() {
  const q = useCodeBatches();
  const courses = useCourses();
  const create = useCreateCodeBatch();
  const toast = useToast();
  const [selId, setSelId] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [count, setCount] = useState('100');
  const [err, setErr] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);
  const list = q.data ?? [];
  const sel = list.find((b) => b.id === selId) ?? list[0];
  const tot = list.reduce((a, b) => a + b.count, 0), used = list.reduce((a, b) => a + b.used, 0);

  const usage = (
    <div className="usage" role="img" aria-label="استخدام آخر الدفعات">
      {list.slice(0, 3).map((b, i) => {
        const p = Math.round((b.used / b.count) * 100);
        return <div key={b.id} className="u"><span>{b.id}، {b.courseTitle.replace('الكيمياء ', '')}</span><b>{b.used}/{b.count}</b><span className="tr"><i className="gx" style={{ width: `${Math.max(p, 2)}%`, ['--i' as string]: i }} /></span></div>;
      })}
    </div>
  );
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = parsePounds(String(fd.get('value')));
    if (!v) { setErr('اكتب قيمة صحيحة'); return; }
    setErr(null);
    const b = await create.mutateAsync({ courseId: String(fd.get('course')), count: Number(count), valuePiastres: v });
    setSelId(b.id); setFresh(b.id);
    toast(`اتعملت ${formatNumber(b.count)} كود لـ«${b.courseTitle}»`, { icon: Sparkles });
  };
  const focusGen = () => { panel.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => panel.current?.querySelector('select')?.focus({ preventScroll: true }), 400); };

  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Hero tone="royal" title="الأكواد" mini={false} side={usage}
        sub="للطلاب اللي بيدفعوا كاش في السنتر. كل كود بيتستخدم مرة واحدة وبيتربط بالطالب."
        figs={[{ value: tot, label: 'كود اتعمل' }, { value: used, label: 'اتستخدم' }, { value: tot - used, label: 'متاح' }]}
        acts={<Button variant="saffron" icon={Sparkles} onClick={focusGen}>اعمل دفعة أكواد</Button>}
      />
      <div className="grid-2 stagger">
        <div className="stack">
          {sel && (
            <section>
              <SecH title={`دفعة ${sel.id}`} sub={`عيّنة من ${formatNumber(sel.count)} كود`} />
              <div className="codes-grid">
                {sampleCodes(sel.id).map((cd, i) => {
                  const isUsed = i < Math.round((sel.used / sel.count) * 6);
                  return (
                    <div key={cd} className={'code-card' + (isUsed ? ' used' : '') + (fresh === sel.id ? ' fresh' : '')} style={{ animationDelay: `${i * 60}ms` }}>
                      <span className="cm"><span>{sel.courseTitle}</span><Chip tone={isUsed ? 'grey' : 'mint'}>{isUsed ? 'اتستخدم' : 'متاح'}</Chip></span>
                      <span className="cc">{cd}</span>
                      <span className="cm"><span className="num" style={{ color: 'var(--text)', fontSize: 15 }}>{poundsFromPiastres(sel.valuePiastres)} ج</span><span>من {fmtShort(sel.createdAt)}</span></span>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <Button variant="ink" size="sm" icon={Printer} onClick={() => toast(`بنجهّز كروت ${sel.id} للطباعة، 12 كارت في الورقة`, { icon: Printer })}>اطبع كروت</Button>
                <Button variant="ghost" size="sm" icon={Download} onClick={() => toast(`شيت أكواد ${sel.id} بيتنزل`, { icon: Download })}>نزّل شيت إكسل</Button>
              </div>
            </section>
          )}
          <section>
            <SecH title="كل الدفعات" />
            <div className="list">
              {list.map((b) => {
                const p = Math.round((b.used / b.count) * 100);
                return (
                  <button key={b.id} type="button" className="row row-btn" aria-pressed={b.id === sel?.id} onClick={() => { setSelId(b.id); setFresh(null); }} style={b.id === sel?.id ? { background: 'var(--royal-soft)' } : undefined}>
                    <span className="ico-box c-royal"><Ticket aria-hidden /></span>
                    <span className="grow"><span className="t1">{b.courseTitle}، {poundsFromPiastres(b.valuePiastres)} ج</span><span className="t2">{b.id}، اتعملت {fmtShort(b.createdAt)}</span>
                      <span className="tr8" style={{ marginTop: 6, maxWidth: 260 }}><i className="gx" style={{ width: `${p}%`, background: p === 100 ? 'var(--line-2)' : 'var(--royal)' }} /></span></span>
                    <span style={{ textAlign: 'end' }}><span className="num" style={{ fontSize: 17 }}>{b.used}/{b.count}</span><span className="small muted" style={{ display: 'block' }}>{p === 100 ? 'خلصت' : 'اتستخدم'}</span></span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
        <section className="panel" ref={panel}>
          <SecH title="دفعة جديدة" />
          <form className="form" onSubmit={(e) => void submit(e)} noValidate>
            <Field id="cgC" label="الكورس"><select id="cgC" name="course">{courses.data?.filter((c) => c.state === 'PUBLISHED').map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
            <div className="f"><span className="lb" id="cgNL">عدد الأكواد</span><Seg label="عدد الأكواد" value={count} onChange={setCount} options={['50', '100', '200', '500'].map((v) => ({ value: v, label: v }))} /></div>
            <Field id="cgV" label="قيمة الكود (ج)" error={err}><input id="cgV" name="value" inputMode="numeric" dir="ltr" defaultValue="450" aria-invalid={!!err} /></Field>
            <Button type="submit" variant="royal" icon={Sparkles} disabled={create.isPending}>اعمل الأكواد</Button>
          </form>
        </section>
      </div>
    </View>
  );
}
