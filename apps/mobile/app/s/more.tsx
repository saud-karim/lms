import { router, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useNotifications } from '@/domains/communication/api';
import { useAuth } from '@/domains/identity/AuthContext';
import { Badge, Button, Card, Row, Screen, Txt } from '@/shared/ui/kit';
import { useTheme } from '@/shared/ui/theme';

const LINKS: { href: Href; label: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { href: '/homework', label: 'الواجبات', icon: 'create-outline' },
  { href: '/store', label: 'المتجر', icon: 'bag-handle-outline' },
  { href: '/leaderboard', label: 'لوحة الشرف', icon: 'trophy-outline' },
  { href: '/notifications', label: 'الإشعارات', icon: 'notifications-outline' },
  { href: '/messages', label: 'الرسايل', icon: 'chatbubbles-outline' },
  { href: '/settings', label: 'الإعدادات وكلمة السر', icon: 'settings-outline' },
];

export default function More() {
  const { c } = useTheme();
  const { logout } = useAuth();
  const n = useNotifications();
  return (
    <Screen title="المزيد">
      {LINKS.map((l) => (
        <Card key={l.label} onPress={() => router.push(l.href)}>
          <Row gap={12}>
            <Ionicons name={l.icon} size={22} color={c.royalInk} />
            <Txt v="bold" style={{ flex: 1 }}>{l.label}</Txt>
            {l.href === '/notifications' && n.data?.unread ? <Badge label={String(n.data.unread)} tone="coral" /> : null}
          </Row>
        </Card>
      ))}
      <Button label="تسجيل خروج" kind="danger" onPress={() => void logout().then(() => router.replace('/login'))} style={{ marginTop: 12 }} />
    </Screen>
  );
}
