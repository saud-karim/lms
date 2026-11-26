import { useState } from 'react';
import { Check, Link2, MessageCircle, Pencil, Phone, Power, Send, Unlink, Wallet } from 'lucide-react';
import { LinkParentRequest, UpdateStudentRequest, type StudentProfile } from '@hessa/contracts';
import { HttpError } from '@/app/api/client';
import { useGo } from '@/app/shell/useGo';
import { formatMoney } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { scoreColor } from '@/shared/lib/tone';
import { Avatar, Button, Chip, Field, Sheet, Tabs, confetti, useToast } from '@/shared/ui';
import { useRecordPayment } from '@/domains/billing/api/billing';
import { useConversations, useStartConversation } from '@/domains/communication/api/communication';
import { useGroups, useLinkParent, useSetStudentActive, useStudent, useUnlinkParent, useUpdateStudent } from '../api/people';
import { StatusChip } from './StatusChip';

type Tab = 'grades' | 'att' | 'pay' | 'manage';

/** Student profile sheet: grades / attendance / payments, plus contact and record-payment actions. */
export function StudentSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useStudent(id);
  const [tab, setTab] = useState<Tab>('grades');
  const toast = useToast();
  const record = useRecordPayment();
  const s = q.data;

  const pay = async () => {
    if (!s) return;
    await record.mutateAsync({ studentId: s.id, amountPiastres: 45000, method: 'CASH' });
    confetti();
    toast(`اتسجّل دفع 450 ج من ${s.name}`, { icon: Wallet });
    void q.refetch();
  };

  return (
    <Sheet open={!!id} onClose={onClose} title="ملف الطالب" initialFocus='[role=tab][aria-selected="true"]'>
      {!s ? (
        <div aria-busy="true"><div className="sk" style={{ height: 64, marginBottom: 16 }} /><div className="sk" style={{ height: 180 }} /></div>
      ) : (
        <>
          <div className="st-head">
            <Avatar name={s.name} size="lg" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 19 }}>{s.name}</div>
              <div className="small muted">{[s.centerName, s.groupName].filter(Boolean).join('، ')}</div>
            </div>
            {s.active === false ? <Chip tone="coral" icon={Power}>موقوف</Chip> : <StatusChip status={s.status} />}
          </div>
          <div className="kv">
            <div><span className="num">{s.avgScore ?? '–'}%</span><span className="l">متوسط الدرجات</span></div>
            <div><span className="num">{s.attendanceRate ?? '–'}%</span><span className="l">الحضور</span></div>
            <div><span className="num" style={s.missingHomework ? { color: 'var(--coral-text)' } : undefined}>{s.missingHomework}</span><span className="l">واجبات ناقصة</span></div>
          </div>
          <Tabs label="تفاصيل الطالب" value={tab} onChange={setTab} tabs={[{ value: 'grades', label: 'الدرجات' }, { value: 'att', label: 'الحضور' }, { value: 'pay', label: 'المدفوعات' }, { value: 'manage', label: 'البيانات' }]} />
          <div className="tabpane enter" role="tabpanel" style={{ minHeight: 170 }} key={tab}>
            {tab === 'grades' && (
              <>
                <div className="gbars" role="img" aria-label={`درجات آخر ${s.scores.length} شهور`}>
                  {s.scores.map((x, i) => (
                    <div key={x.label} className="g"><b>{x.score}</b><i className="gy" style={{ height: `${(x.score / x.max) * 100}%`, background: scoreColor(x.score), ['--i' as string]: i }} /><span>{x.label.slice(0, 3)}</span></div>
                  ))}
                </div>
                {s.scores.at(-1) && <p className="small muted" style={{ marginTop: 10 }}>آخر درجة: {s.scores.at(-1)!.score} من {s.scores.at(-1)!.max}</p>}
              </>
            )}
            {tab === 'att' && (
              <>
                <div className="att-grid" role="img" aria-label={`حضر ${s.attendance.filter((a) => a.present).length} من آخر ${s.attendance.length} حصة`}>
                  {s.attendance.map((a) => <i key={a.date} className={a.present ? '' : 'x'} />)}
                </div>
                <div className="legend"><span><i style={{ background: 'var(--mint)' }} />حضر</span><span><i style={{ background: 'var(--coral)' }} />غاب</span></div>
              </>
            )}
            {tab === 'pay' && (
              <div className="list">
                {s.paymentStatus === 'LATE' && (
                  <div className="row"><span className="grow"><span className="t1">اشتراك الشهر ده</span><span className="t2">450 ج، متأخر</span></span>
                    <Button variant="mint" size="sm" icon={Wallet} onClick={() => void pay()} disabled={record.isPending}>سجّل الدفع</Button></div>
                )}
                {s.payments.map((p) => (
                  <div key={p.id} className="row"><span className="grow"><span className="t1">{p.method}</span><span className="t2">{formatMoney(p.amountPiastres)}، {fmtShort(p.paidAt)}</span></span><Chip tone="mint" icon={Check}>اتدفع</Chip></div>
                ))}
              </div>
            )}
            {tab === 'manage' && <ManageStudent s={s} />}
          </div>
          <ParentContact s={s} onOpenManage={() => setTab('manage')} />
        </>
      )}
    </Sheet>
  );
}

/** Message (opens or starts the conversation with the linked parent) and call (tel: link). */
function ParentContact({ s, onOpenManage }: { s: StudentProfile; onOpenManage: () => void }) {
  const go = useGo();
  const convs = useConversations();
  const start = useStartConversation();
  const [draft, setDraft] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (!s.parentId) {
    return (
      <div style={{ marginTop: 18 }}>
        <Button variant="ghost" block icon={Link2} onClick={onOpenManage}>مفيش ولي أمر مربوط، اربط واحد</Button>
      </div>
    );
  }
  const existing = convs.data?.find((c) => c.counterpart.id === s.parentId);
  const message = () => (existing ? go(`/t/messages?c=${existing.id}`) : setDraft(''));
  const send = async () => {
    if (!draft?.trim()) { setErr('اكتب الرسالة'); return; }
    try {
      const t = await start.mutateAsync({ participantId: s.parentId!, subject: `متابعة ${s.name}`, body: draft.trim() });
      go(`/t/messages?c=${t.conversation.id}`);
    } catch (x) { setErr(x instanceof HttpError ? x.body.message : 'مقدرناش نبعت الرسالة'); }
  };
  return (
    <div style={{ marginTop: 18 }}>
      {draft !== null && (
        <div className="form" style={{ marginBottom: 10 }}>
          <Field id="pcMsg" label={`رسالة لـ ${s.parentName ?? 'ولي الأمر'}`} error={err}>
            <textarea id="pcMsg" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} aria-invalid={!!err} />
          </Field>
          <Button variant="royal" icon={Send} onClick={() => void send()} disabled={start.isPending}>ابعت</Button>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Button variant="royal" icon={MessageCircle} onClick={message} disabled={convs.isPending}>{existing ? 'افتح محادثة ولي الأمر' : 'ابعت لولي الأمر'}</Button>
        {s.parentPhone
          ? <a className="btn btn-ghost" href={`tel:${s.parentPhone}`} aria-label={`اتصل بـ ${s.parentName ?? 'ولي الأمر'} على ${s.parentPhone}`}><Phone aria-hidden />اتصل</a>
          : <Button variant="ghost" icon={Phone} disabled>اتصل</Button>}
      </div>
    </div>
  );
}

/** Edit name/grade/group, link/unlink a parent by phone, deactivate/reactivate. */
function ManageStudent({ s }: { s: StudentProfile }) {
  const update = useUpdateStudent(s.id);
  const active = useSetStudentActive(s.id);
  const link = useLinkParent(s.id);
  const unlink = useUnlinkParent(s.id);
  const groups = useGroups();
  const toast = useToast();
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [confirmOff, setConfirmOff] = useState(false);
  const msg = (x: unknown, fb: string) => (x instanceof HttpError ? x.body.message : fb);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const groupId = String(f.get('groupId') ?? '');
    const parsed = UpdateStudentRequest.safeParse({ name: String(f.get('name') ?? '').trim(), grade: String(f.get('grade') ?? '').trim(), groupId: groupId || null });
    if (!parsed.success) { const m: Record<string, string> = {}; for (const i of parsed.error.issues) m[String(i.path[0])] ??= i.message; setErrs(m); return; }
    setErrs({});
    try { await update.mutateAsync(parsed.data); toast('بيانات الطالب اتحفظت', { icon: Check }); } catch (x) { setErrs({ name: msg(x, 'مقدرناش نحفظ') }); }
  };
  const linkParent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get('pname') ?? '').trim();
    const parsed = LinkParentRequest.safeParse({ phone: String(f.get('pphone') ?? '').trim(), ...(name ? { name } : {}) });
    if (!parsed.success) { const m: Record<string, string> = {}; for (const i of parsed.error.issues) m['p' + String(i.path[0])] ??= i.message; setErrs(m); return; }
    setErrs({});
    try { const p = await link.mutateAsync(parsed.data); form.reset(); toast(`${p.name} اتربط كولي أمر${p.temporaryPassword ? `. كلمة السر المؤقتة: ${p.temporaryPassword} (اتبعتت SMS كمان)` : ''}`, { icon: Link2 }); } catch (x) { setErrs({ pphone: msg(x, 'مقدرناش نربط ولي الأمر') }); }
  };
  const toggleActive = async () => {
    const next = s.active === false;
    try { await active.mutateAsync(next); setConfirmOff(false); toast(next ? `${s.name} رجع نشط` : `${s.name} اتوقف ومش هيقدر يدخل`, { icon: Power }); }
    catch (x) { toast(msg(x, 'حصلت مشكلة'), { warn: true }); }
  };
  return (
    <div className="stack" style={{ gap: 18 }}>
      <form className="form" onSubmit={(e) => void save(e)} noValidate aria-label="بيانات الطالب">
        <Field id="msN" label="الاسم" error={errs.name}><input id="msN" name="name" defaultValue={s.name} aria-invalid={!!errs.name} /></Field>
        <div className="f-row">
          <Field id="msG" label="الصف" error={errs.grade}><input id="msG" name="grade" defaultValue={s.grade ?? ''} /></Field>
          <Field id="msGr" label="المجموعة">
            <select id="msGr" name="groupId" defaultValue={s.groupId ?? ''}><option value="">من غير مجموعة</option>{groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          </Field>
        </div>
        <Button type="submit" variant="royal" icon={Pencil} disabled={update.isPending}>احفظ البيانات</Button>
      </form>
      <section>
        <div className="small muted" style={{ marginBottom: 8 }}>ولي الأمر</div>
        {s.parentId ? (
          <div className="row"><span className="grow"><span className="t1">{s.parentName}</span><span className="t2 ltr">{s.parentPhone}</span></span>
            <Button variant="ghost" size="sm" icon={Unlink} disabled={unlink.isPending} onClick={() => void unlink.mutateAsync(s.parentId!).then(() => toast('ولي الأمر اتفك ربطه', { icon: Unlink }), (x) => toast(msg(x, 'حصلت مشكلة'), { warn: true }))}>فك الربط</Button>
          </div>
        ) : (
          <form className="form" onSubmit={(e) => void linkParent(e)} noValidate aria-label="ربط ولي أمر">
            <div className="f-row">
              <Field id="msPP" label="موبايل ولي الأمر" error={errs.pphone}><input id="msPP" name="pphone" dir="ltr" inputMode="tel" aria-invalid={!!errs.pphone} /></Field>
              <Field id="msPN" label="الاسم (لو حساب جديد)" error={errs.pname}><input id="msPN" name="pname" /></Field>
            </div>
            <p className="small muted">لو الرقم مش متسجّل هنعمله حساب، وكلمة السر الأولى هي رقم الموبايل.</p>
            <Button type="submit" variant="ghost" icon={Link2} disabled={link.isPending}>اربط ولي الأمر</Button>
          </form>
        )}
      </section>
      <section>
        {s.active === false
          ? <Button variant="mint" icon={Power} onClick={() => void toggleActive()} disabled={active.isPending}>رجّع الطالب نشط</Button>
          : confirmOff
            ? <Button variant="coral" icon={Power} onClick={() => void toggleActive()} disabled={active.isPending}>متأكد؟ الطالب مش هيقدر يدخل</Button>
            : <Button variant="line" icon={Power} onClick={() => setConfirmOff(true)}>وقّف الطالب</Button>}
      </section>
    </div>
  );
}
