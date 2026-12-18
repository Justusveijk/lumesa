import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { muteNotifications, onNotificationTap, registerForTableNews, setUpNotifications } from '../services/push';
import { purchases } from '../services/purchases';
import { startSync } from '../services/sync';
import { hydrate, paywallOn, setSubscribed, useStore } from '../state/store';
import { ThemeProvider, useTheme } from '../theme';
import { count } from '../services/count';
import { claimPendingInvite } from '../services/invites';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Screens() {
  const theme = useTheme();
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'default', contentStyle: { backgroundColor: theme.bg } }}>
      {/* Pages slide in like any iPhone app, and you can swipe back. Only the big moments fade. */}
      <Stack.Screen name="index" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="reading" options={{ animation: 'fade', gestureEnabled: false }} />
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
    count('open');
  }, []);

  // Once the saved state is loaded, keep a signed-in person's taste and visits backed up.
  useEffect(() => {
    if (hydrated) return startSync();
  }, [hydrated]);

  // Ask the store whether Lumesa+ is still active, and tie purchases to the signed-in account.
  // Only while Lumesa+ is for sale (the `paywall` switch), or for someone who already bought it:
  // with the switch off, the app never talks to the App Store or RevenueCat.
  const accountId = useStore((s) => (s.account && !s.account.id.startsWith('demo-') ? s.account.id : null));
  const storeNeeded = useStore((s) => paywallOn(s) || s.plan.sub);
  useEffect(() => {
    if (!hydrated || !storeNeeded) return;
    purchases
      .identify(accountId)
      .then(() => purchases.isSubscribed())
      .then((active) => {
        if (active !== null) setSubscribed(active);
      })
      .catch(() => {});
    return purchases.onChange(setSubscribed);
  }, [hydrated, accountId, storeNeeded]);

  // Notifications: show them while the app is open, keep this phone tied to the account
  // (only if they were already allowed: the question itself is asked at a table), and open the
  // right page when one is tapped.
  useEffect(() => {
    setUpNotifications();
    return onNotificationTap((data) => {
      if (data.crewId) router.push({ pathname: '/crew', params: { id: data.crewId } });
      else if (data.open === 'you') router.push('/you');
    });
  }, []);
  // A friend's code from a link counts as soon as there is an account.
  useEffect(() => {
    if (hydrated && accountId) claimPendingInvite().catch(() => {});
  }, [hydrated, accountId]);

  const notify = useStore((st) => st.notify !== false);
  useEffect(() => {
    if (!hydrated) return;
    muteNotifications(!notify);
    if (accountId && notify) registerForTableNews(false);
  }, [hydrated, accountId, notify]);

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
