import '@hessa/contracts'; // installs the Arabic zod error map
import { useEffect } from 'react';
import { DevSettings, I18nManager, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { useFonts, ReemKufi_500Medium, ReemKufi_700Bold } from '@expo-google-fonts/reem-kufi';
import { Almarai_400Regular, Almarai_700Bold } from '@expo-google-fonts/almarai';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/domains/identity/AuthContext';
import { HttpError } from '@/shared/api/client';
import { fonts, useTheme } from '@/shared/ui/theme';

// Arabic-first app: force RTL once. Native layout direction only flips after a reload.
if (Platform.OS !== 'web' && !I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
  if (__DEV__) setTimeout(() => DevSettings.reload(), 0);
}

void SplashScreen.preventAutoHideAsync();

// Refetch on app foreground (TanStack's "window focus" on mobile).
AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));
onlineManager.setOnline(true);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (n, e) => !(e instanceof HttpError && e.status >= 400 && e.status < 500) && n < 2,
    },
  },
});

export default function RootLayout() {
  const [loaded] = useFonts({ ReemKufi_500Medium, ReemKufi_700Bold, Almarai_400Regular, Almarai_700Bold });
  const { c, isDark } = useTheme();
  useEffect(() => { if (loaded) void SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: c.page },
              headerTintColor: c.text,
              headerTitleStyle: { fontFamily: fonts.display },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: c.page },
              headerBackButtonDisplayMode: 'minimal',
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="s" options={{ headerShown: false }} />
            <Stack.Screen name="p" options={{ headerShown: false }} />
            <Stack.Screen name="t" options={{ headerShown: false }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
