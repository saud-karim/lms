import { Redirect } from 'expo-router';
import { areaOf, useAuth } from '@/domains/identity/AuthContext';
import { Loading } from '@/shared/ui/kit';
import { View } from 'react-native';
import { useTheme } from '@/shared/ui/theme';

/** Session gate: restore → role home, or login. */
export default function Index() {
  const { status, user } = useAuth();
  const { c } = useTheme();
  if (status === 'loading') return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.page }}><Loading /></View>;
  if (!user) return <Redirect href="/login" />;
  if (user.mustChangePassword) return <Redirect href="/settings?force=1" />;
  return <Redirect href={`/${areaOf(user.role)}`} />;
}
