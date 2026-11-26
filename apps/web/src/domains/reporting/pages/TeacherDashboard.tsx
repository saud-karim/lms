import { useState } from 'react';
import {
  ArrowLeft, CalendarCheck, CalendarPlus, ChevronLeft, FileWarning, ListPlus, Megaphone, Phone, ScanLine, Send, Ticket, TrendingUp, Users, Video,
} from 'lucide-react';
import { useSessionUser } from '@/app/auth/AuthContext';
import { useGo } from '@/app/shell/useGo';
import { formatMoney, formatNumber, poundsFromPiastres, monthLabel } from '@/shared/lib/money';
import { fmtDay, fmtTime } from '@/shared/lib/time';
import { Avatar, Button, Chip, CountUp, HBars, IconButton, LinkBtn, MonthBars, SecH, Sparkline, View, useMorph, useToast } from '@/shared/ui';
import { METHOD_LABEL } from '@/domains/billing/api/billing';
import { useTeacherDashboard } from '../api/reports';
import { useBillingSummary } from '@/domains/billing/api/billing';
import { StudentSheet } from '@/domains/people/components/StudentSheet';
import type { PaymentMethod } from '@hessa/contracts';

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', hour12: false }).format(new Date()));
  return h < 12 ? 'صباح الخير' : 'مساء الخير';
}

export function TeacherDashboardPage() {
  const user = useSessionUser();
  const q = useTeacherDashboard();
  const bs = useBillingSummary();
  const go = useGo();
  const toast = useToast();
  const [reminded, remind] = useMorph();
  const [open, setOpen] = useState<string | null>(null);
  const d = q.data;
  const first = user.name.replace(/^أ\/\s*/, '').split(' ')[0];

  const qa = [
    { label: 'حصة جديدة', icon: CalendarPlus, tone: 'c-coral', to: '/t/live?new=1' },
    { label: 'امتحان جديد', icon: ListPlus, tone: 'c-mint', to: '/t/exams/new' },
    { label: 'كود جديد', icon: Ticket, tone: 'c-royal', to: '/t/codes' },
    { label: 'إعلان', icon: Megaphone, tone: 'c-saffron', to: '' },
    { label: 'سجّل حضور', icon: ScanLine, tone: 'c-grey', to: '/t/attendance' },
  ];

  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {d && (
        <div className="dash">
          <section className="hero stagger o1" aria-label="ملخص النهارده">
            <div className="blk blk-royal on-dark">
              <span className="deco-ring" aria-hidden />
              <h1 className="greet" tabIndex={-1}>{greeting()} يا أستاذ {first}</h1>
              <p className="date">{fmtDay(new Date().toISOString())}</p>
              <p className="todo">
                {d.nextLive ? <>عندك <b>لايف {fmtTime(d.nextLive.startsAt)}</b> مع {d.nextLive.audience.replace('مجموعة ', '')}، و</> : 'عندك '}
                <b>{formatNumber(d.lateHomework)} طالب</b> لسه ما حلّوش الواجب.
              </p>
              <div className="hero-acts">
                <Button variant="saffron" icon={Send} doneLabel={reminded} onClick={() => { remind('اتبعت التذكير', true); toast(`اتبعت تذكير لـ${d.lateHomework} طالب وأولياء أمورهم`, { icon: Send }); }}>
                  ابعت تذكير للـ{d.lateHomework}
                </Button>
                <Button variant="line" icon={Video} style={{ color: '#fff' }} onClick={() => go('/t/live')}>جهّز اللايف</Button>
              </div>
            </div>
            <div className="blk blk-saffron on-light rev">
              <div className="rev-top">
                <div>
                  <p className="rev-lbl">إيراد {d.revenueByMonth.at(-1) ? monthLabel(d.revenueByMonth.at(-1)!.month) : 'الشهر'}</p>
                  <p className="rev-num num"><CountUp value={Math.round(d.monthRevenuePiastres / 100)} /><small>ج</small></p>
                </div>
                <Sparkline values={d.revenueByMonth.map((m) => m.amountPiastres)} />
                <span className="rev-delta"><TrendingUp aria-hidden style={{ width: 14, height: 14 }} />
                  <span className="rd-full">{d.revenueDeltaPct >= 0 ? 'أعلى' : 'أقل'} من الشهر اللي فات بـ{Math.abs(d.revenueDeltaPct)}%</span>
                  <span className="rd-short ltr">{d.revenueDeltaPct >= 0 ? '+' : ''}{d.revenueDeltaPct}%</span>
                </span>
                <IconButton className="rev-go" label="تفاصيل الفلوس" icon={ChevronLeft} onClick={() => go('/t/money')} />
              </div>
              <MonthBars label={`الإيراد آخر ${d.revenueByMonth.length} شهور`} items={d.revenueByMonth.map((m) => ({ label: monthLabel(m.month, true), value: m.amountPiastres }))} />
              <LinkBtn className="rev-link" style={{ color: 'var(--ink)', padding: 0, marginTop: 4, minHeight: 36 }} onClick={() => go('/t/money')}>تفاصيل الفلوس<ArrowLeft aria-hidden /></LinkBtn>
            </div>
          </section>

          <nav className="qa o2" aria-label="إجراءات سريعة">
            {qa.map((x) => (
              <button key={x.label} type="button" onClick={() => (x.to ? go(x.to) : toast('الإعلانات جاية قريب', { icon: Megaphone }))}>
                <span className={'ico-box ' + x.tone}><x.icon aria-hidden /></span>{x.label}
              </button>
            ))}
          </nav>

          <section className="strip o5" aria-label="أرقام سريعة">
            <div><span className="lbl"><Users aria-hidden />طلاب نشطين</span><span className="val num"><CountUp value={d.activeStudents} /></span><Chip tone="mint" style={{ alignSelf: 'flex-start' }}>زيادة {d.newStudentsThisWeek} الأسبوع ده</Chip></div>
            <div><span className="lbl"><CalendarCheck aria-hidden />نسبة الحضور</span><span className="val num"><CountUp value={d.attendanceRate} suffix="%" /></span><span className="small muted">آخر 4 أسابيع</span></div>
            <div><span className="lbl"><FileWarning aria-hidden />واجبات متأخرة</span><span className="val num t"><CountUp value={d.lateHomework} /></span><LinkBtn style={{ minHeight: 32, padding: 0 }} onClick={() => go('/t/students?status=AT_RISK')}>شوفهم</LinkBtn></div>
          </section>

          <div className="grid-2 stagger">
            <div className="stack">
              <section className="o3">
                <SecH title="طلاب محتاجين متابعة" action={<LinkBtn onClick={() => go('/t/students?status=AT_RISK')}>الكل</LinkBtn>} />
                <div className="list">
                  {d.atRisk.map((s, i) => (
                    <div key={s.studentId} className="row">
                      <span className="risk-bar" /><Avatar name={s.name} i={i} />
                      <div className="grow"><span className="t1">{s.name}</span><span className="t2">{s.reason}{s.centerName ? '، ' + s.centerName : ''}</span></div>
                      <div className="row-acts">
                        <Button variant="ghost" size="sm" icon={Phone} aria-label={`كلّم ولي أمر ${s.name}`} onClick={() => toast(`بنتصل بولي أمر ${s.name}`, { icon: Phone })}><span className="bl">ولي الأمر</span></Button>
                        <Button variant="ink" size="sm" icon={ChevronLeft} aria-label={`افتح ملف ${s.name}`} onClick={() => setOpen(s.studentId)}><span className="bl">الملف</span></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
              <section className="o6">
                <SecH title="آخر المدفوعات" action={<LinkBtn onClick={() => go('/t/money')}>كل المدفوعات</LinkBtn>} />
                <div className="list">
                  {d.recentPayments.map((p, i) => (
                    <div key={p.id} className="row">
                      <Avatar name={p.studentName} i={i + 1} />
                      <div className="grow"><span className="t1">{p.studentName}</span><span className="t2">{p.courseTitle ?? 'دفعة'}، {fmtTime(p.paidAt)}</span></div>
                      <div style={{ textAlign: 'end', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                        <span className="num" style={{ fontSize: 17 }}>{formatMoney(p.amountPiastres)}</span>
                        {p.method === 'PENDING'
                          ? <button type="button" className="chip c-coral" style={{ border: 0 }} onClick={() => go('/t/money?status=PENDING')}>متأخر، أكّد الدفع</button>
                          : <Chip tone="mint">{METHOD_LABEL[p.method as PaymentMethod] ?? p.method}</Chip>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <div className="stack">
              <section className="panel o4">
                <SecH title="جدول النهارده" action={<LinkBtn onClick={() => go('/t/live')}>اللايفات</LinkBtn>} />
                <div className="tl">
                  {d.today.map((x, i) => {
                    const now = !x.done && d.today.slice(0, i).every((y) => y.done);
                    return (
                      <div key={x.time + x.title} className={'tl-i' + (now ? ' now' : '')}>
                        <div className="time">{x.time}{now && <> <Chip tone="royal">الجاي</Chip></>}{x.done && <> <Chip tone="grey">خلصت</Chip></>}</div>
                        <div className="what">{x.title}</div><div className="where">{x.subtitle}</div>
                        {now && x.kind === 'LIVE' && d.nextLive && <Button variant="royal" size="sm" icon={Video} style={{ marginTop: 8 }} onClick={() => go(`/t/live/${d.nextLive!.id}/meeting`)}>ابدأ اللايف</Button>}
                      </div>
                    );
                  })}
                </div>
              </section>
              {bs.data && (
                <section className="panel o7">
                  <SecH title="الإيراد حسب السنتر" />
                  <HBars items={bs.data.byCenter.map((c) => ({ label: c.name, value: c.amountPiastres }))} format={(v) => poundsFromPiastres(v) + ' ج'} />
                </section>
              )}
            </div>
          </div>
        </div>
      )}
      <StudentSheet id={open} onClose={() => setOpen(null)} />
    </View>
  );
}
