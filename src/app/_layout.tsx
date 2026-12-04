import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { purchases } from '../services/purchases';
import { startSync } from '../services/sync';
import { hydrate, setSubscribed, useStore } from '../state/store';
import { ThemeProvider, useTheme } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Screens() {
  const theme = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: theme.bg } }}>
      <Stack.Screen name="reveal" options={{ gestureEnabled: false, animation: 'none' }} />
      <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  // Only the four weights the design uses, so the other font files aren't shipped.
  const [fontsLoaded, fontError] = useFonts({
    Syne_800ExtraBold: require('@expo-google-fonts/syne/800ExtraBold/Syne_800ExtraBold.ttf'),
    Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
    Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
  });
  const hydrated = useStore((s) => s.hydrated);

  useEffect(() => {
    hydrate();
  }, []);

  // Once the saved state is loaded, keep a signed-in person's taste and visits backed up.
  useEffect(() => {
    if (hydrated) return startSync();
  }, [hydrated]);

  // Ask the store whether Lumesa+ is still active, and tie purchases to the signed-in account.
  const accountId = useStore((s) => (s.account && !s.account.id.startsWith('demo-') ? s.account.id : null));
  useEffect(() => {
    if (!hydrated) return;
    purchases
      .identify(accountId)
      .then(() => purchases.isSubscribed())
      .then((active) => {
        if (active !== null) setSubscribed(active);
      })
      .catch(() => {});
  }, [hydrated, accountId]);

  const ready = (fontsLoaded || !!fontError) && hydrated;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Screens />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
