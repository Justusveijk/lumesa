import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, View } from 'react-native';
import { Lamp } from '../components/Lamp';
import { MoodCheck } from '../components/MoodCheck';
import { Body, Cta, Fine, H1, Pill, Screen, Stack, TopBar } from '../components/ui';
import { useTheme } from '../theme';
import { copy } from '../copy/en';
import type { Menu } from '../engine/types';
import { pending } from '../nav';
import { currentSpot, locatePlace } from '../services/location';
import { matchPlace } from '../services/places';
import { MenuError, menuService } from '../services/menu';
import { sharedMenu } from '../services/nearby';
import { getState, hasPlus, hereNow, paywallOn, sameMenu, setHereAt, setSpot, setTonight, startVisit, type Spot } from '../state/store';

const isPdfAtStart = () => !!pending.pdf;
/** The map hands the branch over as a small JSON string. */
function branchFrom(at?: string): { id: string; name: string; lat: number; lng: number } | null {
  try {
    const b = at ? JSON.parse(at) : null;
    return b && typeof b.id === 'string' && typeof b.name === 'string' && typeof b.lat === 'number' && typeof b.lng === 'number' ? b : null;
  } catch {
    return null;
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How often the "busy" line changes. Fast enough that the wait never feels stuck. */
const LINE_EVERY = 2800;
/** About when a Lumesa+ read of a long menu is done; a free read still going then hears about it once. */
const PLUS_DONE = 12000;

/**
 * Seconds a long menu takes to read (for the progress bar). Lumesa+ reads every page at the same
 * time; free reads the whole menu in one go (scripts/bench-read, 14 Dec: about 10 s against 40-65 s).
 */
function readSeconds(pdf: boolean, pages: number, plus: boolean) {
  if (!pdf && pages <= 2) return 0;
  if (plus) return 12;
  return pdf ? 50 : Math.round((10 + pages * 5.5) / 5) * 5;
}

/**
 * The lamp flickers while it thinks, then flares when it has found the dish.
 * Meanwhile, three quick questions about tonight's vibe.
 */
export default function Reading() {
  const { mode, menuId, at } = useLocalSearchParams<{ mode: 'scan' | 'known' | 'shared'; menuId?: string; at?: string }>();
  const [line, setLine] = useState(0);
  const [found, setFound] = useState(false);
  const [first, setFirst] = useState(false);
  const [place, setPlace] = useState('');
  const [failed, setFailed] = useState<null | MenuError['kind']>(null);
  const [attempt, setAttempt] = useState(0);
  const mood = useRef({ answered: 0, finished: false });
  const autoRetries = useRef(0);
  const theme = useTheme();
  // A big menu takes a while. Say so up front, and show it moving.
  const [pagesAtStart] = useState(() => pending.images.length);
  const [plus] = useState(() => hasPlus());
  const [seconds] = useState(() => (mode !== 'scan' ? 0 : readSeconds(isPdfAtStart(), pagesAtStart, plus)));
  // Free, on a long menu, while Lumesa+ is for sale: one line about the faster read.
  const [plusLine, setPlusLine] = useState<string | null>(null);
  const plusShownAt = useRef(0);
  const progress = useRef(new Animated.Value(0)).current;
  const [moodDone, setMoodDone] = useState(false);
  const isPdf = !!pending.pdf;
  const lines = copy.reading.lines;

  useEffect(() => {
    setTonight(null);
  }, []);

  useEffect(() => {
    let alive = true;
    // iOS cuts the connection when the app is left mid-read. Remember that, and read again on return.
    let away = AppState.currentState !== 'active';
    const watch = AppState.addEventListener('change', (st) => {
      if (st !== 'active') away = true;
    });
    setFailed(null);
    setFound(false);
    progress.setValue(0);
    if (seconds > 0) Animated.timing(progress, { toValue: 0.94, duration: seconds * 2600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    // Loop through the busy lines; "Got it." is kept for the end.
    // Start somewhere new each time, so the same lines don't always open the wait.
    setLine(Math.floor(Math.random() * (lines.length - 1)));
    const tick = setInterval(() => {
      setLine((l) => (l + 1) % (lines.length - 1));
      // The Lumesa+ line stays up for two turns, so it can be read.
      if (plusShownAt.current && Date.now() - plusShownAt.current > LINE_EVERY * 2 - 200) setPlusLine(null);
    }, LINE_EVERY);
    const upsell =
      mode === 'scan' && seconds > 0 && !plus && paywallOn()
        ? setTimeout(() => {
            plusShownAt.current = Date.now();
            setPlusLine(copy.reading.plusLines[Math.floor(Math.random() * copy.reading.plusLines.length)]);
          }, PLUS_DONE)
        : null;

    (async () => {
      try {
        let menu: Menu | undefined;
        let sharedSpot: Spot | null = null;
        if (mode === 'known') {
          menu = menuId ? getState().menus[menuId] : undefined;
          await wait(1300);
        } else if (mode === 'shared') {
          // A menu Lumesa already has for this place: no scanning needed.
          if (!menuId) throw new MenuError('unreadable');
          const [got] = await Promise.all([sharedMenu(menuId), wait(1300)]);
          menu = got.menu;
          sharedSpot = got.spot;
          // Picked on the map for a branch that borrows another branch's menu: it becomes its own
          // place here, under that branch's name and spot.
          const branch = branchFrom(at);
          if (branch) {
            menu = { ...menu, id: branch.id, place: branch.name, borrowed: true };
            sharedSpot = { lat: branch.lat, lng: branch.lng };
          }
        } else {
          const { images, pdf } = pending;
          if (images.length === 0 && !pdf) throw new MenuError('unreadable');
          // Never shorter than a beat, so the lamp gets to think.
          // "I'm here" was tapped on the map: the server files this menu under that exact place.
          const at = hereNow();
          const place = at?.id ? { id: at.id, name: at.name, address: at.address ?? '', lat: at.spot.lat, lng: at.spot.lng } : null;
          [menu] = await Promise.all([menuService.read({ images, pdf, place, plus }), wait(1800)]);
        }
        if (!alive) return;
        if (!menu) throw new MenuError('unreadable');
        pending.images = [];
        pending.pdf = null;
        clearInterval(tick);
        if (upsell) clearTimeout(upsell);
        if (!menu.place && hereNow()) menu.place = hereNow()!.name; // a menu with no name printed, scanned from the map's "I'm here"
        setPlace(menu.place);
        const known = sameMenu(getState().menus, menu);
        const placeId = known?.id ?? menu.id;
        setFirst(menu.firstScan === true && !known);
        setLine(lines.length - 1);
        setFound(true);
        Animated.timing(progress, { toValue: 1, duration: 250, useNativeDriver: false }).start();
        await wait(900);
        // The picks wait for the vibe check: answered in full, or skipped. Never cut off mid-read.
        while (alive && !mood.current.finished) await wait(150);
        if (!alive) return;
        // Pin the place for the map by looking its name up nearby. Never holds up the reveal,
        // and never uses where the phone is: menus get scanned at home too.
        const scanned = menu;
        const here = hereNow();
        if (mode === 'shared') {
          // The server knows exactly where this place is.
          if (sharedSpot && getState().pinPlaces && !getState().spots[placeId]) setSpot(placeId, sharedSpot);
        } else if (mode !== 'known' && scanned.source !== 'demo' && here) {
          // "I'm here" was tapped on the map: that's exactly where this menu belongs.
          setSpot(placeId, here.spot);
          setHereAt(null);
        } else if (mode !== 'known' && scanned.source !== 'demo' && scanned.place) {
          // Otherwise, look the menu's name up nearby. A clear match ties the menu to that real
          // place on the server and pins it; no clear match, and it stays filed by name.
          const pin = getState().pinPlaces && !getState().spots[placeId];
          currentSpot()
            .then((spot) => matchPlace(scanned.place, spot))
            .then((match) => {
              if (match) {
                if (pin) setSpot(placeId, { lat: match.lat, lng: match.lng });
                if (scanned.scanId && !scanned.linked) menuService.link(scanned.scanId, match);
              } else if (pin) locatePlace(scanned.place).then((spot) => spot && setSpot(placeId, spot));
            })
            .catch(() => {});
        }
        router.replace(startVisit(menu) ? '/reveal' : '/paywall');
      } catch (e) {
        if (!alive) return;
        clearInterval(tick);
        if (upsell) clearTimeout(upsell);
        const kind = e instanceof MenuError ? e.kind : 'unreadable';
        const hasMenu = pending.images.length > 0 || !!pending.pdf;
        if (away && hasMenu && kind !== 'not-a-menu' && kind !== 'too-big' && autoRetries.current < 5) {
          autoRetries.current += 1;
          while (alive && AppState.currentState !== 'active') await wait(300);
          if (alive) setAttempt((a) => a + 1);
          return;
        }
        setFailed(kind);
      }
    })();

    return () => {
      alive = false;
      watch.remove();
      clearInterval(tick);
      if (upsell) clearTimeout(upsell);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, menuId, attempt]);

  if (failed) {
    const canRetry = (pending.images.length > 0 || !!pending.pdf) && failed !== 'not-a-menu' && failed !== 'too-big';
    return (
      <Screen>
        <TopBar left={copy.brand} right={<Pill label={copy.common.close} onPress={() => router.back()} />} />
        <Stack gap={22}>
          <Lamp size={120} mood="sad" />
          <H1>{failed === 'not-a-menu' ? copy.reading.emptyTitle : failed === 'too-big' ? copy.reading.tooBigTitle : copy.reading.failTitle}</H1>
          <Body>{failed === 'too-big' ? copy.reading.tooBigSub : failed === 'offline' ? copy.reading.offlineSub : copy.reading.failSub}</Body>
        </Stack>
        <Cta label={canRetry ? copy.reading.retry : copy.common.close} onPress={() => (canRetry ? setAttempt((a) => a + 1) : router.back())} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <TopBar left={place || copy.brand} right={<Pill label={copy.common.close} onPress={() => router.back()} />} />
      <Stack gap={20}>
        <Lamp size={96} halo={0.7} mood={found ? 'flare' : 'think'} accessibilityLabel={copy.reading.titleScan} style={{ marginLeft: 14, marginTop: 34 }} />
        <H1>{mode !== 'scan' ? copy.reading.titleKnown : isPdf ? copy.reading.pdf : copy.reading.titleScan}</H1>
        <Body style={{ fontSize: 18 }} accessibilityLiveRegion="polite">
          {found && !moodDone ? copy.reading.waiting : !found && plusLine ? plusLine : lines[line]}
        </Body>
        {seconds > 0 && !found ? (
          <View style={{ gap: 8 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: theme.tint, overflow: 'hidden' }}>
              <Animated.View style={{ height: 4, borderRadius: 2, backgroundColor: theme.lamp, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
            </View>
            <Fine>{isPdf ? copy.reading.bigPdf : copy.reading.big(pagesAtStart)}</Fine>
          </View>
        ) : null}
      </Stack>
      <MoodCheck
        onProgress={(answered, finished) => {
          mood.current = { answered, finished };
          setMoodDone(finished);
        }}
      />
      {first ? <Fine>{copy.reading.first}</Fine> : null}
    </Screen>
  );
}
