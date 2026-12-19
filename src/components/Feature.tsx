import { Redirect } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { copy } from '../copy/en';
import { visible, type FeatureKey } from '../services/features';
import { useStore } from '../state/store';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';
import { Lamp } from './Lamp';
import { Body, H1 } from './ui';

/** Soft grey shapes that hint at what's coming, breathing slowly. */
function Skeleton() {
  const theme = useTheme();
  const pulse = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.9, duration: 3200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 3200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const block = (style: object) => <View style={[{ backgroundColor: theme.soft, borderRadius: 14 }, style]} />;
  return (
    <Animated.View style={{ opacity: pulse, gap: 12 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {block({ height: 150, borderRadius: 24 })}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {block({ flex: 1, height: 64 })}
        {block({ flex: 1, height: 64 })}
      </View>
      {block({ height: 18, width: '70%' })}
      {block({ height: 18, width: '45%' })}
    </Animated.View>
  );
}

export function BetaBadge() {
  return (
    <View style={styles.badge}>
      <Animated.Text allowFontScaling={false} style={styles.badgeText}>
        {copy.beta.badge}
      </Animated.Text>
    </View>
  );
}

/** A small, softly glowing "Coming soon" tag. Same height as the Beta badge, so pages line up. */
export function SoonBadge() {
  const theme = useTheme();
  return (
    <View style={[styles.soon, { borderColor: theme.line }]}>
      <Lamp size={8} mood="glow" />
      <Animated.Text allowFontScaling={false} style={[styles.badgeText, { color: theme.text }]}>
        {copy.soon.label}
      </Animated.Text>
    </View>
  );
}

/** The page people see while a feature is switched off: a skeleton and a short line from Lumesa. */
export function ComingSoon({ feature }: { feature: FeatureKey }) {
  const c = copy.soon[feature];
  return (
    <View style={{ gap: 22 }}>
      <SoonBadge />
      <H1>{c.title}</H1>
      <Body>{c.sub}</Body>
      <Skeleton />
    </View>
  );
}

/** True when this phone may use the feature. */
export function useFeature(name: FeatureKey): boolean {
  const state = useStore((s) => s.features[name]);
  const hasBeta = useStore((s) => s.beta);
  return visible(state, hasBeta);
}

/**
 * For whole pages behind a switch (reachable by a link such as lumesa://where): with the switch off
 * for this phone, the link lands on the scan screen instead of a page that isn't ready.
 */
export function OnlyWhen({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <>{children}</> : <Redirect href="/scan" />;
}

/**
 * Shows `children` when the feature is on (or in beta, for phones with beta access),
 * and the "working on it" page otherwise. Flip the switch in services/features.ts or on the server.
 */
export function Feature({ name, children }: { name: FeatureKey; children?: ReactNode }) {
  const state = useStore((s) => s.features[name]);
  const hasBeta = useStore((s) => s.beta);
  if (!visible(state, hasBeta)) return <ComingSoon feature={name} />;
  return (
    <View style={{ gap: 22 }}>
      {state === 'beta' ? <BetaBadge /> : null}
      {children ?? (
        <>
          <H1>{copy.beta.title}</H1>
          <Body>{copy.beta.sub}</Body>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: WINE, justifyContent: 'center' },
  soon: { alignSelf: 'flex-start', height: 26, paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  badgeText: { color: WHITE, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
});
