import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Share, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Lamp } from '../components/Lamp';
import { Sheet } from '../components/Sheet';
import { Body, Caps, Cta, Fine, H1, Pill, Row, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { lineFor, pairingLine, warningWords } from '../engine/lines';
import { useFeature } from '../components/Feature';
import { demoMode } from '../services/config';
import { crews, refreshCrews, useCrews } from '../services/crews';
import { allowNotifications, remindVerdict } from '../services/push';
import { chooseDish, earlierVisits, endVisit, isSaved, pickSomethingNew, toggleToTry, useStore } from '../state/store';
import { ThemeProvider, useTheme } from '../theme';
import { reveal as revealPalette, WINE } from '../theme/colors';

/**
 * The one full-colour screen. Wine floods out from the lamp, then N°1 arrives.
 * Scroll down for N°2 and N°3; each fills the screen.
 */
export default function Reveal() {
  const base = useTheme();
  const session = useStore((s) => s.session);
  const visits = useStore((s) => s.visits);
  const toTry = useStore((s) => s.toTry);
  const toTryOn = useFeature('toTry');
  const friendsOn = useFeature('friends');
  const flood = useRef(new Animated.Value(0)).current;
  const steps = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
  const [pageHeight, setPageHeight] = useState(0);
  const [page, setPage] = useState(0);
  // With a long dish name or larger text the first page fills up: then the swipe hint steps aside.
  const [roomForHint, setRoomForHint] = useState(true);
  // "Tell me more" and "What's a …?" open in a sheet, so a pick never grows past its page.
  const [info, setInfo] = useState<{ title: string; text: string } | null>(null);
  // "Show the table": pick which table gets this place put up for a vote.
  const [tabling, setTabling] = useState(false);
  const [tabled, setTabled] = useState('');
  const account = useStore((s) => s.account);
  const { crews: tables, busy } = useCrews();
  // 'Something new this time': offered once, then replaced by what happened.
  const [renewed, setRenewed] = useState<'no' | 'yes' | 'nothing'>('no');
  const nudge = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!session) {
      router.replace('/scan');
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.sequence([
      Animated.timing(flood, { toValue: 1, duration: 700, easing: Easing.bezier(0.6, 0, 0.2, 1), useNativeDriver: true }),
      Animated.stagger(
        180,
        steps.map((v) => Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true })),
      ),
    ]).start();
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(nudge, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(nudge, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    bob.start();
    return () => bob.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!session) return null;
  const { menu, picks, visitId } = session;
  const visit = visits.find((v) => v.id === visitId);
  const chosen = visit?.chosen ?? 0;
  const before = earlierVisits(visits, menu.id, visitId);
  const lastDish = before[0] ? (before[0].picks[before[0].chosen] ?? before[0].picks[0]).dish.name : null;
  const hasDrinks = menu.dishes.some((d) => d.section === 'drink');

  const close = () => {
    // Tomorrow: "How was the …?" The first time, this is also when the phone asks about notifications.
    const dish = (picks[chosen] ?? picks[0])?.dish.name;
    if (visitId && dish && menu.source !== 'demo') {
      allowNotifications().then((ok) => {
        if (ok) remindVerdict(visitId, copy.push.verdictTitle(dish), copy.push.verdictBody(menu.place));
      });
    }
    endVisit();
    if (router.canGoBack()) router.back();
    else router.replace('/scan');
  };

  const share = () => {
    const dish = (picks[chosen] ?? picks[0])?.dish.name;
    if (!dish) return;
    Share.share({ message: menu.place ? copy.reveal.shareMessage(dish, menu.place) : copy.reveal.shareMessageNoPlace(dish) }).catch(() => {});
  };

  // "Show the table" goes to your tables, where you tap a seat to invite. Without Friends it shares the pick.
  const toTable = () => {
    setTabling(false);
    router.push('/friends');
  };

  // Every pick's name is set in the same size: the longest name decides it.
  const longest = Math.max(0, ...(session?.picks ?? []).map((p) => p.dish.name.length));
  const dishSize = longest <= 16 ? 42 : longest <= 28 ? 34 : longest <= 44 ? 28 : 24;

  const openTables = () => {
    setTabled('');
    setTabling(true);
    if (demoMode || account) refreshCrews();
  };

  const rise = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] });
  const onLayout = (e: LayoutChangeEvent) => setPageHeight(e.nativeEvent.layout.height);

  return (
    <ThemeProvider palette={revealPalette}>
      <View style={{ flex: 1, backgroundColor: base.bg }}>
        <StatusBar style="light" />
        <Animated.View
          pointerEvents="none"
          style={[styles.flood, { transform: [{ scale: flood.interpolate({ inputRange: [0, 1], outputRange: [0.4, 14] }) }] }]}
        />
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.pad}>
            <TopBar left={menu.place} right={<Pill label={copy.reveal.close} onPress={close} />} />
          </View>

          <View style={{ flex: 1 }} onLayout={onLayout}>
            {pageHeight > 0 ? (
              <ScrollView
                pagingEnabled
                showsVerticalScrollIndicator={false}
                decelerationRate="fast"
                onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.y / pageHeight))}
              >
                {picks.length === 0 ? (
                  <View style={[styles.page, { height: pageHeight }]}>
                    <Lamp size={160} tone="white" mood="sad" />
                    <H1 style={styles.dish}>{copy.reveal.nothingTitle}</H1>
                    <Body>{copy.reveal.nothingLine}</Body>
                  </View>
                ) : null}
                {picks.map((p, i) => {
                  // Everything scales with the room on this phone, from a 14 Pro Max down to an SE.
                  const k = Math.max(0.66, Math.min(1, pageHeight / 600));
                  const lampSize = Math.round(140 * k);
                  const warn = warningWords(p.warnings);
                  const pair = pairingLine(p);
                  const anim = i === 0;
                  return (
                    <View key={p.dish.id} style={[styles.page, { height: pageHeight, paddingTop: Math.round(72 * k * k), gap: Math.round(16 * k) }]}>
                      <Animated.View style={anim ? { opacity: steps[0], transform: [{ scale: steps[0].interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] } : undefined}>
                        <Lamp size={lampSize} halo={0.6} tone="white" mood="idle" label={`N°${i + 1}`} labelSize={Math.round(lampSize * 0.32)} />
                      </Animated.View>
                      <Animated.View style={[{ gap: 6 }, anim ? rise(steps[1]) : undefined]}>
                        {i === 0 && lastDish ? <Caps>{copy.reveal.backAgain(lastDish)}</Caps> : null}
                        {i === 0 && !lastDish && menu.sharing && picks.length > 1 ? <Caps>{copy.reveal.sharing}</Caps> : null}
                        {p.dish.recommended ? <Caps>{copy.reveal.chefPick}</Caps> : null}
                        <H1 numberOfLines={3} style={{ fontSize: Math.round(dishSize * k), lineHeight: Math.round((dishSize + 2) * k) }}>
                          {p.dish.name}
                        </H1>
                        {p.dish.price ? <Strong style={{ fontSize: 15 }}>{p.dish.price}</Strong> : null}
                      </Animated.View>
                      <Animated.View style={[{ gap: 8 }, anim ? rise(steps[2]) : undefined]}>
                        <Body numberOfLines={3}>{lineFor(p)}</Body>
                        <Row>
                          <Pill label={copy.reveal.more} onPress={() => setInfo({ title: p.dish.name, text: p.dish.about || copy.reveal.noInfo })} />
                        </Row>
                      </Animated.View>
                      <Animated.View style={[{ gap: 8 }, anim ? rise(steps[3]) : undefined]} onLayout={anim ? (e) => setRoomForHint(e.nativeEvent.layout.y + e.nativeEvent.layout.height < pageHeight - HINT_SPACE) : undefined}>
                        {pair ? <Strong style={{ fontSize: 15 }}>{pair}</Strong> : null}
                        {i === 0 && !pair && !hasDrinks ? <Fine>{copy.reveal.noDrinks}</Fine> : null}
                        {p.pairing?.note ? (
                          <Row>
                            <Pill label={copy.reveal.whatIsIt(p.pairing.name)} onPress={() => setInfo({ title: p.pairing!.name, text: p.pairing!.note! })} />
                          </Row>
                        ) : null}
                        {p.disliked ? <Fine>{copy.reveal.disliked(p.disliked.map((n) => n.toLowerCase()).join(', '))}</Fine> : null}
                        {warn ? <Fine>{copy.reveal.mayContain(warn)}</Fine> : null}
                        {i === 0 && lastDish && visitId && renewed === 'no' ? (
                          <Row>
                            <Pill label={copy.reveal.somethingNew} onPress={() => setRenewed(pickSomethingNew() ? 'yes' : 'nothing')} />
                          </Row>
                        ) : null}
                        {i === 0 && renewed === 'nothing' ? <Fine>{copy.reveal.nothingNew}</Fine> : null}
                        {i > 0 && visitId ? (
                          <Row wrap>
                            {chosen === i ? (
                              <Caps>{copy.reveal.chosen}</Caps>
                            ) : (
                              <Pill label={copy.reveal.chooseThis} onPress={() => chooseDish(visitId, i)} />
                            )}
                            {toTryOn && chosen !== i ? (
                              <Pill
                                label={isSaved(toTry, p.dish.name, menu.id) ? copy.toTry.saved : copy.toTry.save}
                                onPress={() => toggleToTry({ name: p.dish.name, place: menu.place || undefined, menuId: menu.id })}
                              />
                            ) : null}
                          </Row>
                        ) : null}
                      </Animated.View>
                      {i === 0 && picks.length > 1 && roomForHint ? (
                        <Animated.View
                          pointerEvents="none"
                          style={[styles.nudge, { opacity: steps[4], transform: [{ translateY: nudge.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }]}
                        >
                          <Text allowFontScaling={false} style={styles.arrow}>↑</Text>
                          <Text allowFontScaling={false} style={styles.hint}>{copy.reveal.scrollHint(picks.length)}</Text>
                        </Animated.View>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            ) : null}
            {picks.length > 1 ? (
              <View pointerEvents="none" style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {picks.map((p, i) => (
                  <View key={p.dish.id} style={[styles.dot, i === page && styles.dotOn]} />
                ))}
              </View>
            ) : null}
          </View>

          <Animated.View style={[styles.pad, { gap: 12, alignItems: 'center', paddingBottom: 8 }, rise(steps[4])]}>
            {picks.length > 0 ? <Cta tone="white" label={copy.reveal.share} onPress={friendsOn ? openTables : share} /> : null}
            <Row wrap style={{ justifyContent: 'center' }}>
              {picks.length > 0 && friendsOn ? <Pill label={copy.reveal.sharePick} onPress={share} /> : null}
              <Pill label={copy.reveal.menu} onPress={() => router.push('/menu')} />
            </Row>
            <Fine center>{copy.reveal.allergens}</Fine>
          </Animated.View>
        </SafeAreaView>

        <Sheet open={info !== null} onClose={() => setInfo(null)}>
          <H1 style={{ fontSize: 26, lineHeight: 29 }}>{info?.title}</H1>
          <Body>{info?.text}</Body>
          <Cta tone="white" label={copy.reveal.gotIt} onPress={() => setInfo(null)} />
        </Sheet>

        <Sheet open={tabling} onClose={() => setTabling(false)}>
          <H1 style={{ fontSize: 26, lineHeight: 29 }}>{copy.reveal.tableTitle}</H1>
          {tables.length > 0 && menu.place ? (
            <>
              <Body>{tabled || copy.reveal.tableSub(menu.place)}</Body>
              <Row wrap>
                {tables.map((t) => (
                  <Pill
                    key={t.id}
                    label={t.name}
                    disabled={busy}
                    onPress={() =>
                      crews
                        .suggest(t.id, menu.place)
                        .then(() => setTabled(copy.toTry.putUp(t.name)))
                        .catch(() => setTabled(copy.friends.errors.offline))
                    }
                  />
                ))}
              </Row>
              <Cta tone="white" label={copy.reveal.backToPicks} onPress={() => setTabling(false)} />
            </>
          ) : (
            <>
              <Body>{copy.reveal.noTables}</Body>
              <Cta tone="white" label={copy.reveal.setTable} onPress={toTable} />
              <Row style={{ justifyContent: 'center' }}>
                <Pill label={copy.reveal.sharePick} onPress={share} />
              </Row>
            </>
          )}
        </Sheet>
      </View>
    </ThemeProvider>
  );
}

/** What the arrow and "Swipe up" need at the bottom of the page. */
const HINT_SPACE = 52;

const styles = StyleSheet.create({
  flood: { position: 'absolute', left: 24, top: 170, width: 190, height: 190, borderRadius: 95, backgroundColor: WINE },
  pad: { paddingHorizontal: 24, paddingTop: 12 },
  // Starts low enough that the lamp's glow is never clipped by the top of the page.
  page: { paddingHorizontal: 24, justifyContent: 'flex-start', overflow: 'hidden' },
  dish: { fontSize: 42, lineHeight: 44 },
  hint: { color: '#FFFFFF', fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  arrow: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 20, lineHeight: 22 },
  nudge: { position: 'absolute', left: 0, right: 0, bottom: 6, alignItems: 'center', gap: 2 },
  dots: { position: 'absolute', right: 10, top: 0, bottom: 0, justifyContent: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  dotOn: { height: 22, backgroundColor: '#FFFFFF' },
});
