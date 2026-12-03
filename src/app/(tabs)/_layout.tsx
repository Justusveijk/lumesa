import { Slot, router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lamp } from '../../components/Lamp';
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

/** A floating, rounded bar. Whichever tab you're on lights up; the middle one is the lamp itself. */
export default function TabsLayout() {
  const theme = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Slot />
      <View style={[styles.bar, { backgroundColor: theme.soft, bottom: Math.max(insets.bottom, 12) }]} accessibilityRole="tablist">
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
              onPress={() => router.replace(tab.path)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && { backgroundColor: WINE }]}
            >
              <Text style={[styles.label, { color: on ? WHITE : theme.dim }]}>{tab.label}</Text>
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
  tab: { height: 44, minWidth: 54, paddingHorizontal: 12, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' },
});
