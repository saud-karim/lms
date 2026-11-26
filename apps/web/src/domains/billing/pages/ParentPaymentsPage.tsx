import { useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { ParentWeekly } from '@hessa/contracts';
import { api } from '@/app/api/client';
import { useSessionUser } from '@/app/auth/AuthContext';
import { formatMoney } from '@/shared/lib/money';
import { fmtShort } from '@/shared/lib/time';
import { Avatar, Button, ELEMS, EmptyState, Hero, SecH, View } from '@/shared/ui';
import { PayDuesSheet, type DueItem } from '../components/PayDuesSheet';

/** All dues across the parent's children (read from each child's weekly report). */
export function ParentPaymentsPage() {
  const user = useSessionUser();
  const qs = useQueries({
    queries: user.children.map((k) => ({ queryKey: ['reports', 'parent', k.id], queryFn: () => api('parentWeekly', { params: { childId: k.id }, schema: ParentWeekly }) })),
  });
  const [paying, setPaying] = useState<DueItem[] | null>(null);
  const loading = qs.some((q) => q.isPending);
  const dues: (DueItem & { dueAt: string; i: number })[] = qs.flatMap((q, i) => (q.data?.dues ?? []).map((d) => ({ ...d, childName: q.data!.child.name, i })));
  const sum = dues.reduce((a, d) => a + d.amountPiastres, 0);
  const late = dues.filter((d) => Date.parse(d.dueAt) < Date.now()).length;
  return (
    <View loading={loading} error={qs.find((q) => q.error)?.error}>
      <Hero tone="saffron" title="المدفوعات" element={ELEMS.wallet}
        sub={dues.length ? `عليك ${dues.length} مصاريف${late ? `، ${late === 1 ? 'واحدة منهم متأخرة' : late + ' منهم متأخرين'}` : ''}.` : 'كل المصاريف مدفوعة، شكراً.'}
        figs={[{ value: Math.round(sum / 100), suffix: 'ج', label: 'مستحق' }, { value: user.children.length, label: 'أبناء مربوطين' }]}
        acts={dues.length > 0 && <Button variant="ink" icon={Wallet} onClick={() => setPaying(dues)}>ادفع الكل، {formatMoney(sum)}</Button>}
      />
      <SecH title="مستحق" />
      <div className="list">
        {dues.length ? dues.map((d) => {
          const isLate = Date.parse(d.dueAt) < Date.now();
          return (
            <div key={d.id} className="row">
              <Avatar name={d.childName} i={d.i} />
              <span className="grow"><span className="t1">{d.label}</span><span className="t2">{d.childName}، {isLate ? 'متأخر من ' : 'يستحق '}{fmtShort(d.dueAt)}</span></span>
              <span className="num" style={{ fontSize: 17 }}>{formatMoney(d.amountPiastres)}</span>
              <Button variant={isLate ? 'coral' : 'ink'} size="sm" onClick={() => setPaying([d])}>ادفع</Button>
            </div>
          );
        }) : <EmptyState title="مفيش حاجة مستحقة">هنبعتلك إشعار قبل أي مصاريف جديدة بأسبوع.</EmptyState>}
      </div>
      <PayDuesSheet dues={paying} onClose={() => setPaying(null)} />
    </View>
  );
}
