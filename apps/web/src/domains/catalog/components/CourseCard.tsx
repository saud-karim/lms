import { Check, Pencil, Plus, Star } from 'lucide-react';
import type { CourseSummary } from '@hessa/contracts';
import { formatNumber, poundsFromPiastres } from '@/shared/lib/money';
import { toneFromColor } from '@/shared/lib/tone';
import { Chip, CourseCover } from '@/shared/ui';

export function CourseCard({ c, onOpen }: { c: CourseSummary; onOpen: () => void }) {
  const pub = c.state === 'PUBLISHED';
  return (
    <button type="button" className="ccard lift" onClick={onOpen} aria-label={c.title}>
      <CourseCover tone={toneFromColor(c.coverColor)} symbol={c.coverSymbol}>
        {pub ? <Chip tone="glass" icon={Check} className="cst" style={{ color: 'inherit' }}>منشور</Chip> : <Chip tone="ink" icon={Pencil} className="cst">مسودة</Chip>}
      </CourseCover>
      <span className="cbody">
        <span className="ct">{c.title}</span>
        <span className="cmeta">{c.lessonsCount} دروس، {poundsFromPiastres(c.pricePiastres)} ج {c.billing === 'MONTHLY' ? 'للشهر' : 'مرة واحدة'}</span>
        {pub ? (
          <span className="cstats">
            <span><b className="num">{formatNumber(c.studentsCount)}</b> طالب</span>
            {c.rating !== null && <span className="star"><Star aria-hidden /><b>{c.rating}</b></span>}
            <span><b className="num">{poundsFromPiastres(c.monthRevenuePiastres)}</b> ج الشهر ده</span>
          </span>
        ) : <span className="cstats"><span>لسه ما اتنشرش، الطلاب مش شايفينه</span></span>}
      </span>
    </button>
  );
}

export function AddCourseCard({ onClick }: { onClick: () => void }) {
  return <button type="button" className="ccard add lift" onClick={onClick}><span className="ico-box"><Plus aria-hidden /></span>ابدأ كورس جديد</button>;
}
