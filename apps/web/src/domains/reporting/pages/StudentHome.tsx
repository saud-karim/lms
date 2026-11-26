import { AlarmClock, BookMarked, Check, FilePenLine, Play, Zap } from 'lucide-react';
import { useSessionUser } from '@/app/auth/AuthContext';
import { useGo } from '@/app/shell/useGo';
import { formatNumber } from '@/shared/lib/money';
import { calendarDaysFrom, fmtDayTime, fmtTime } from '@/shared/lib/time';
import { TONE_TEXT, toneFromColor } from '@/shared/lib/tone';
import { Avatar, Button, Chip, CountUp, LinkBtn, SecH, View } from '@/shared/ui';
import { useLeaderboard, useStudentHome } from '../api/reports';

export function StudentHomePage() {
  const user = useSessionUser();
  const q = useStudentHome();
  const lb = useLeaderboard();
  const go = useGo();
  const h = q.data;
  const first = user.name.split(' ')[0];
  const left = h?.nextExam ? Math.max(0, Date.parse(h.nextExam.opensAt) - Date.now()) : 0;
  const cd = [Math.floor(left / 86400000), Math.floor((left % 86400000) / 3600000), Math.floor((left % 3600000) / 60000)];
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {h && (
        <>
          <section className="s-hero stagger">
            <div className="blk blk-royal on-dark">
              <span className="deco-ring" aria-hidden />
              <h1 className="greet" tabIndex={-1} style={{ fontSize: 'clamp(30px,4vw,40px)', position: 'relative' }}>يلا يا {first}، كمّلي</h1>
              <p className="date" style={{ opacity: 0.86, position: 'relative' }}>إنتي رقم {h.rank.position} على الدفعة من {formatNumber(h.rank.of)}</p>
              {h.continueLesson && (
                <div className="cont">
                  <button type="button" className="pl btn" aria-label="كمّلي الدرس" onClick={() => go(`/s/lessons/${h.continueLesson!.lessonId}`)}><Play aria-hidden /></button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 17 }}>{h.continueLesson.title}</div>
                    <div className="small" style={{ opacity: 0.86 }}>{h.continueLesson.courseTitle}، خلّصتي {h.continueLesson.progressPct}%</div>
                    <div className="tr"><i className="gx" style={{ width: `${h.continueLesson.progressPct}%` }} /></div>
                  </div>
                </div>
              )}
              <div className="figs" style={{ position: 'relative' }}>
                <div className="fig"><span className="fig-v num"><CountUp value={h.rank.points} /></span><span className="fig-l">نقطة</span></div>
                <div className="fig"><span className="fig-v num"><CountUp value={h.homework.filter((x) => x.done).length} /></span><span className="fig-l">واجبات اتسلّمت</span></div>
                <div className="fig"><span className="fig-v num"><CountUp value={Math.round(h.walletBalancePiastres / 100)} /><small>ج</small></span><span className="fig-l">في المحفظة</span></div>
              </div>
            </div>
            <div className="blk blk-saffron on-light">
              <p className="rev-lbl">الامتحان الجاي</p>
              {h.nextExam ? (
                <>
                  <h2 style={{ fontSize: 26, marginTop: 6 }}>{h.nextExam.title}</h2>
                  <p className="small">{h.nextExam.durationMin} دقيقة، {fmtDayTime(h.nextExam.opensAt)}</p>
                  <div className="countdown">{cd.map((v, i) => <div key={i}><span className="num">{v}</span><span className="l">{['يوم', 'ساعة', 'دقيقة'][i]}</span></div>)}</div>
                </>
              ) : <h2 style={{ fontSize: 22, marginTop: 6 }}>مفيش امتحانات متحددة</h2>}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
                <Button variant="ink" icon={Zap} onClick={() => go('/s/exams')}>جرّبي كويز سريع</Button>
                <Button variant="line" icon={BookMarked} onClick={() => go('/s/courses')}>راجعي قبله</Button>
              </div>
            </div>
          </section>
          <div className="grid-2 stagger">
            <div className="stack">
              <section>
                <SecH title="الواجبات" action={<LinkBtn onClick={() => go('/s/homework')}>الكل ({h.homework.length})</LinkBtn>} />
                <div className="list">{h.homework.slice(0, 3).map((x) => <HomeworkRow key={x.id} title={x.title} courseTitle={x.courseTitle} dueAt={x.dueAt} done={x.done} />)}</div>
              </section>
              <section>
                <SecH title="كمّلي الكورسات" action={<LinkBtn onClick={() => go('/s/courses')}>كورساتي</LinkBtn>} />
                <div className="list">
                  {h.courses.map((c, i) => {
                    const t = toneFromColor(c.coverColor);
                    return (
                      <button key={c.id} type="button" className="row row-btn" onClick={() => go(`/s/courses/${c.id}`)}>
                        <span className={'avatar av-sm t-' + t} style={{ color: TONE_TEXT[t], fontSize: 13, direction: 'ltr' }} aria-hidden>{c.coverSymbol}</span>
                        <span className="grow"><span className="t1">{c.title}</span><span className="tr8" style={{ marginTop: 8 }}><i className="gx" style={{ width: `${c.progressPct}%`, ['--i' as string]: i }} /></span></span>
                        <span className="num" style={{ fontSize: 17 }}>{c.progressPct}%</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
            <section className="panel" style={{ padding: 0, overflow: 'hidden' }}>
              <SecH title="ترتيب الدفعة" action={<LinkBtn onClick={() => go('/s/rank')}>الترتيب كامل</LinkBtn>} style={{ padding: '16px 20px 0' }} />
              <Podium rows={lb.data?.rows ?? []} />
            </section>
          </div>
        </>
      )}
    </View>
  );
}

export function HomeworkRow({ title, courseTitle, dueAt, done }: { title: string; courseTitle: string; dueAt: string; done: boolean }) {
  const left = Date.parse(dueAt) - Date.now();
  const late = !done && left < 0;
  const soon = !done && left < 86400000;
  const days = calendarDaysFrom(dueAt);
  const when = days === 0 ? 'النهارده ' : days === 1 ? 'بكرة ' : '';
  return (
    <div className="hw">
      <span className="box" style={{ background: done ? 'var(--mint)' : soon ? 'var(--coral)' : 'var(--saffron-soft)', color: done || soon ? 'var(--ink)' : 'var(--text)' }}>
        {done ? <Check aria-hidden /> : soon ? <AlarmClock aria-hidden /> : <FilePenLine aria-hidden />}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700 }}>{title}</div><div className="small muted">{courseTitle}، {done ? 'اتسلّم' : 'آخر ميعاد ' + fmtDayTime(dueAt)}</div></div>
      {done ? <Chip tone="mint">اتسلّم</Chip> : <Chip tone={soon ? 'coral' : 'grey'}>{late ? 'فات ميعاده' : soon ? when + fmtTime(dueAt) : 'مفتوح'}</Chip>}
    </div>
  );
}

/** Top three of the real leaderboard (GET /reports/leaderboard), drawn 2-1-3. */
export function Podium({ rows, mini }: { rows: { name: string; points: number; me: boolean; position: number }[]; mini?: boolean }) {
  const top = rows.filter((r) => r.position <= 3).slice(0, 3).map((r) => ({ n: r.name, p: r.points, me: r.me }));
  if (top.length === 0) return null;
  const order = [top[1], top[0], top[2]].filter((x): x is (typeof top)[number] => !!x), hs = mini ? [46, 64, 34] : [86, 116, 66];
  const cols = mini ? ['var(--on-night)', 'var(--saffron)', 'var(--mint)'] : ['var(--saffron)', 'var(--royal)', 'var(--mint)'];
  return (
    <div className={'podium' + (mini ? ' mini' : '')}>
      {order.map((p, i) => {
        const rank = top.length === 1 ? 1 : [2, 1, 3][i]!;
        return (
          <div key={p.n} className="pod">
            <Avatar name={p.n} size="md" i={p.me ? 0 : 1} />
            <span className="nm">{p.n}{p.me ? ' (إنتي)' : ''}</span><span className="pt">{formatNumber(p.p)} نقطة</span>
            <span className="col gy" style={{ height: hs[rank === 1 ? 1 : rank === 2 ? 0 : 2], background: cols[rank === 1 ? 1 : rank === 2 ? 0 : 2], ['--i' as string]: i, ...(rank === 1 && !mini ? { color: '#fff' } : {}) }}>{rank}</span>
          </div>
        );
      })}
    </div>
  );
}
