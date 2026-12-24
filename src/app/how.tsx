import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Lamp } from '../components/Lamp';
import { Body, Caps, Cta, Fine, H1, H2, Pill, Row, Screen, Stack, Strong, TopBar, useCompact } from '../components/ui';
import { copy } from '../copy/en';
import { cafeLinde } from '../data/demoMenus';
import { ThemeProvider, useTheme } from '../theme';
import { day, reveal, WHITE, WINE } from '../theme/colors';

/** A small Café Linde menu in the camera's frame, with the lamp to tap underneath. */
function PhotoArt() {
  const compact = useCompact();
  const dishes = cafeLinde.dishes.filter((d) => d.section === 'main').slice(0, compact ? 3 : 5);
  return (
    <View style={[styles.art, styles.middle, { gap: 26 }]}>
      <View style={styles.frame}>
        <ThemeProvider palette={day}>
          <View style={styles.paper}>
            <Caps center style={{ color: WINE }}>{cafeLinde.place}</Caps>
            {dishes.map((d) => (
              <Row key={d.id} style={{ justifyContent: 'space-between' }}>
                <Fine numberOfLines={1} style={{ flexShrink: 1 }}>{d.name}</Fine>
                <Fine>{d.price}</Fine>
              </Row>
            ))}
          </View>
        </ThemeProvider>
      </View>
      <Lamp size={52} mood="glow" halo={0.7} />
    </View>
  );
}

/** The button, and one of the three questions. Drawn, not tappable. */
function ReadArt() {
  const compact = useCompact();
  const theme = useTheme();
  const [, , [, starving]] = copy.mood.steps[0].options;
  const [[, light]] = copy.mood.steps[0].options;
  return (
    <View style={[styles.art, { justifyContent: 'center', gap: compact ? 20 : 26, paddingHorizontal: compact ? 16 : 24 }]}>
      <View style={styles.button}>
        <Strong style={{ color: WHITE }}>{`${copy.home.readIt} · ${copy.home.pages(1)}`}</Strong>
      </View>
      <View style={[styles.question, { backgroundColor: theme.bg }]}>
        <H2>{copy.mood.steps[0].q}</H2>
        <Row wrap gap={8}>
          <View style={[styles.answer, { backgroundColor: theme.tint }]}>
            <Strong style={styles.answerText}>{light}</Strong>
          </View>
          <View style={[styles.answer, { backgroundColor: theme.inverseBg }]}>
            <Strong style={[styles.answerText, { color: theme.inverseText }]}>{`✓ ${starving}`}</Strong>
          </View>
        </Row>
      </View>
    </View>
  );
}

/** The first pick, as the reveal shows it. */
function PicksArt() {
  const dish = cafeLinde.dishes.find((d) => d.id === 'chicken') ?? cafeLinde.dishes[0];
  return (
    <ThemeProvider palette={reveal}>
      <View style={[styles.art, { justifyContent: 'space-between', padding: 24, paddingBottom: 14 }]}>
        <Lamp size={72} tone="white" mood="still" halo={0.4} label="N°1" labelSize={23} />
        <View style={{ gap: 4 }}>
          <H2>{dish.name}</H2>
          <Strong>{dish.price}</Strong>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text allowFontScaling={false} style={{ color: WHITE, fontSize: 18, lineHeight: 20 }}>↑</Text>
          <Fine center>{copy.reveal.scrollHint(3)}</Fine>
        </View>
      </View>
    </ThemeProvider>
  );
}

const STEPS: { key: keyof typeof copy.how.steps; art: ReactNode; wine?: boolean }[] = [
  { key: 'photo', art: <PhotoArt /> },
  { key: 'read', art: <ReadArt /> },
  { key: 'picks', art: <PicksArt />, wine: true },
];

/** How it works, in three steps. Opens by itself before the first scan, and from the scan screen after that. */
export default function How() {
  const theme = useTheme();
  const compact = useCompact();
  const [at, setAt] = useState(0);
  const step = STEPS[at];
  const words = copy.how.steps[step.key];
  const last = at === STEPS.length - 1;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/scan'));

  return (
    <Screen fit>
      <Stack gap={compact ? 16 : 24}>
        <TopBar left={copy.how.open} right={<Pill label={copy.how.skip} onPress={close} />} />
        <View
          style={[styles.box, { height: compact ? 250 : 320, backgroundColor: step.wine ? WINE : theme.soft }]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {step.art}
        </View>
        <Stack>
          <H1>{words.title}</H1>
          <Body>{words.text}</Body>
        </Stack>
      </Stack>
      <Stack gap={20}>
        <View style={styles.dots} accessible accessibilityLabel={copy.how.step(at + 1, STEPS.length)}>
          {STEPS.map((s, i) => (
            <View key={s.key} style={[styles.dot, { backgroundColor: i === at ? WINE : theme.line }]} />
          ))}
        </View>
        <Cta label={last ? copy.how.done : copy.how.next} onPress={() => (last ? close() : setAt(at + 1))} />
      </Stack>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 28, overflow: 'hidden' },
  art: { flex: 1 },
  middle: { alignItems: 'center', justifyContent: 'center' },
  frame: { borderWidth: 2, borderStyle: 'dashed', borderColor: WINE, borderRadius: 22, padding: 10 },
  paper: { width: 216, borderRadius: 12, backgroundColor: WHITE, paddingHorizontal: 14, paddingVertical: 12, gap: 5 },
  button: { height: 52, borderRadius: 26, backgroundColor: WINE, alignItems: 'center', justifyContent: 'center' },
  question: { borderRadius: 24, padding: 18, gap: 12 },
  answer: { height: 40, paddingHorizontal: 13, borderRadius: 20, justifyContent: 'center' },
  answerText: { fontSize: 14 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 18, height: 6, borderRadius: 3 },
});
