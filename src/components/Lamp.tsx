import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';

export type LampMood =
  | 'idle' // breathes, and blinks now and then
  | 'glow' // a slow, calm glow, no blink
  | 'still' // lit, not moving
  | 'think' // flickers while it reads
  | 'flare' // found it
  | 'happy' // a quick proud bounce
  | 'sad' // dims and shrinks
  | 'lean-yes'
  | 'lean-no'
  | 'pop'; // arrives with a small overshoot

type Props = {
  size: number;
  /** 'wine' on calm screens, 'white' on the reveal, 'off' (a dashed ring) when it has gone dark, 'unlit' (a soft disc) when it is resting. */
  tone?: 'wine' | 'white' | 'off' | 'unlit';
  mood?: LampMood;
  /** 1 to 5: how well Lumesa knows the person. Brighter and steadier as it grows. */
  level?: 1 | 2 | 3 | 4 | 5;
  /** How far the glow reaches: 1 is the full glow, 0 is none. */
  halo?: number;
  label?: string;
  /** Font size for the label. Defaults to a third of the lamp. */
  labelSize?: number;
  sublabel?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * The lamp is Lumesa. It has no face: it shows feeling through light and movement only.
 */
export function Lamp({ size, tone = 'wine', mood = 'idle', level = 5, halo = 1, label, labelSize, sublabel, onPress, accessibilityLabel, style }: Props) {
  const theme = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(1)).current;
  const dim = useRef(new Animated.Value(1)).current;
  const shiftX = useRef(new Animated.Value(0)).current;
  const shiftY = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);

  // The lamp is felt as well as seen when it reacts: a firm tap when it finds the pick (a menu
  // is read), a light one when it's proud, relights, or dims. Breathing and thinking stay silent.
  useEffect(() => {
    if (mood === 'flare') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    else if (mood === 'happy' || mood === 'pop') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    else if (mood === 'sad') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
  }, [mood]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduceMotion.current = v)).catch(() => {});
  }, []);

  useEffect(() => {
    const running: Animated.CompositeAnimation[] = [];
    const run = (a: Animated.CompositeAnimation) => {
      running.push(a);
      a.start();
    };
    const to = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.ease)) =>
      Animated.timing(v, { toValue, duration, easing, useNativeDriver: true });
    // Each value settles on its own, so a loop that starts right after on one value
    // can't cancel the others (a lean that never came back after a swipe).
    const settle = () => {
      [scale, glow, dim, shiftX, shiftY].forEach((v) => run(to(v, v === shiftX || v === shiftY ? 0 : 1, 200)));
    };

    if (tone === 'off' || tone === 'unlit' || reduceMotion.current || mood === 'still') {
      settle();
      return () => running.forEach((a) => a.stop());
    }

    if (mood === 'idle') {
      settle();
      run(
        Animated.loop(
          Animated.parallel([
            Animated.sequence([Animated.delay(200), to(scale, 1.05, 1400, Easing.inOut(Easing.sin)), to(scale, 1, 1400, Easing.inOut(Easing.sin))]),
            Animated.sequence([Animated.delay(200), to(glow, 1.25, 1400, Easing.inOut(Easing.sin)), to(glow, 1, 1400, Easing.inOut(Easing.sin))]),
          ]),
        ),
      );
      // The blink: a soft dip in brightness every few seconds.
      run(Animated.loop(Animated.sequence([Animated.delay(5200), to(dim, 0.55, 110), to(dim, 1, 160), Animated.delay(1500)])));
    } else if (mood === 'glow') {
      settle();
      run(Animated.loop(Animated.sequence([Animated.delay(200), to(glow, 1.18, 3200, Easing.inOut(Easing.sin)), to(glow, 1, 3200, Easing.inOut(Easing.sin))])));
    } else if (mood === 'think') {
      // Every loop ends on the value it started from (1), so nothing snaps when it repeats.
      settle();
      const sine = Easing.inOut(Easing.sin);
      run(Animated.loop(Animated.sequence([Animated.delay(200), to(glow, 1.3, 850, sine), to(glow, 1, 850, sine)])));
      run(Animated.loop(Animated.sequence([Animated.delay(200), to(scale, 1.04, 850, sine), to(scale, 1, 850, sine)])));
      run(Animated.loop(Animated.sequence([Animated.delay(200), to(dim, 0.78, 420, sine), to(dim, 1, 430, sine), to(dim, 0.88, 420, sine), to(dim, 1, 430, sine)])));
    } else if (mood === 'flare') {
      run(
        Animated.parallel([
          to(dim, 1, 80),
          Animated.sequence([to(scale, 1.35, 320, Easing.out(Easing.cubic)), to(scale, 1.18, 420)]),
          Animated.sequence([to(glow, 1.8, 320, Easing.out(Easing.cubic)), to(glow, 1.5, 420)]),
        ]),
      );
    } else if (mood === 'happy') {
      run(
        Animated.sequence([
          Animated.parallel([to(shiftY, -16, 220, Easing.out(Easing.cubic)), to(scale, 1.14, 220)]),
          Animated.parallel([
            Animated.spring(shiftY, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
            to(scale, 1, 260),
          ]),
        ]),
      );
    } else if (mood === 'sad') {
      run(Animated.parallel([to(scale, 0.7, 700), to(dim, 0.5, 700), to(glow, 0.5, 700)]));
    } else if (mood === 'lean-yes') {
      run(Animated.parallel([to(shiftX, 12, 220), to(scale, 1.12, 220)]));
    } else if (mood === 'lean-no') {
      run(Animated.parallel([to(shiftX, -12, 220), to(scale, 0.9, 220), to(dim, 0.75, 220)]));
    } else if (mood === 'pop') {
      scale.setValue(0.2);
      run(Animated.spring(scale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }));
    }
    return () => running.forEach((a) => a.stop());
  }, [mood, tone, scale, glow, dim, shiftX, shiftY]);

  const fill = tone === 'white' ? WHITE : theme.lamp;
  const ink = tone === 'white' ? WINE : theme.lampInk;
  const glowColor = tone === 'white' ? 'rgba(255,255,255,0.6)' : theme.glow;
  const strength = 0.45 + level * 0.11; // level 1 is faint, level 5 is full
  const outer = size * (1 + 1.1 * halo);
  const inner = size * (1 + 0.5 * halo);

  const body =
    tone === 'unlit' ? (
      <View style={[styles.core, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.line }]} />
    ) : tone === 'off' ? (
      <View style={[styles.core, { width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderStyle: 'dashed', borderColor: theme.text }]}>
        {label ? <Animated.Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.label, { maxWidth: size * 0.8 }, { color: theme.text, fontSize: labelSize ?? size * 0.36 }]}>{label}</Animated.Text> : null}
        {sublabel ? <Animated.Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.sub, { maxWidth: size * 0.8 }, { color: theme.text }]}>{sublabel}</Animated.Text> : null}
      </View>
    ) : (
      <>
        <Animated.View
          pointerEvents="none"
          style={[styles.halo, { width: outer, height: outer, borderRadius: outer / 2, backgroundColor: glowColor, opacity: halo ? 0.1 * strength : 0, transform: [{ scale: glow }] }]}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.halo, { width: inner, height: inner, borderRadius: inner / 2, backgroundColor: glowColor, opacity: halo ? 0.22 * strength : 0, transform: [{ scale: glow }] }]}
        />
        <Animated.View
          style={[
            styles.core,
            { width: size, height: size, borderRadius: size / 2, backgroundColor: fill, opacity: dim, transform: [{ translateX: shiftX }, { translateY: shiftY }, { scale }] },
          ]}
        >
          {label ? <Animated.Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4} style={[styles.label, { maxWidth: size * 0.8 }, { color: ink, fontSize: labelSize ?? size * 0.32 }]}>{label}</Animated.Text> : null}
          {sublabel ? <Animated.Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.sub, { maxWidth: size * 0.8 }, { color: ink }]}>{sublabel}</Animated.Text> : null}
        </Animated.View>
      </>
    );

  const box = [{ width: size, height: size }, styles.box, style];
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} hitSlop={8} style={box}>
        {body}
      </Pressable>
    );
  }
  return (
    <View style={box} accessible={!!(accessibilityLabel ?? label)} accessibilityLabel={accessibilityLabel ?? label} accessibilityRole={accessibilityLabel || label ? 'image' : undefined}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  core: { alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.display, letterSpacing: -0.5, textAlign: 'center' },
  sub: { fontFamily: fonts.semi, fontSize: 11, marginTop: -2 },
});
