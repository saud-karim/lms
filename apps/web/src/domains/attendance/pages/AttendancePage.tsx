import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CalendarDays, CheckCheck, MapPin, MessageCircle, QrCode, RotateCcw, ScanLine, Send, Smartphone, Square, UserCheck, UserX } from 'lucide-react';
import { z } from 'zod';
import type { StudentRow } from '@hessa/contracts';
import { api, HttpError } from '@/app/api/client';
import { fmtTime } from '@/shared/lib/time';
import { Avatar, Button, Chip, ELEMS, EmptyState, Field, FilterChips, Hero, SecH, View, useMorph, useToast } from '@/shared/ui';
import { useAttendanceRoster, useGroups, useSetAttendance, useStudents } from '@/domains/people/api/people';

const ScanResult = z.object({ studentName: z.string(), present: z.boolean() });
type Row = { id: string; name: string; at: string; late: number; isNew: boolean };

/** QR attendance (simulated camera): each tick scans the next student code of the group via POST /attendance/scan. */
export function AttendancePage() {
  const groups = useGroups();
  const [groupId, setGroupId] = useState('g2');
  const group = groups.data?.find((g) => g.id === groupId);
  const roster = useStudents({ search: '', centerId: group?.centerId ?? '', status: 'ALL' });
  const scan = useMutation({ mutationFn: (b: { groupId: string; studentCode: string }) => api('scanAttendance', { body: b, schema: ScanResult }) });
  const toast = useToast();
  const [on, setOn] = useState(false);
  const [done, setDone] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [hit, setHit] = useState(0);
  const [notified, setNotified] = useState<Set<string>>(new Set());
  const [sentAll, sendAll] = useMorph();
  const list: StudentRow[] = useMemo(() => (roster.data?.pages[0]?.items ?? []).slice(0, 16), [roster.data]);
  const rowsRef = useRef(rows); rowsRef.current = rows;
  const scanRef = useRef(scan.mutate); scanRef.current = scan.mutate;
  const toastRef = useRef(toast); toastRef.current = toast;

  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      const i = rowsRef.current.length;
      const s = list[i];
      if (!s || i >= 13) { setOn(false); setDone(true); toastRef.current(`الحصة اتقفلت: ${list.length - i} غايبين`, { icon: CheckCheck }); return; }
      scanRef.current({ groupId, studentCode: s.code }, {
        onSuccess: () => {
          setRows((r) => [...r.map((x) => ({ ...x, isNew: false })), { id: s.id, name: s.name, at: new Date().toISOString(), late: i >= 10 ? ((3 + i * 2) % 14) + 2 : 0, isNew: true }]);
          setHit((h) => h + 1);
        },
      });
    }, 1300);
    return () => clearInterval(t);
  }, [on, list, groupId]);

  const reset = () => { setRows([]); setDone(false); setOn(false); setNotified(new Set()); };
  const present = rows.filter((r) => !r.late).length, late = rows.filter((r) => r.late).length;
  const absent = done ? list.filter((s) => !rows.some((r) => r.id === s.id)) : [];
  const absentShown = absent.filter((s) => !notified.has(s.id));

  return (
    <View loading={groups.isPending} error={groups.error}>
      <Hero tone="mint" title="الحضور" element={ELEMS.attend}
        sub={`${group?.name ?? ''}. الطلاب بيسجّلوا بالـ QR من الموبايل، والغايب بيوصل لولي أمره رسالة.`}
        figs={[{ raw: String(present), label: 'حاضر' }, { raw: String(late), label: 'متأخر' }, { raw: done ? String(absent.length) : '–', label: 'غايب' }, { raw: String(list.length), label: 'في المجموعة (عيّنة)' }]}
        acts={on ? <Button variant="ink" icon={Square} onClick={() => { setOn(false); setDone(true); }}>وقّف المسح</Button>
          : <><Button variant="ink" icon={ScanLine} disabled={done || !list.length} onClick={() => setOn(true)}>{done ? 'الحصة اتقفلت' : 'ابدأ المسح'}</Button>{done && <Button variant="line" icon={RotateCcw} onClick={reset}>حصة جديدة</Button>}</>}
      />
      <FilterChips label="المجموعة" style={{ marginBottom: 18 }} value={groupId} onChange={(v) => { setGroupId(v); reset(); }}
        options={(groups.data ?? []).map((g) => ({ value: g.id, label: g.name.replace('مجموعة ', ''), icon: MapPin }))} />
      <div className="grid-2 stagger">
        <section className="list">
          <SecH title="اللي سجّلوا" sub={`${rows.length} من ${list.length}`} style={{ padding: '12px 18px 0' }} />
          <div aria-live="polite">
            {rows.length ? [...rows].reverse().map((r, i) => (
              <div key={r.id} className={'att-row' + (r.isNew ? ' new' : '')}>
                <Avatar name={r.name} i={i} />
                <span className="grow"><b style={{ display: 'block' }}>{r.name}</b><span className="small muted">{r.late ? `اتأخر ${r.late} دقيقة` : 'في الميعاد'}</span></span>
                <time dateTime={r.at}>{fmtTime(r.at)}</time>
                <Chip tone={r.late ? 'saffron' : 'mint'}>{r.late ? 'متأخر' : 'حاضر'}</Chip>
              </div>
            )) : <EmptyState title="لسه محدش اتسجّل">دوس «ابدأ المسح» والطلاب يوروا الـ QR بتاعهم من التطبيق.</EmptyState>}
          </div>
        </section>
        <div>
          <section className="scan on-dark" data-on={on}>
            <div className="sec-h" style={{ margin: 0 }}><h2 style={{ fontSize: 19 }}>{on ? 'بنمسح دلوقتي' : 'الماسح'}</h2><Chip tone="glass" icon={Smartphone} style={{ color: 'var(--on-night)' }}>موبايل المساعد</Chip></div>
            <div className="scan-frame">
              <span className="cor c1" /><span className="cor c2" /><span className="cor c3" /><span className="cor c4" /><span className="line" />
              <span className="qr-ic"><QrCode aria-hidden /></span>
              {hit > 0 && on && <span key={hit} className="hit" />}
            </div>
            <p className="small" style={{ color: 'var(--night-muted)', textAlign: 'center' }}>{on ? 'وجّه الكاميرا على كود الطالب' : 'المسح متوقف'}</p>
          </section>
          {done && (
            <section className="panel" style={{ marginTop: 16 }}>
              <SecH title="الغايبين" action={<Chip tone="coral">{absentShown.length} طلاب</Chip>} />
              {absentShown.map((s) => (
                <div key={s.id} className="att-row">
                  <Avatar name={s.name} i={3} /><span className="grow"><b>{s.name}</b></span>
                  <Button variant="ghost" size="sm" icon={MessageCircle} onClick={() => { setNotified((n) => new Set(n).add(s.id)); toast(`اتبعت لولي أمر ${s.name}`, { icon: MessageCircle }); }}><span className="bl">ولي الأمر</span></Button>
                </div>
              ))}
              <Button variant={sentAll ? 'ghost' : 'coral'} block icon={Send} style={{ marginTop: 12 }} doneLabel={sentAll} disabled={!absentShown.length && !sentAll}
                onClick={() => { sendAll('اتبعت لأولياء الأمور', true); toast(`اتبعت لأولياء أمور ${absentShown.length} طلاب`, { icon: Send }); }}>ابعت لولي الأمر، الكل</Button>
            </section>
          )}
        </div>
      </div>
      <ManualAttendance groupId={groupId} />
    </View>
  );
}

const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

/** Manual set/edit of attendance for any past day (every change is audited on the server). */
function ManualAttendance({ groupId }: { groupId: string }) {
  const [date, setDate] = useState(cairoToday());
  const roster = useAttendanceRoster(groupId, date);
  const set = useSetAttendance();
  const toast = useToast();
  const mark = async (studentId: string, name: string, present: boolean) => {
    try { await set.mutateAsync({ groupId, studentId, date, present }); toast(`${name}: ${present ? 'حاضر' : 'غايب'}`, { icon: present ? UserCheck : UserX }); }
    catch (x) { toast(x instanceof HttpError ? x.body.message : 'مقدرناش نسجّل الحضور', { warn: true }); }
  };
  return (
    <section className="list" style={{ marginTop: 24 }}>
      <SecH title="تسجيل يدوي" sub="عدّل حضور أي يوم فات" style={{ padding: '12px 18px 0' }}
        action={<Field id="maDate" label="اليوم"><input id="maDate" type="date" dir="ltr" value={date} max={cairoToday()} onChange={(e) => setDate(e.target.value)} /></Field>} />
      {roster.isPending ? <div className="sk" style={{ height: 120, margin: 18 }} aria-busy="true" />
        : roster.data?.length ? roster.data.map((r, i) => (
          <div key={r.studentId} className="att-row">
            <Avatar name={r.name} i={i} />
            <span className="grow"><b style={{ display: 'block' }}>{r.name}</b><span className="small muted ltr">{r.code}</span></span>
            {r.present === null && <Chip tone="grey" icon={CalendarDays}>مش متسجّل</Chip>}
            <Button size="sm" variant={r.present === true ? 'mint' : 'ghost'} icon={UserCheck} aria-pressed={r.present === true} disabled={set.isPending} onClick={() => void mark(r.studentId, r.name, true)}>حاضر</Button>
            <Button size="sm" variant={r.present === false ? 'coral' : 'ghost'} icon={UserX} aria-pressed={r.present === false} disabled={set.isPending} onClick={() => void mark(r.studentId, r.name, false)}>غايب</Button>
          </div>
        )) : <EmptyState title="مفيش طلاب في المجموعة دي">ضيف طلاب للمجموعة من صفحة الطلاب.</EmptyState>}
    </section>
  );
}
