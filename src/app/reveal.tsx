import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Lamp } from '../components/Lamp';
import { Sheet } from '../components/Sheet';
import { FONT_CAP, Body, Caps, Cta, Divider, Fine, H1, Pill, Row, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { comboLine, lineFor, pairingLine, plateNames, warningWords } from '../engine/lines';
import { platesOf } from '../engine/taste';
import type { Dish } from '../engine/types';
import { useFeature } from '../components/Feature';
import { demoMode } from '../services/config';
import { crews, refreshCrews, useCrews } from '../services/crews';
import { allowNotifications, cancelVerdictReminder, remindVerdict } from '../services/push';
import { chooseDish, earlierVisits, endVisit, isSaved, pickSomethingNew, setLooked, toggleToTry, useStore } from '../state/store';
import { ThemeProvider, useTheme } from '../theme';
import { fitWords } from '../theme/fitWords';
import { reveal as revealPalette, WHITE, WINE } from '../theme/colors';

/**
 * The one full-colour screen. Wine floods out from the lamp, then N°1 arrives.
 * Scroll down for N°2 and N°3; each fills the screen.
 */
export default function Reveal() {
  const base = useTheme();
  const { width, fontScale } = useWindowDimensions();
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

  const looked = visit?.looked === true;
  const combo = picks.some((p) => p.also);
  const asked = visit?.mood?.courses ?? [];

  const close = () => {
    // Tomorrow: "How was the …?" The first time, this is also when the phone asks about notifications.
    const dish = (picks[chosen] ?? picks[0])?.dish.name;
    if (looked && visitId) cancelVerdictReminder(visitId);
    else if (visitId && dish && !visit?.verdict && menu.source !== 'demo') {
      allowNotifications().then((ok) => {
        if (ok) remindVerdict(visitId, copy.push.verdictTitle(dish), copy.push.verdictBody(menu.place));
      });
    }
    endVisit();
    if (router.canGoBack()) router.back();
    else router.replace('/scan');
  };

  const share = () => {
    const picked = picks[chosen] ?? picks[0];
    if (!picked) return;
    const dish = plateNames(platesOf(picked));
    Share.share({ message: menu.place ? copy.reveal.shareMessage(dish, menu.place) : copy.reveal.shareMessageNoPlace(dish) }).catch(() => {});
  };

  // "Show the table" goes to your tables, where you tap a seat to invite. Without Friends it shares the pick.
  const toTable = () => {
    setTabling(false);
    router.push('/friends');
  };

  // Every pick's name is set in the same size: the longest name decides it.
  const longest = Math.max(0, ...(session?.picks ?? []).map((p) => p.dish.name.length));
  const roomy = longest <= 16 ? 42 : longest <= 28 ? 34 : longest <= 44 ? 28 : 24;
  // And no word may break in two.
  const dishSize = Math.min(roomy, ...(session?.picks ?? []).map((p) => fitWords(p.dish.name, roomy, width - 2 * 24, Math.min(fontScale, FONT_CAP))));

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
                  const lampSize = Math.round((p.also ? (p.also.length > 1 ? 84 : 104) : 140) * k);
                  const warn = warningWords(p.warnings);
                  const pair = pairingLine(p);
                  const anim = i === 0;
                  const plates = platesOf(p);
                  // Courses they asked for that aren't in this pick, because nothing there fits them.
                  const missing = asked.filter((c) => !plates.some((d) => d.section === c));
                  // Two or three names on one page: a smaller lamp and smaller type, so it all fits.
                  const more = (
                    <Pill
                      label={copy.reveal.more}
                      onPress={() =>
                        setInfo(
                          p.also
                            ? { title: copy.reveal.onThePlates, text: [...plates.map((d) => `${d.name}: ${d.about || copy.reveal.noInfo}`), ...(p.pairing?.note ? [`${p.pairing.name}: ${p.pairing.note}`] : [])].join('\n\n') }
                            : { title: p.dish.name, text: p.dish.about || copy.reveal.noInfo },
                        )
                      }
                    />
                  );
                  const whatIsIt = p.pairing?.note && !p.also ? (
                    <Pill label={copy.reveal.whatIsIt(p.pairing.name)} onPress={() => setInfo({ title: p.pairing!.name, text: p.pairing!.note! })} />
                  ) : null;
                  const choose =
                    chosen === i ? <Caps>{copy.reveal.chosen}</Caps> : <Pill label={copy.reveal.chooseThis} onPress={() => visitId && chooseDish(visitId, i)} />;
                  // Three courses on a short phone need every bit of the page, and "Back again" takes two lines, so the lamp makes room.
                  const lampFits = plates.length === 1 || pageHeight >= (plates.length > 2 ? 420 : 340) + (i === 0 && lastDish ? 130 : 0);
                  // Shows what in this dish matches their taste. Not on the wildcard, which is meant to be a stretch.
                  const fits = p.role !== 'wildcard' && pageHeight >= 500 && plates.length < 3 ? p.why.slice(0, 3) : [];
                  const priceBeside = plates.length > 2 || !lampFits;
                  const plateSize = Math.round((plates.length > 2 ? 21 : longest > 44 ? 21 : 27) * k);
                  return (
                    <View key={`${i}-${p.dish.id}`} style={[styles.page, { height: pageHeight, paddingTop: lampFits ? Math.round((p.also ? 48 : 72) * k * k) : 4, gap: Math.round((p.also ? 14 : 16) * k) }]}>
                      {lampFits ? (
                        <Animated.View style={anim ? { opacity: steps[0], transform: [{ scale: steps[0].interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] } : undefined}>
                          <Lamp size={lampSize} halo={0.6} tone="white" mood="idle" label={`N°${i + 1}`} labelSize={Math.round(lampSize * 0.32)} />
                        </Animated.View>
                      ) : null}
                      <Animated.View style={[{ gap: 6 }, anim ? rise(steps[1]) : undefined]}>
                        {i === 0 && lastDish ? <Caps>{copy.reveal.backAgain(lastDish)}</Caps> : null}
                        {i === 0 && !lastDish && menu.sharing && picks.length > 1 ? <Caps>{copy.reveal.sharing}</Caps> : null}
                        {p.dish.recommended && !p.also ? <Caps>{copy.reveal.chefPick}</Caps> : null}
                        {p.also ? (
                          plates.map((d, n) => (
                            <View key={d.id} style={{ gap: 3 }}>
                              {n > 0 ? <Divider /> : null}
                              <Caps style={n > 0 ? { marginTop: 5 } : undefined}>{courseLabel(d, n)}</Caps>
                              <Row style={{ alignItems: 'flex-start' }}>
                                <H1 numberOfLines={priceBeside ? 2 : 3} style={{ flex: 1, fontSize: plateSize, lineHeight: plateSize + 3, letterSpacing: -0.5 }}>
                                  {d.name}
                                </H1>
                                {d.price && priceBeside ? <Strong style={{ fontSize: 15 }}>{d.price}</Strong> : null}
                              </Row>
                              {d.price && !priceBeside ? <Strong style={{ fontSize: 15 }}>{d.price}</Strong> : null}
                            </View>
                          ))
                        ) : (
                          <>
                            <H1 numberOfLines={3} style={{ fontSize: Math.round(dishSize * k), lineHeight: Math.round((dishSize + 2) * k) }}>
                              {p.dish.name}
                            </H1>
                            {p.dish.price ? <Strong style={{ fontSize: 15 }}>{p.dish.price}</Strong> : null}
                          </>
                        )}
                      </Animated.View>
                      <Animated.View style={[{ gap: 8 }, anim ? rise(steps[2]) : undefined]}>
                        <Body numberOfLines={3}>{p.also ? [comboLine(p), pair].filter(Boolean).join(' ') : lineFor(p)}</Body>
                        {fits.length > 0 ? (
                          <Fine style={{ color: WHITE }}>{copy.reveal.yourTaste(fits.map((f) => copy.taste.words[f].toLowerCase()).join(', '))}</Fine>
                        ) : null}
                        {p.also ? null : <Row>{more}</Row>}
                      </Animated.View>
                      <Animated.View style={[{ gap: 8 }, anim ? rise(steps[3]) : undefined]} onLayout={anim ? (e) => setRoomForHint(e.nativeEvent.layout.y + e.nativeEvent.layout.height < pageHeight - HINT_SPACE) : undefined}>
                        {pair && !p.also ? <Strong style={{ fontSize: 15 }}>{pair}</Strong> : null}
                        {i === 0 && !pair && !hasDrinks ? <Fine>{copy.reveal.noDrinks}</Fine> : null}
                        {/* A combination has less room: its buttons share a line, and "Tell me more" covers the drink too. */}
                        {p.also || whatIsIt ? (
                          <Row wrap gap={8}>
                            {p.also && i > 0 && visitId ? choose : null}
                            {p.also ? more : whatIsIt}
                          </Row>
                        ) : null}
                        {missing.map((c) => (
                          <Fine key={c}>{copy.reveal.noCourse(copy.mood.courses.names[c].toLowerCase())}</Fine>
                        ))}
                        {p.disliked ? <Fine>{copy.reveal.disliked(p.disliked.map((n) => n.toLowerCase()).join(', '))}</Fine> : null}
                        {warn ? <Fine>{copy.reveal.mayContain(warn)}</Fine> : null}
                        {i === 0 && lastDish && visitId && renewed === 'no' ? (
                          <Row>
                            <Pill label={copy.reveal.somethingNew} onPress={() => setRenewed(pickSomethingNew() ? 'yes' : 'nothing')} />
                          </Row>
                        ) : null}
                        {i === 0 && renewed === 'nothing' ? <Fine>{copy.reveal.nothingNew}</Fine> : null}
                        {i > 0 && visitId && !p.also ? (
                          <Row wrap>
                            {choose}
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
                          <Text allowFontScaling={false} style={styles.hint}>{combo ? copy.reveal.comboHint : copy.reveal.scrollHint(picks.length)}</Text>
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
                  <View key={`${i}-${p.dish.id}`} style={[styles.dot, i === page && styles.dotOn]} />
                ))}
              </View>
            ) : null}
          </View>

          <Animated.View style={[styles.pad, { gap: 12, alignItems: 'center', paddingBottom: 8 }, rise(steps[4])]}>
            {picks.length > 0 ? <Cta tone="white" label={copy.reveal.share} onPress={friendsOn ? openTables : share} /> : null}
            <Row wrap style={{ justifyContent: 'center' }}>
              {picks.length > 0 && friendsOn ? <Pill label={copy.reveal.shareShort} accessibilityLabel={copy.reveal.sharePick} onPress={share} /> : null}
              {visitId && !visit?.verdict ? (
                <Pill label={copy.reveal.justLooking} on={looked} accessibilityHint={copy.reveal.justLookingHint} onPress={() => setLooked(visitId, !looked)} />
              ) : null}
              <Pill label={width < 380 ? copy.reveal.menuShort : copy.reveal.menu} accessibilityLabel={copy.reveal.menu} onPress={() => router.push('/menu')} />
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

/** "To start", "Then", "To finish": what each dish of a combination is, by when it's eaten. */
const courseLabel = (d: Dish, at: number) =>
  d.section === 'starter' ? copy.reveal.toStart : d.section === 'dessert' ? copy.reveal.toFinish : at > 0 ? copy.reveal.then : copy.reveal.theMain;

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
