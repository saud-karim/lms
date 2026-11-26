import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { AuditEntry, Page } from '@hessa/contracts';
import { api } from '@/app/api/client';
import { fmtDayTime } from '@/shared/lib/time';
import { Button, EmptyState, SecH } from '@/shared/ui';

const AuditPage = Page(AuditEntry);
const LABEL: Record<string, string> = {
  'auth.password_reset': 'استعادة كلمة السر',
  'student.deactivate': 'إيقاف طالب', 'student.reactivate': 'تنشيط طالب',
  'exam.publish': 'نشر امتحان', 'exam.edit': 'تعديل امتحان',
  'attendance.set': 'تسجيل حضور يدوي', 'attendance.edit': 'تعديل حضور',
  'parent.link': 'ربط ولي أمر', 'parent.unlink': 'فك ربط ولي أمر',
  'course.delete': 'مسح كورس',
};

/** OWNER-only list of sensitive actions (GET /audit, paginated). */
export function AuditList() {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['audit', page], queryFn: () => api('auditLog', { query: { page, pageSize: 20 }, schema: AuditPage }), placeholderData: keepPreviousData });
  const d = q.data;
  const pages = d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1;
  return (
    <section style={{ marginTop: 24 }}>
      <SecH title="سجل العمليات" sub={d ? `${d.total} عملية` : undefined} />
      <div className="list">
        {d?.items.length ? d.items.map((e) => (
          <div key={e.id} className="row">
            <span className="ico-box c-grey"><History aria-hidden /></span>
            <span className="grow"><span className="t1">{LABEL[e.action] ?? e.action}</span><span className="t2">{e.actorName ?? 'النظام'}، {fmtDayTime(e.createdAt)}</span></span>
          </div>
        )) : <EmptyState title={q.isPending ? 'بنحمّل...' : 'مفيش عمليات لسه'} />}
      </div>
      {pages > 1 && (
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 12 }}>
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>الأحدث</Button>
          <span className="small muted" style={{ alignSelf: 'center' }}>{page} من {pages}</span>
          <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>الأقدم</Button>
        </div>
      )}
    </section>
  );
}
