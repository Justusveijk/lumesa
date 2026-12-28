import { Slot, router, usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeature } from '../../components/Feature';
import { Lamp } from '../../components/Lamp';
import { FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { scanBus, tabSwipe } from '../../nav';
import { fonts, useTheme } from '../../theme';
import { WHITE, WINE } from '../../theme/colors';

const TABS = [
  { path: '/you', label: copy.tabs.you },
  { path: '/map', label: copy.tabs.map, feature: 'map' },
  { path: '/scan', label: '' },
  { path: '/friends', label: copy.tabs.friends, feature: 'friends' },
  { path: '/to-try', label: copy.tabs.toTry, feature: 'toTry' },
] as const;
type Tab = (typeof TABS)[number];

type Spot = { x: number; width: number };

const LAMP = 56;

/**
 * A floating, rounded bar. The light slides to whichever tab you're on;
 * the middle one is the lamp itself, and it's lit when the app opens.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  // A small phone, or one set to Larger Text under Display Zoom: five tabs only fit closer together.
  const tight = useWindowDimensions().width < 360;
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const lit = useRef(new Animated.Value(0)).current;
  const tall = useRef(new Animated.Value(0)).current; // 0: a tab pill, 1: the lamp's circle
  const placed = useRef(false);
  const fade = useRef(new Animated.Value(1)).current;
  // A tab whose feature this phone can't use yet isn't shown at all: no "coming soon" pages in the
  // bar (App Review treats those as unfinished). Testers with beta access still see every tab.
  const mapOn = useFeature('map');
  const friendsOn = useFeature('friends');
  const toTryOn = useFeature('toTry');
  const shown = useMemo(
    () => TABS.filter((t: Tab) => !('feature' in t) || { map: mapOn, friends: friendsOn, toTry: toTryOn }[t.feature]),
    [mapOn, friendsOn, toTryOn],
  );

  // Slide the light to the selected tab. On the scan tab the wine pill travels to the lamp, rounds
  // into its circle and hands over to the lamp, which fades in. Eased, not sprung: no wobble.
  useEffect(() => {
    const spot = spots[path];
    const toScan = path === '/scan';
    if (!spot) {
      Animated.timing(lit, { toValue: 0, duration: 180, useNativeDriver: false }).start();
      return;
    }
    if (!placed.current) {
      left.setValue(spot.x);
      width.setValue(spot.width);
      tall.setValue(toScan ? 1 : 0);
      placed.current = true;
    }
    const ease = (v: Animated.Value, toValue: number) =>
      Animated.timing(v, { toValue, duration: 340, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false });
    Animated.parallel([ease(left, spot.x), ease(width, spot.width), ease(tall, toScan ? 1 : 0), ease(lit, 1)]).start();
  }, [path, spots, left, width, lit, tall]);

  // The page eases in instead of snapping.
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [path, fade]);

  // Two more ways to move between tabs, next to tapping:
  //  - slide a finger along the bar, and the light follows it from tab to tab;
  //  - swipe the page sideways to go to the tab next door (not on the map, which needs sideways drags itself).
  const live = useRef({ path, spots, barX: 0, shown });
  live.current.path = path;
  live.current.spots = spots;
  live.current.shown = shown;
  const go = (to: string) => {
    if (to !== live.current.path) {
      live.current.path = to;
      router.replace(to as Tab['path']);
    }
  };
  const barDrag = useMemo(
    () =>
      PanResponder.create({
        // Capture, so a slide that starts on a tab's own button still becomes a slide.
        onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_e, g) => {
          const x = g.moveX - live.current.barX;
          let best = '';
          let bestGap = Infinity;
          for (const tab of live.current.shown) {
            const s = live.current.spots[tab.path];
            if (!s) continue;
            const gap = Math.abs(s.x + s.width / 2 - x);
            if (gap < bestGap) {
              bestGap = gap;
              best = tab.path;
            }
          }
          if (best) go(best);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const pageSwipe = useMemo(
    () =>
      PanResponder.create({
        // Only a clear sideways swipe counts, so scrolling a page up and down is never taken for one.
        // On the map only a swipe that starts at the very edge of the screen counts: the rest of it pans the map.
        onMoveShouldSetPanResponderCapture: (_e, g) => {
          if (tabSwipe.locked) return false;
          // Where the finger first touched. (g.x0 is still 0 at this point: it is only filled in once a swipe is accepted.)
          const startX = g.moveX - g.dx;
          const edge = startX < 26 || startX > Dimensions.get('window').width - 26;
          return (live.current.path !== '/map' || edge) && Math.abs(g.dx) > 28 && Math.abs(g.dx) > Math.abs(g.dy) * 2.5;
        },
        onPanResponderRelease: (_e, g) => {
          if (Math.abs(g.dx) < 70 && Math.abs(g.vx) < 0.5) return;
          const tabs = live.current.shown;
          const i = tabs.findIndex((t) => t.path === live.current.path);
          const next = tabs[i + (g.dx < 0 ? 1 : -1)];
          if (i >= 0 && next) go(next.path);
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const measure = (key: string) => (e: LayoutChangeEvent) => {
    const { x, width: w } = e.nativeEvent.layout;
    setSpots((s) => (s[key]?.x === x && s[key]?.width === w ? s : { ...s, [key]: { x, width: w } }));
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Animated.View {...pageSwipe.panHandlers} style={{ flex: 1, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        <Slot />
      </Animated.View>
      <View
        {...barDrag.panHandlers}
        onLayout={(e) => (live.current.barX = e.nativeEvent.layout.x)}
        style={[styles.bar, shown.length < TABS.length && styles.barFew, { backgroundColor: theme.soft, bottom: Math.max(insets.bottom, 12) }]}
        accessibilityRole="tablist"
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.light,
            {
              backgroundColor: WINE,
              left,
              width,
              // Hands over to the lamp at the end of the trip to scan.
              opacity: Animated.multiply(lit, tall.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] })),
              top: tall.interpolate({ inputRange: [0, 1], outputRange: [12, 6] }),
              height: tall.interpolate({ inputRange: [0, 1], outputRange: [44, LAMP] }),
              borderRadius: tall.interpolate({ inputRange: [0, 1], outputRange: [22, LAMP / 2] }),
            },
          ]}
        />
        {shown.map((tab) => {
          const on = path === tab.path;
          if (tab.path === '/scan') {
            return (
              <View key={tab.path} onLayout={measure(tab.path)}>
                <Lamp
                  size={LAMP}
                  tone="unlit"
                  mood="still"
                  accessibilityLabel={copy.home.scanLabel}
                  onPress={() => (on ? scanBus.emit() : router.replace('/scan'))}
                />
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { opacity: tall.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }]}
                >
                  <Lamp size={LAMP} mood="still" halo={0} />
                </Animated.View>
              </View>
            );
          }
          return (
            <Pressable
              key={tab.path}
              onLayout={measure(tab.path)}
              onPress={() => router.replace(tab.path)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, tight && styles.tabTight]}
            >
              <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} style={[styles.label, tight && styles.labelTight, { color: on ? WHITE : theme.dim }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 68,
    borderRadius: 34,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  // With fewer tabs, spread them evenly instead of pushing them to the ends.
  barFew: { justifyContent: 'space-evenly' },
  light: { position: 'absolute' },
  tab: { height: 44, minWidth: 54, paddingHorizontal: 12, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tabTight: { minWidth: 40, paddingHorizontal: 6 },
  labelTight: { fontSize: 10, letterSpacing: 0.3 },
  label: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
});
