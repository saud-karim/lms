import { router } from 'expo-router';
import { useConversations } from './api';
import { relative } from '@/shared/format';
import { Badge, Button, ListItem, QueryView, Screen } from '@/shared/ui/kit';

const ROLE: Record<string, string> = { TEACHER: 'الأستاذ', STUDENT: 'طالب', PARENT: 'ولي أمر' };

/** Inbox shared by all roles (tab for parent/teacher, pushed screen for student). */
export function MessagesList({ title = 'الرسايل' }: { title?: string }) {
  const q = useConversations();
  return (
    <Screen title={title} onRefresh={q.refetch}>
      <Button label="رسالة جديدة" kind="accent" onPress={() => router.push('/compose')} style={{ marginBottom: 14 }} />
      <QueryView q={q} isEmpty={(d) => d.length === 0} empty={{ title: 'مفيش رسايل لسه', hint: 'ابدأ محادثة جديدة من الزرار اللي فوق.' }}>
        {(list) => list.map((cv) => (
          <ListItem
            key={cv.id}
            title={`${cv.counterpart.name} · ${ROLE[cv.counterpart.role]}`}
            subtitle={[cv.subject, cv.lastMessage ? `${cv.lastMessage.mine ? 'إنت: ' : ''}${cv.lastMessage.body} · ${relative(cv.lastMessage.at)}` : ''].filter(Boolean).join('\n')}
            right={cv.unread ? <Badge label={String(cv.unread)} tone="coral" /> : undefined}
            onPress={() => router.push(`/thread/${cv.id}`)}
          />
        ))}
      </QueryView>
    </Screen>
  );
}
