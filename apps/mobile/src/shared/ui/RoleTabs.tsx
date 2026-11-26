import { Redirect, Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { areaOf, useAuth, type Area } from '@/domains/identity/AuthContext';
import { fonts, useTheme } from './theme';

type Icon = ComponentProps<typeof Ionicons>['name'];
export type TabDef = { name: string; title: string; icon: Icon };

/** Role-guarded bottom tabs. Screens not listed in `tabs` stay routable but hidden from the bar. */
export function RoleTabs({ area, tabs, hidden = [] }: { area: Area; tabs: TabDef[]; hidden?: string[] }) {
  const { status, user } = useAuth();
  const { c } = useTheme();
  if (status !== 'authed' || !user) return <Redirect href="/" />;
  if (areaOf(user.role) !== area) return <Redirect href={`/${areaOf(user.role)}`} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.royalInk,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 11, paddingBottom: 6 },
        sceneStyle: { backgroundColor: c.page },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title, tabBarIcon: ({ color, size }) => <Ionicons name={t.icon} color={color as string} size={size - 2} /> }} />
      ))}
      {hidden.map((n) => <Tabs.Screen key={n} name={n} options={{ href: null }} />)}
    </Tabs>
  );
}
