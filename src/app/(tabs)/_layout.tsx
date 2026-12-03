import { Slot, router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lamp } from '../../components/Lamp';
import { FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { scanBus } from '../../nav';
import { fonts, useTheme } from '../../theme';
import { WHITE, WINE } from '../../theme/colors';

const TABS = [
  { path: '/you', label: copy.tabs.you },
  { path: '/map', label: copy.tabs.map },
  { path: '/scan', label: '' },
  { path: '/friends', label: copy.tabs.friends },
  { path: '/to-try', label: copy.tabs.toTry },
] as const;

type Spot = { x: number; width: number };

/**
 * A floating, rounded bar. The light slides to whichever tab you're on;
 * the middle one is the lamp itself, and it's lit when the app opens.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const [spots, setSpots] = useState<Record<string, Spot>>({});
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const lit = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const fade = useRef(new Animated.Value(1)).current;

  // Slide the light to the selected tab. On the scan tab it fades out: the lamp is the light.
  useEffect(() => {
    const spot = spots[path];
    if (!spot) {
      Animated.timing(lit, { toValue: 0, duration: 180, useNativeDriver: false }).start();
      return;
    }
    if (!placed.current) {
      left.setValue(spot.x);
      width.setValue(spot.width);
      placed.current = true;
    }
    Animated.parallel([
      Animated.spring(left, { toValue: spot.x, friction: 9, tension: 90, useNativeDriver: false }),
      Animated.spring(width, { toValue: spot.width, friction: 9, tension: 90, useNativeDriver: false }),
      Animated.timing(lit, { toValue: 1, duration: 180, useNativeDriver: false }),
    ]).start();
  }, [path, spots, left, width, lit]);

  // The page eases in instead of snapping.
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [path, fade]);

  const measure = (key: string) => (e: LayoutChangeEvent) => {
    const { x, width: w } = e.nativeEvent.layout;
    setSpots((s) => (s[key]?.x === x && s[key]?.width === w ? s : { ...s, [key]: { x, width: w } }));
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Animated.View style={{ flex: 1, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        <Slot />
      </Animated.View>
      <View style={[styles.bar, { backgroundColor: theme.soft, bottom: Math.max(insets.bottom, 12) }]} accessibilityRole="tablist">
        <Animated.View pointerEvents="none" style={[styles.light, { left, width, opacity: lit }]} />
        {TABS.map((tab) => {
          const on = path === tab.path;
          if (tab.path === '/scan') {
            return (
              <Lamp
                key={tab.path}
                size={56}
                tone={on ? 'wine' : 'unlit'}
                mood="still"
                accessibilityLabel={copy.home.scanLabel}
                onPress={() => (on ? scanBus.emit() : router.replace('/scan'))}
              />
            );
          }
          return (
            <Pressable
              key={tab.path}
              onLayout={measure(tab.path)}
              onPress={() => router.replace(tab.path)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={styles.tab}
            >
              <Text maxFontSizeMultiplier={FONT_CAP} numberOfLines={1} style={[styles.label, { color: on ? WHITE : theme.dim }]}>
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
  light: { position: 'absolute', top: 12, height: 44, borderRadius: 22, backgroundColor: WINE },
  tab: { height: 44, minWidth: 54, paddingHorizontal: 12, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.label, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
});
