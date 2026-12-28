import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Dimensions, PanResponder, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { copy } from '../copy/en';
import { fonts, useTheme } from '../theme';
import { WINE } from '../theme/colors';
import { fitWords } from '../theme/fitWords';
import { Lamp, type LampMood } from './Lamp';
import { Body, Caps, FONT_CAP, H1, Pill, Stack } from './ui';

const WIDTH = Dimensions.get('window').width;
const THRESHOLD = WIDTH * 0.25;

export type Card = { id: string; name: string; note: string; label?: string };

/**
 * Tinder-style yes or no on a stack of cards. Used for the quick taste questions,
 * the per-cuisine tests and "where and what".
 */
export function SwipeDeck({
  cards,
  title,
  sub,
  onAnswer,
  onDone,
  skipLabel = copy.swipes.skip,
  header,
}: {
  cards: Card[];
  title: string;
  sub: string;
  onAnswer: (card: Card, liked: boolean | null) => void;
  onDone: () => void;
  skipLabel?: string;
  /** Receives the 1-based position, for a counter in the top bar. */
  header?: (position: number, total: number) => ReactNode;
}) {
  const theme = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [mood, setMood] = useState<LampMood>('idle');
  const x = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const card = cards[Math.min(index, cards.length - 1)];

  const answer = (liked: boolean | null) => {
    if (busy.current || !card) return;
    busy.current = true;
    onAnswer(card, liked);
    if (liked !== null) Haptics.selectionAsync().catch(() => {});
    setMood(liked === null ? 'idle' : liked ? 'lean-yes' : 'lean-no');
    Animated.timing(x, { toValue: liked === false ? -WIDTH * 1.3 : WIDTH * 1.3, duration: 240, useNativeDriver: true }).start(() => {
      busy.current = false;
      if (index + 1 >= cards.length) return onDone();
      x.setValue(0);
      setIndex(index + 1);
      setMood('idle');
    });
  };

  // The handlers close over the current card, so rebuild them when it changes.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_e, g) => {
          x.setValue(g.dx);
          setMood(g.dx > 30 ? 'lean-yes' : g.dx < -30 ? 'lean-no' : 'idle');
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dx > THRESHOLD) answer(true);
          else if (g.dx < -THRESHOLD) answer(false);
          else {
            setMood('idle');
            Animated.spring(x, { toValue: 0, friction: 6, useNativeDriver: true }).start();
          }
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [index],
  );

  if (!card) return null;
  // The card's own padding (28) and the page's (24), on both sides.
  const dishSize = fitWords(card.name, 40, width - 2 * (28 + 24), Math.min(fontScale, FONT_CAP));
  const rotate = x.interpolate({ inputRange: [-WIDTH, 0, WIDTH], outputRange: ['-14deg', '0deg', '14deg'] });

  return (
    <>
      {header ? header(index + 1, cards.length) : null}
      <Stack>
        <View style={styles.head}>
          <H1 style={{ flex: 1 }}>{title}</H1>
          <Lamp size={46} mood={mood} />
        </View>
        <Body>{sub}</Body>
        <View style={styles.dots} accessible accessibilityLabel={`${index + 1} of ${cards.length}`}>
          {cards.map((c, i) => (
            <View key={c.id} style={[styles.dot, { backgroundColor: i <= index ? WINE : theme.line }]} />
          ))}
        </View>
      </Stack>

      <Animated.View {...pan.panHandlers} style={[styles.card, height < 620 && { minHeight: 200 }, { backgroundColor: theme.soft, transform: [{ translateX: x }, { rotate }] }]}>
        <Caps>{card.label ?? copy.swipes.cardLabel}</Caps>
        <Text maxFontSizeMultiplier={FONT_CAP} style={[styles.dish, { color: theme.text, fontSize: dishSize, lineHeight: dishSize + 2 }]}>{card.name}</Text>
        <Body>{card.note}</Body>
      </Animated.View>

      <View style={styles.actions}>
        <Lamp size={84} tone="off" mood="still" label={copy.swipes.no} labelSize={17} onPress={() => answer(false)} />
        <Pill label={skipLabel} onPress={() => answer(null)} />
        <Lamp size={84} mood="still" label={copy.swipes.yes} labelSize={17} onPress={() => answer(true)} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { minHeight: 280, borderRadius: 28, padding: 28, justifyContent: 'flex-end', gap: 10 },
  dish: { fontFamily: fonts.display, fontSize: 40, lineHeight: 42, letterSpacing: -1.2 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
});
