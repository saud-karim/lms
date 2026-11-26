import { Chip, EmptyState, Hero, View } from '@/shared/ui';
import { formatNumber } from '@/shared/lib/money';
import { useLeaderboard } from '../api/reports';
import { Podium } from './StudentHome';

export function RankPage() {
  const q = useLeaderboard();
  const r = q.data;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {r && (
        <>
          <Hero tone="night" title="ترتيب الدفعة" mini={false} side={<Podium rows={r.rows} mini />}
            sub="النقط من الامتحانات والدروس اللي خلّصتيها والواجبات اللي سلّمتيها."
            figs={[{ value: r.me.position, label: 'ترتيبك' }, { value: r.me.points, label: 'نقطة' }, { value: r.of, label: 'طالب في الدفعة' }]} />
          <div className="grid-2 stagger">
            <section className="list">
              {r.rows.length ? r.rows.map((row, i) => (
                <div key={row.studentId} className={'lb-row' + (row.me ? ' me' : '')} style={i > 0 && r.rows[i - 1]!.position + 1 !== row.position ? { borderTop: '2px dashed var(--line-2)' } : undefined}>
                  <span className="pos">{row.position}</span>
                  <span className="grow" style={{ flex: 1, fontWeight: 700 }}>{row.name}{row.me ? ' (إنتي)' : ''}</span>
                  <span className="num" style={{ fontSize: 18 }}>{formatNumber(row.points)}</span>
                </div>
              )) : <EmptyState title="لسه مفيش ترتيب">الترتيب بيظهر بعد أول امتحان.</EmptyState>}
            </section>
            <section className="blk blk-saffron on-light">
              <h2 style={{ fontSize: 24 }}>تكسبي نقط إزاي؟</h2>
              <div className="list" style={{ marginTop: 14, border: 0 }}>
                {r.rules.map((x) => <div key={x.label} className="row"><span className="grow">{x.label}</span><Chip tone="mint" className="ltr">+{x.points}</Chip></div>)}
              </div>
            </section>
          </div>
        </>
      )}
    </View>
  );
}
