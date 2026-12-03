import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, PanResponder, StyleSheet, Text, View } from 'react-native';
import { Lamp, type LampMood } from '../../components/Lamp';
import { Body, Caps, H1, Pill, Screen, Stack, TopBar } from '../../components/ui';
import { copy } from '../../copy/en';
import { SWIPE_DISHES } from '../../engine/seed';
import { recordSwipe } from '../../state/store';
import { fonts, useTheme } from '../../theme';
import { WINE } from '../../theme/colors';
import { pulseTo } from '../../nav';

const WIDTH = Dimensions.get('window').width;
const THRESHOLD = WIDTH * 0.25;

export default function Swipes() {
  const theme = useTheme();
  const { redo } = useLocalSearchParams<{ redo?: string }>();
  const [index, setIndex] = useState(0);
  const [mood, setMood] = useState<LampMood>('idle');
  const x = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const dish = SWIPE_DISHES[Math.min(index, SWIPE_DISHES.length - 1)];

  const finish = () => {
    if (redo) router.back();
    else pulseTo(copy.pulse.afterSwipes, '/rules', 2);
  };

  const answer = (liked: boolean | null) => {
    if (busy.current) return;
    busy.current = true;
    if (liked !== null) {
      recordSwipe(dish.features, liked, dish.key);
      Haptics.selectionAsync().catch(() => {});
    }
    setMood(liked === null ? 'idle' : liked ? 'lean-yes' : 'lean-no');
    Animated.timing(x, { toValue: liked === false ? -WIDTH * 1.3 : WIDTH * 1.3, duration: 240, useNativeDriver: true }).start(() => {
      busy.current = false;
      if (index + 1 >= SWIPE_DISHES.length) return finish();
      x.setValue(0);
      setIndex(index + 1);
      setMood('idle');
    });
  };

  // The handlers close over the current dish, so rebuild them when it changes.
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

  const rotate = x.interpolate({ inputRange: [-WIDTH, 0, WIDTH], outputRange: ['-14deg', '0deg', '14deg'] });

  return (
    <Screen>
      <TopBar left={copy.brand} right={redo ? `${index + 1} / ${SWIPE_DISHES.length}` : copy.swipes.step} />
      <Stack>
        <View style={styles.head}>
          <H1 style={{ flex: 1 }}>{copy.swipes.title}</H1>
          <Lamp size={46} mood={mood} />
        </View>
        <Body>{copy.swipes.sub}</Body>
        <View style={styles.dots} accessible accessibilityLabel={`${index + 1} of ${SWIPE_DISHES.length}`}>
          {SWIPE_DISHES.map((d, i) => (
            <View key={d.name} style={[styles.dot, { backgroundColor: i <= index ? WINE : theme.line }]} />
          ))}
        </View>
      </Stack>

      <Animated.View {...pan.panHandlers} style={[styles.card, { backgroundColor: theme.soft, transform: [{ translateX: x }, { rotate }] }]}>
        <Caps>{copy.swipes.cardLabel}</Caps>
        <Text style={[styles.dish, { color: theme.text }]}>{dish.name}</Text>
        <Body>{dish.note}</Body>
      </Animated.View>

      <View style={styles.actions}>
        <Lamp size={84} tone="off" mood="still" label={copy.swipes.no} labelSize={17} onPress={() => answer(false)} />
        <Pill label={copy.swipes.skip} onPress={() => answer(null)} />
        <Lamp size={84} mood="still" label={copy.swipes.yes} labelSize={17} onPress={() => answer(true)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dots: { flexDirection: 'row', gap: 6, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { minHeight: 280, borderRadius: 28, padding: 28, justifyContent: 'flex-end', gap: 10 },
  dish: { fontFamily: fonts.display, fontSize: 44, lineHeight: 45, letterSpacing: -1.3 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
});
