import { useState } from 'react';
import { Building2, Check, MapPin, Pencil, Plus, Users } from 'lucide-react';
import { CenterRequest, GroupRequest, type Center, type Group } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { formatNumber } from '@/shared/lib/money';
import { Button, Chip, Field, IconButton, SecH, Sheet, useToast } from '@/shared/ui';
import { useCenters, useGroups, useSaveCenter, useSaveGroup } from '@/domains/people/api/people';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const issues = (e: { issues: { path: (string | number)[]; message: string }[] }) => {
  const m: Record<string, string> = {};
  for (const i of e.issues) m[String(i.path[0])] ??= i.message;
  return m;
};

/** Settings: the academy's centers and groups, with create/edit. */
export function PlacesEditor() {
  const centers = useCenters();
  const groups = useGroups();
  const [center, setCenter] = useState<Center | 'new' | null>(null);
  const [group, setGroup] = useState<Group | 'new' | null>(null);
  return (
    <div className="grid-2 stagger" style={{ marginTop: 24 }}>
      <section>
        <SecH title="السناتر" sub={centers.data ? `${centers.data.length} سناتر` : undefined} action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => setCenter('new')}>سنتر جديد</Button>} />
        <div className="list">
          {centers.data?.map((c) => (
            <div key={c.id} className="row"><span className="ico-box c-royal"><Building2 aria-hidden /></span><span className="grow"><span className="t1">{c.name}</span><span className="t2">{c.address}</span></span>
              <Chip tone="grey" icon={Users}>{formatNumber(c.studentsCount)}</Chip><IconButton label={`عدّل ${c.name}`} icon={Pencil} onClick={() => setCenter(c)} /></div>
          ))}
        </div>
      </section>
      <section>
        <SecH title="المجموعات" sub={groups.data ? `${groups.data.length} مجموعات` : undefined} action={<Button variant="ghost" size="sm" icon={Plus} onClick={() => setGroup('new')}>مجموعة جديدة</Button>} />
        <div className="list">
          {groups.data?.map((g) => (
            <div key={g.id} className="row"><span className="ico-box c-mint"><MapPin aria-hidden /></span><span className="grow"><span className="t1">{g.name}</span><span className="t2">{centers.data?.find((c) => c.id === g.centerId)?.name ?? 'أونلاين'}، {g.schedule}</span></span>
              <Chip tone="grey" icon={Users}>{g.studentsCount}</Chip><IconButton label={`عدّل ${g.name}`} icon={Pencil} onClick={() => setGroup(g)} /></div>
          ))}
        </div>
      </section>
      <CenterSheet value={center} onClose={() => setCenter(null)} />
      <GroupSheet value={group} centers={centers.data ?? []} onClose={() => setGroup(null)} />
    </div>
  );
}

function CenterSheet({ value, onClose }: { value: Center | 'new' | null; onClose: () => void }) {
  const save = useSaveCenter();
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const editing = value && value !== 'new' ? value : null;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = CenterRequest.safeParse({ name: String(f.get('name') ?? ''), address: String(f.get('address') ?? '') });
    if (!parsed.success) { setErrs(issues(parsed.error)); return; }
    try { await save.mutateAsync({ ...parsed.data, id: editing?.id }); toast(editing ? 'السنتر اتعدّل' : 'السنتر اتضاف', { icon: Check }); setErrs({}); onClose(); }
    catch (x) { setErrs({ name: x instanceof HttpError ? x.body.message : 'مقدرناش نحفظ' }); }
  };
  return (
    <Sheet open={!!value} onClose={() => { setErrs({}); onClose(); }} title={editing ? `تعديل ${editing.name}` : 'سنتر جديد'}>
      {value && (
        <form className="form" onSubmit={(e) => void submit(e)} noValidate key={editing?.id ?? 'new'}>
          <Field id="cnN" label="اسم السنتر" error={errs.name}><input id="cnN" name="name" defaultValue={editing?.name} aria-invalid={!!errs.name} /></Field>
          <Field id="cnA" label="العنوان" error={errs.address}><input id="cnA" name="address" defaultValue={editing?.address} /></Field>
          <Button type="submit" variant="royal" icon={Check} disabled={save.isPending}>احفظ</Button>
        </form>
      )}
    </Sheet>
  );
}

function GroupSheet({ value, centers, onClose }: { value: Group | 'new' | null; centers: Center[]; onClose: () => void }) {
  const save = useSaveGroup();
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const editing = value && value !== 'new' ? value : null;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const centerId = String(f.get('centerId') ?? '');
    const parsed = GroupRequest.safeParse({
      name: String(f.get('name') ?? ''), centerId: centerId || null, grade: String(f.get('grade') ?? ''),
      days: f.getAll('days').map(Number), startTime: String(f.get('startTime') ?? ''),
    });
    if (!parsed.success) { setErrs(issues(parsed.error)); return; }
    try { await save.mutateAsync({ ...parsed.data, id: editing?.id }); toast(editing ? 'المجموعة اتعدّلت' : 'المجموعة اتضافت', { icon: Check }); setErrs({}); onClose(); }
    catch (x) { setErrs({ name: x instanceof HttpError ? x.body.message : 'مقدرناش نحفظ' }); }
  };
  return (
    <Sheet open={!!value} onClose={() => { setErrs({}); onClose(); }} title={editing ? `تعديل ${editing.name}` : 'مجموعة جديدة'}>
      {value && (
        <form className="form" onSubmit={(e) => void submit(e)} noValidate key={editing?.id ?? 'new'}>
          <Field id="grN" label="اسم المجموعة" error={errs.name}><input id="grN" name="name" defaultValue={editing?.name} aria-invalid={!!errs.name} /></Field>
          <div className="f-row">
            <Field id="grC" label="السنتر"><select id="grC" name="centerId" defaultValue={editing?.centerId ?? ''}><option value="">أونلاين</option>{centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field id="grG" label="الصف" error={errs.grade}><input id="grG" name="grade" defaultValue="3 ث" /></Field>
          </div>
          <fieldset className="f" style={{ border: 0, padding: 0 }}>
            <legend className="lb">الأيام</legend>
            {errs.days && <span className="small" role="alert" style={{ color: 'var(--coral-text)' }}>{errs.days}</span>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {DAYS.map((d, i) => <label key={d} style={{ display: 'flex', gap: 6, alignItems: 'center', minHeight: 44 }}><input type="checkbox" name="days" value={i} />{d}</label>)}
            </div>
          </fieldset>
          <Field id="grT" label="الساعة" error={errs.startTime}><input id="grT" name="startTime" type="time" dir="ltr" defaultValue="16:00" aria-invalid={!!errs.startTime} /></Field>
          <Button type="submit" variant="royal" icon={Check} disabled={save.isPending}>احفظ</Button>
        </form>
      )}
    </Sheet>
  );
}
