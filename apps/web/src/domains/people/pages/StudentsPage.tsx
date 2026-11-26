import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Clock, FilterX, MapPin, ScanLine, Search, SearchX, UserPlus, X } from 'lucide-react';
import { CreateStudentRequest, StudentStatus as StatusEnum, type StudentRow, type StudentStatus } from '@hessa/contracts';
import { useGo } from '@/app/shell/useGo';
import { formatNumber } from '@/shared/lib/money';
import { scoreColor } from '@/shared/lib/tone';
import {
  Avatar, Button, Chip, EmptyState, Field, FilterChips, Hero, MiniBar, ResponsiveTable, SegmentBar, SegmentLegend, Sheet, View, useToast,
  type Segment,
} from '@/shared/ui';
import { HttpError } from '@/app/api/client';
import { useCenters, useCreateStudent, useGroups, useStudentCounts, useStudents, type StudentFilter } from '../api/people';
import { StatusChip } from '../components/StatusChip';
import { StudentSheet } from '../components/StudentSheet';

type F = StudentStatus | 'ALL';
const STATUS_OPTS: { value: F; label: string }[] = [
  { value: 'ALL', label: 'الكل' }, { value: 'AT_RISK', label: 'في خطر' }, { value: 'FOLLOW_UP', label: 'تابعه' },
  { value: 'LATE_PAYMENT', label: 'متأخر في الدفع' }, { value: 'REGULAR', label: 'منتظم' },
];
const SEG_KEYS: { key: StudentStatus; label: string; color: string }[] = [
  { key: 'REGULAR', label: 'منتظم', color: 'var(--mint)' },
  { key: 'LATE_PAYMENT', label: 'متأخر في الدفع', color: 'var(--saffron)' },
  { key: 'AT_RISK', label: 'في خطر', color: 'var(--coral)' },
];

function useDebounced<T>(v: T, ms = 250) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

export function StudentsPage() {
  const [sp, setSp] = useSearchParams();
  const status = (StatusEnum.safeParse(sp.get('status')).success ? sp.get('status') : 'ALL') as F;
  const centerId = sp.get('center') ?? '';
  const [search, setSearch] = useState(sp.get('q') ?? '');
  const q = useDebounced(search);
  const filter: StudentFilter = { search: q, centerId, status };
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v && v !== 'ALL') n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };

  const centers = useCenters();
  const list = useStudents(filter);
  const centerIds = useMemo(() => ['', ...(centers.data ?? []).map((c) => c.id)], [centers.data]);
  const counts = useStudentCounts(filter, STATUS_OPTS.map((o) => o.value), centerIds);
  const totals = useStudentCounts({ search: '', centerId: '', status: 'ALL' }, ['ALL', ...SEG_KEYS.map((s) => s.key)], []);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const go = useGo();

  const rows = list.data?.pages.flatMap((p) => p.items) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;
  const all = totals.byStatus[0] ?? 0;
  const segments: Segment<StudentStatus>[] = SEG_KEYS.map((s, i) => ({ ...s, count: totals.byStatus[i + 1] ?? 0 }));
  const atRisk = totals.byStatus[3] ?? 0;
  const pick = (k: StudentStatus) => set('status', status === k ? 'ALL' : k);
  const hasF = status !== 'ALL' || !!centerId;
  const clear = () => { setSearch(''); setSp(new URLSearchParams(), { replace: true }); };

  const empty = q.trim() ? (
    <EmptyState icon={SearchX} title={`مفيش طالب اسمه «${q}»${hasF ? ' بالفلتر ده' : ''}`}
      actions={<><Button variant="royal" size="sm" icon={UserPlus} onClick={() => setAdding(/^[\d\s]+$/.test(q) ? '' : q)}>ضيف «{q}»</Button><Button variant="ghost" size="sm" icon={X} onClick={clear}>امسح البحث{hasF ? ' والفلاتر' : ''}</Button></>}>
      اتأكد من الاسم أو رقم الموبايل، أو ضيفه لو لسه مش متسجّل.
    </EmptyState>
  ) : (
    <EmptyState icon={FilterX} title="مفيش طلاب بالفلتر ده" actions={<><Button variant="ghost" size="sm" icon={X} onClick={clear}>امسح الفلاتر</Button><Button variant="royal" size="sm" icon={UserPlus} onClick={() => setAdding('')}>ضيف طالب</Button></>}>
      مفيش حد بالحالة والسنتر اللي اخترتهم.
    </EmptyState>
  );
  const pay = (s: StudentRow) => (s.paymentStatus === 'PAID' ? <Chip tone="mint" icon={Check}>دافع</Chip> : <Chip tone="coral" icon={Clock}>متأخر</Chip>);
  const bar = (v: number | null, i: number) => (v === null ? <span className="small muted">لسه</span> : <MiniBar value={v} color={scoreColor(v)} i={i} />);

  return (
    <View loading={list.isPending && !list.data} error={list.error} onRetry={() => void list.refetch()}>
      <Hero tone="night" title="الطلاب"
        sub={`${formatNumber(all)} طالب في ${Math.max(0, (centers.data?.length ?? 1) - 1)} سناتر وأونلاين. ${atRisk} محتاجين متابعة منك.`}
        below={<SegmentBar segments={segments} active={status} onPick={pick} />}
        figsNode={<SegmentLegend segments={segments} active={status} onPick={pick} total={all} />}
        acts={<><Button variant="saffron" icon={UserPlus} onClick={() => setAdding('')}>ضيف طالب</Button><Button variant="line" icon={ScanLine} onClick={() => go('/t/attendance')}>سجّل حضور</Button></>}
      />
      <div className="toolbar">
        <div className="field-s">
          <Search aria-hidden />
          <label className="sr" htmlFor="stQ">دوّر بالاسم أو رقم الموبايل</label>
          <input id="stQ" type="search" placeholder="دوّر بالاسم أو رقم الموبايل" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
        </div>
        <FilterChips label="الحالة" value={status} onChange={(v) => set('status', v)} options={STATUS_OPTS.map((o, i) => ({ ...o, count: counts.byStatus[i] }))} />
      </div>
      <FilterChips label="السنتر" style={{ marginBottom: 16 }} value={centerId} onChange={(v) => set('center', v)}
        options={centerIds.map((id, i) => ({ value: id, label: id ? centers.data?.find((c) => c.id === id)?.name ?? '' : 'الكل', icon: id ? MapPin : undefined, count: counts.byCenter[i] }))} />
      <div aria-busy={list.isFetching || undefined}>
        <ResponsiveTable rows={rows} rowKey={(s) => s.id} onOpen={(s) => setOpen(s.id)} empty={empty}
          columns={[
            { head: 'الطالب', cell: (s, i) => <span className="nm"><Avatar name={s.name} i={i} /><span>{s.name}<small className="ltr">{s.phone}</small></span></span> },
            { head: 'السنتر والمجموعة', cell: (s) => <>{s.centerName ?? '–'}<div className="small muted">{s.groupName}</div></> },
            { head: 'متوسط الدرجات', cell: (s, i) => bar(s.avgScore, i) },
            { head: 'الحضور', cell: (s, i) => bar(s.attendanceRate, i) },
            { head: 'واجبات ناقصة', className: 'num', cell: (s) => (s.missingHomework ? <span style={{ color: 'var(--coral-text)' }}>{s.missingHomework}</span> : '0') },
            { head: 'الدفع', cell: pay },
            { head: 'الحالة', cell: (s) => <StatusChip status={s.status} /> },
          ]}
          card={(s, i) => (
            <button type="button" className="st-card row-btn" onClick={() => setOpen(s.id)}>
              <Avatar name={s.name} i={i} />
              <span style={{ minWidth: 0 }}><span className="t1" style={{ fontWeight: 700, display: 'block' }}>{s.name}</span><span className="small muted">{[s.centerName, s.groupName].filter(Boolean).join('، ')}</span></span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}><StatusChip status={s.status} /></span>
              <span className="bars2"><span><span className="k">الدرجات</span>{bar(s.avgScore, i)}</span><span><span className="k">الحضور</span>{bar(s.attendanceRate, i)}</span></span>
            </button>
          )}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <p className="small muted" style={{ flex: 1 }}>بيظهر {formatNumber(rows.length)} من {formatNumber(total)} طالب.</p>
          {list.hasNextPage && <Button variant="ghost" size="sm" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>{list.isFetchingNextPage ? 'بنحمّل...' : 'اعرض 25 كمان'}</Button>}
        </div>
      </div>
      <StudentSheet id={open} onClose={() => setOpen(null)} />
      <AddStudentSheet open={adding !== null} initialName={adding ?? ''} onClose={() => setAdding(null)} />
    </View>
  );
}

function AddStudentSheet({ open, initialName, onClose }: { open: boolean; initialName: string; onClose: () => void }) {
  const groups = useGroups();
  const create = useCreateStudent();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parentPhone = String(fd.get('parentPhone') || '').trim();
    const r = CreateStudentRequest.safeParse({ name: String(fd.get('name')).trim(), phone: String(fd.get('phone')).trim(), grade: '3 ث', groupId: String(fd.get('groupId')) || undefined, parentPhone: parentPhone || undefined });
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.path[0] === 'name' ? 'اكتب الاسم ثلاثي على الأقل' : i.message]))); return; }
    setErrors({});
    try {
      const s = await create.mutateAsync(r.data);
      onClose();
      const pw = [s.temporaryPassword && `كلمة السر المؤقتة للطالب: ${s.temporaryPassword}`, s.parentTemporaryPassword && `ولولي الأمر: ${s.parentTemporaryPassword}`].filter(Boolean).join(' — ');
      toast(`اتضاف ${s.name}، وكوده ${s.code}${pw ? `. ${pw} (اتبعتت SMS كمان)` : ''}`, { icon: UserPlus });
    } catch (err) { setErrors({ phone: err instanceof HttpError ? err.body.message : 'حصلت مشكلة' }); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="ضيف طالب">
      <form className="form" onSubmit={(e) => void submit(e)} noValidate>
        <Field id="nsN" label="اسم الطالب" error={errors.name}><input id="nsN" name="name" defaultValue={initialName} required aria-invalid={!!errors.name} /></Field>
        <div className="f-row">
          <Field id="nsP" label="موبايل الطالب" error={errors.phone}><input id="nsP" name="phone" dir="ltr" inputMode="tel" aria-invalid={!!errors.phone} /></Field>
          <Field id="nsPP" label="موبايل ولي الأمر" error={errors.parentPhone}><input id="nsPP" name="parentPhone" dir="ltr" inputMode="tel" /></Field>
        </div>
        <Field id="nsG" label="المجموعة">
          <select id="nsG" name="groupId">{(groups.data ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}<option value="">أونلاين</option></select>
        </Field>
        <Button type="submit" variant="royal" icon={UserPlus} disabled={create.isPending}>ضيف الطالب</Button>
      </form>
    </Sheet>
  );
}
