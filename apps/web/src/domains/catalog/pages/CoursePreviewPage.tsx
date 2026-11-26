import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronDown, Eye, FileText, ListChecks, Play, User, Video } from 'lucide-react';
import type { LessonType } from '@hessa/contracts';
import { useSessionUser } from '@/app/auth/AuthContext';
import { TONE_TEXT, isDarkTone, toneFromColor } from '@/shared/lib/tone';
import { Back, Chip, EmptyState, SecH, View } from '@/shared/ui';
import { useCourse } from '../api/courses';

const ICON: Record<LessonType, typeof Play> = { VIDEO: Play, PDF: FileText, EXAM: ListChecks, LIVE_RECORDING: Video };
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/**
 * Teacher's read-only "preview as student": the course as an enrolled student sees it
 * (published lessons only, same layout), with nothing clickable that would change data.
 */
export function CoursePreviewPage() {
  const { id = '' } = useParams();
  const user = useSessionUser();
  const q = useCourse(id);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const c = q.data;
  const tone = c ? toneFromColor(c.coverColor) : 'royal';
  const chapters = (c?.chapters ?? []).map((ch) => ({ ...ch, lessons: ch.lessons.filter((l) => l.state === 'PUBLISHED') }));
  const visibleLessons = chapters.reduce((a, ch) => a + ch.lessons.length, 0);
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Back to={`/t/courses/${id}`} label="ارجع للتعديل" />
      {c && (
        <>
          <div className="panel" role="note" style={{ marginBottom: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
            <Eye aria-hidden />
            <span className="grow">معاينة كطالب: ده شكل الكورس عند الطالب المشترك. {c.state !== 'PUBLISHED' && 'الكورس لسه مسودة، الطلاب مش شايفينه.'}{c.archived && ' الكورس متأرشف.'}</span>
          </div>
          <section className={`cd t-${tone} ${isDarkTone(tone) ? 'on-dark' : 'on-light'}`} style={{ color: TONE_TEXT[tone] }}>
            <span className="bigsym" aria-hidden>{c.coverSymbol}</span><span className="deco-ring" aria-hidden />
            <div style={{ position: 'relative', zIndex: 1 }}>
              <Chip tone="glass" icon={User} style={{ color: 'inherit' }}>{user.name}</Chip>
              <h1 tabIndex={-1}>{c.title}</h1>
              <div className="figs" style={{ marginTop: 18 }}>
                <div className="fig"><span className="fig-v num">{visibleLessons}</span><span className="fig-l">درس</span></div>
                <div className="fig"><span className="fig-v num">{c.rating ?? 'جديد'}</span><span className="fig-l">التقييم</span></div>
              </div>
            </div>
          </section>
          <SecH title="المحتوى" sub={`${chapters.length} فصول`} />
          {chapters.map((ch, ci) => {
            const o = open[ch.id] ?? ci === 0;
            return (
              <div key={ch.id} className="chap" data-open={o}>
                <button type="button" className="chap-h" aria-expanded={o} onClick={() => setOpen((s) => ({ ...s, [ch.id]: !o }))}>
                  <span className="n">{ci + 1}</span><span><span className="ct">{ch.title}</span><span className="small muted" style={{ display: 'block' }}>{ch.lessons.length} دروس</span></span><ChevronDown className="chev" aria-hidden />
                </button>
                <div className="chap-b">
                  {ch.lessons.map((l) => {
                    const I = ICON[l.type];
                    return (
                      <div key={l.id} className="les">
                        <span className="ic chip c-grey" style={{ height: 36, padding: 0, justifyContent: 'center' }}><I aria-hidden /></span>
                        <span className="t1">{l.title}</span><span className="t2">{l.durationSec ? clock(l.durationSec) : l.type === 'PDF' ? 'ملف' : 'أسئلة'}</span>
                      </div>
                    );
                  })}
                  {!ch.lessons.length && <div className="empty" style={{ padding: 22 }}><p>مفيش دروس ظاهرة للطلاب في الفصل ده.</p></div>}
                </div>
              </div>
            );
          })}
          {!chapters.length && <EmptyState panel icon={Play} title="مفيش دروس لسه">الدروس هتظهر هنا أول ما تضيفها.</EmptyState>}
        </>
      )}
    </View>
  );
}
