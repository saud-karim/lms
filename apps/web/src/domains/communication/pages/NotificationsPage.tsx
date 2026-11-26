import { Bell, CheckCheck } from 'lucide-react';
import type { NotificationItem } from '@hessa/contracts';
import { fmtShort, fmtTime } from '@/shared/lib/time';
import { Button, Chip, EmptyState, View } from '@/shared/ui';
import { useNotifications, useReadAllNotifications, useReadNotification } from '../api/communication';

export function NotificationsPage() {
  const q = useNotifications();
  const readAll = useReadAllNotifications();
  const d = q.data;
  return (
    <View loading={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <div className="page-h">
        <div><h1 tabIndex={-1}>الإشعارات</h1><p>{d?.unread ? `${d.unread} إشعارات جديدة` : 'كل حاجة مقروءة'}</p></div>
        {!!d?.unread && <Button variant="ghost" icon={CheckCheck} disabled={readAll.isPending} onClick={() => readAll.mutate()}>علّم الكل مقروء</Button>}
      </div>
      {d && (d.items.length ? <NotificationList items={d.items} /> : <EmptyState panel icon={Bell} title="مفيش إشعارات">هنبلّغك هنا أول ما حاجة تحصل.</EmptyState>)}
    </View>
  );
}

export function NotificationList({ items, onOpen }: { items: NotificationItem[]; onOpen?: () => void }) {
  const read = useReadNotification();
  return (
    <div className="list">
      {items.map((n) => (
        <button key={n.id} type="button" className="row row-btn" style={{ width: '100%', textAlign: 'start' }}
          onClick={() => { if (!n.read) read.mutate(n.id); onOpen?.(); }} aria-label={(n.read ? '' : 'جديد: ') + n.title}>
          <span className={'ico-box ' + (n.read ? 'c-grey' : 'c-royal')}><Bell aria-hidden /></span>
          <span className="grow"><span className="t1" style={{ fontWeight: n.read ? 500 : 700 }}>{n.title}</span><span className="t2">{n.body}</span></span>
          <span className="small muted ltr" style={{ flex: 'none' }}>{fmtShort(n.createdAt)} {fmtTime(n.createdAt)}</span>
          {!n.read && <Chip tone="royal">جديد</Chip>}
        </button>
      ))}
    </div>
  );
}
