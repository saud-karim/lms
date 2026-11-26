import { Stack, useLocalSearchParams } from 'expo-router';
import { SettingsScreen } from '@/domains/identity/SettingsScreen';

export default function SettingsRoute() {
  const { force } = useLocalSearchParams<{ force?: string }>();
  return <><Stack.Screen options={{ title: '', headerBackVisible: !force, gestureEnabled: !force }} /><SettingsScreen forced={force === '1'} /></>;
}
