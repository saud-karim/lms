import { Pressable } from 'react-native';
import { Stack } from 'expo-router';
import { useNotifications, useReadNotification } from '@/domains/communication/api';
import { relative } from '@/shared/format';
import { Card, QueryView, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

export default function NotificationsScreen() {
  const q = useNotifications();
  const read = useReadNotification();
  const { c } = useTheme();
  return (
    <>
      <Stack.Screen options={{
        title: 'الإشعارات',
        headerRight: () => (q.data?.unread ? (
          <Pressable accessibilityRole="button" onPress={() => read.mutate('all')}><Txt v="small" color={c.royalInk}>قريت الكل</Txt></Pressable>
        ) : null),
      }} />
      <Screen onRefresh={q.refetch}>
        <QueryView q={q} isEmpty={(d) => d.items.length === 0} empty={{ title: 'مفيش إشعارات' }}>
          {(d) => d.items.map((n) => (
            <Card key={n.id} onPress={n.read ? undefined : () => read.mutate(n.id)} style={n.read ? undefined : { backgroundColor: c.royalSoft, borderColor: c.royalSoft }}>
              <Txt v="bold">{n.title}</Txt>
              <Txt v="body">{n.body}</Txt>
              <Txt v="muted">{relative(n.createdAt)}</Txt>
            </Card>
          ))}
        </QueryView>
      </Screen>
    </>
  );
}
