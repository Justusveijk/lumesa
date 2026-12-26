import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { copy } from '../copy/en';
import type { Course, Mood } from '../engine/types';
import { setTonight, useStore } from '../state/store';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';
import { Caps, Chip, Cta, Fine, H2, Pill, Row } from './ui';

type Step = (typeof copy.mood.steps)[number];

/**
 * Three quick taps while the menu is read: hunger, drinking, craving.
 * Each answer lands with a little bounce and a tick, like a lesson in a language app.
 * Answers shape tonight's picks only.
 * `courses` arrives once the menu is read. With more than one, the last question is which ones they're having.
 */
export function MoodCheck({ courses = [], onProgress }: { courses?: Course[]; onProgress?: (answered: number, finished: boolean) => void }) {
  const theme = useTheme();
  const tonight = useStore((s) => s.tonight);
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const enter = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const doneLine = useRef(copy.mood.done[Math.floor(Math.random() * copy.mood.done.length)]).current;
  const steps = copy.mood.steps;
  const [skipped, setSkipped] = useState(false);
  const [having, setHaving] = useState<Course[]>([]);
  const total = steps.length + (courses.length > 1 ? 1 : 0);
  const finished = skipped || step >= total;

  useEffect(() => {
    onProgress?.(step, finished);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, finished]);

  const toggle = (c: Course) => {
    Haptics.selectionAsync().catch(() => {});
    setHaving((h) => (h.includes(c) ? h.filter((x) => x !== c) : [...h, c]));
  };
  const pickNow = () => {
    setTonight({ ...(tonight ?? {}), courses: courses.filter((c) => having.includes(c)) });
    setStep(total);
  };

  const answer = (s: Step, value: string) => {
    if (chosen) return;
    setChosen(value);
    Haptics.selectionAsync().catch(() => {});
    setTonight({ ...(tonight ?? {}), [s.key]: value } as Mood);
    pop.setValue(0.85);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    setTimeout(() => {
      Animated.timing(enter, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
        setChosen(null);
        setStep((n) => n + 1);
        Animated.timing(enter, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      });
    }, 420);
  };

  const slide = { opacity: enter, transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] };

  return (
    <View style={[styles.card, { backgroundColor: theme.soft }]}>
      {/* Label and dots side by side when they fit; on narrower phones the dots move to their own line. */}
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Caps style={{ flexShrink: 1 }}>{copy.mood.intro}</Caps>
        <View style={styles.dots} accessible accessibilityLabel={`${Math.min(step, total)} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: skipped || i < step ? WINE : theme.line }]} />
          ))}
        </View>
      </Row>
      <Animated.View style={[{ gap: 12 }, slide]}>
        {finished ? (
          <H2>{doneLine}</H2>
        ) : step === steps.length ? (
          <>
            <H2>{copy.mood.courses.q}</H2>
            <Fine>{copy.mood.courses.sub}</Fine>
            <Row wrap gap={8}>
              {courses.map((c) => (
                <Chip key={c} on={having.includes(c)} label={having.includes(c) ? `✓ ${copy.mood.courses.names[c]}` : copy.mood.courses.names[c]} onPress={() => toggle(c)} />
              ))}
            </Row>
            <Cta label={copy.mood.courses.go} onPress={pickNow} />
          </>
        ) : (
          <>
            <H2>{steps[step].q}</H2>
            <View style={styles.options}>
              {steps[step].options.map(([value, label]) => {
                const on = chosen === value;
                return (
                  <Animated.View key={value} style={on ? { transform: [{ scale: pop }] } : undefined}>
                    <Pressable
                      onPress={() => answer(steps[step], value)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      style={[styles.option, { backgroundColor: on ? theme.inverseBg : theme.tint }]}
                    >
                      <Text maxFontSizeMultiplier={1.15} style={[styles.optionText, { color: on ? theme.inverseText : theme.text }]}>
                        {on ? `✓ ${label}` : label}
                      </Text>
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
            <Row>
              <Pill label={copy.mood.skip} onPress={() => setSkipped(true)} />
            </Row>
          </>
        )}
      </Animated.View>
      {finished || step >= steps.length ? null : <Fine>{' '}</Fine>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 18, gap: 12 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 18, height: 6, borderRadius: 3 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center' },
  optionText: { fontFamily: fonts.semi, fontSize: 15 },
});
