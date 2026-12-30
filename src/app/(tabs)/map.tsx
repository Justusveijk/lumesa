import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Feature, useFeature } from '../../components/Feature';
import { Intro, Sheet } from '../../components/Sheet';
import { Body, Box, Cta, Fine, H1, H2, Pill, Row, Screen, Stack } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE, tabSwipe } from '../../nav';
import { askLocation, currentSpot, directionsUrl, locatePlace, locationBlocked } from '../../services/location';
import { menusFor, type ReadyMenu } from '../../services/nearby';
import { findPlaces, placesIn, type Place } from '../../services/places';
import { canPick, removeSpot, removeToTry, setHereAt, setPinPlaces, setSpot, toggleToTry, useStore } from '../../state/store';
import { useTheme } from '../../theme';
import { WHITE, WINE } from '../../theme/colors';

type Maps = { MapView: ComponentType<any>; Marker: ComponentType<any> };

/** Loaded on first use, so a build without the map module still opens. */
function loadMaps(): Maps | null {
  try {
    const m = require('react-native-maps');
    return { MapView: m.default, Marker: m.Marker };
  } catch {
    return null;
  }
}

function PlaceMap() {
  const theme = useTheme();
  const menus = useStore((s) => s.menus);
  const spots = useStore((s) => s.spots);
  const visits = useStore((s) => s.visits);
  const pinPlaces = useStore((s) => s.pinPlaces);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [full, setFull] = useState(false);
  // Full screen, the whole screen belongs to the map: no tab swipes.
  useEffect(() => {
    tabSwipe.locked = full;
    return () => {
      tabSwipe.locked = false;
    };
  }, [full]);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const maps = useMemo(loadMaps, []);
  const toTry = useStore((s) => s.toTry);
  // Real restaurants in the area on screen, so any of them can be tapped.
  const [nearby, setNearby] = useState<Place[]>([]);
  const [picked, setPicked] = useState<Place | null>(null);
  // Places on the map whose menu Lumesa already has (their own, or another branch's).
  const nearbyOn = useFeature('nearby');
  const [ready, setReady] = useState<Record<string, ReadyMenu>>({});
  useEffect(() => {
    let alive = true;
    if (nearbyOn && nearby.length > 0) menusFor(nearby).then((r) => alive && setReady((old) => ({ ...old, ...r })));
    return () => {
      alive = false;
    };
  }, [nearbyOn, nearby]);
  const [far, setFar] = useState(false);
  const [span, setSpan] = useState(0.02);
  // Must stay above the early return below: hooks may not change in number between renders (that crashed the map).
  const [choices, setChoices] = useState<{ menuId: string; name: string; hits: Place[] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const onRegion = (r: { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number }) => {
    if (timer.current) clearTimeout(timer.current);
    // Zoomed out past a neighbourhood there would be too many: wait until they zoom in.
    setFar(r.latitudeDelta > 0.03);
    setSpan(r.latitudeDelta);
    if (r.latitudeDelta > 0.06) return setNearby([]);
    timer.current = setTimeout(() => {
      placesIn({ north: r.latitude + r.latitudeDelta / 2, south: r.latitude - r.latitudeDelta / 2, east: r.longitude + r.longitudeDelta / 2, west: r.longitude - r.longitudeDelta / 2 }).then(setNearby);
    }, 600);
  };
  const c = copy.map;

  const known = Object.values(menus).filter((m) => m.place && m.source !== 'demo');
  const hasSample = Object.values(menus).some((m) => m.source === 'demo');
  const pinned = known.filter((m) => spots[m.id]);
  const unpinned = known.filter((m) => !spots[m.id]);
  const count = (menuId: string) => visits.filter((v) => v.menuId === menuId).length;
  const lastDish = (menuId: string) => {
    const v = visits.find((x) => x.menuId === menuId);
    return v ? (v.picks[v.chosen] ?? v.picks[0])?.dish.name : undefined;
  };

  // Coming back after a no: show the way to Settings straight away, not a Continue that can't ask.
  useEffect(() => {
    if (!pinPlaces) locationBlocked().then((b) => b && setNote(c.blocked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinPlaces]);

  // With no lamps yet, the map still opens: centred on where you are.
  useEffect(() => {
    if (pinPlaces && pinned.length === 0 && !here) currentSpot().then((s) => s && setHere({ lat: s.lat, lng: s.lng })).catch(() => {});
  }, [pinPlaces, pinned.length, here]);

  if (!pinPlaces) {
    const allow = async () => {
      const res = await askLocation();
      if (res === 'granted') setPinPlaces(true);
      else setNote(res === 'blocked' ? c.blocked : c.denied);
    };
    // After a no the phone won't ask again: point to Settings instead of a button that does nothing.
    const blocked = note === c.blocked;
    return (
      <Stack gap={18}>
        <H1>{c.askTitle}</H1>
        <Body>{c.askSub}</Body>
        {blocked ? <Pill label={c.openSettings} onPress={() => Linking.openSettings().catch(() => {})} /> : <Cta label={c.askCta} onPress={allow} />}
        {note ? <Fine>{note}</Fine> : null}
      </Stack>
    );
  }

  const pinHere = async (menuId: string) => {
    const spot = await currentSpot();
    if (spot) {
      setSpot(menuId, spot);
      setNote('');
    } else setNote(c.pinFailed);
  };

  const lookUp = async (menuId: string, place: string) => {
    // Real places with that name near you: one or several, the person says which.
    const hits = await findPlaces(place, await currentSpot());
    if (hits.length > 0) return setChoices({ menuId, name: place, hits: hits.slice(0, 6) });
    const spot = await locatePlace(place);
    if (spot) {
      setSpot(menuId, spot);
      setSelected(menuId);
      setNote(c.found(place));
    } else setNote(c.notFound(place));
  };

  const first = pinned[0] ? spots[pinned[0].id] : here;
  const place = pinned.find((m) => m.id === selected) ?? null;
  const last = place ? lastDish(place.id) : undefined;

  // To try places with a known spot: unlit lamps on the map.
  const wishes = toTry.filter((t): t is typeof t & { spot: { lat: number; lng: number } } => !!t.spot);
  const close = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.abs(a.lat - b.lat) < 0.00025 && Math.abs(a.lng - b.lng) < 0.0004;
  // A restaurant that already has a lamp (lit or not) doesn't also get a dot.
  const fresh = (p: Place) => !pinned.some((m) => close(spots[m.id], p)) && !wishes.some((t) => close(t.spot, p));
  // Dots keep their distance: of two that would touch on screen, only the first is shown until you zoom in.
  const gap = span * 0.075;
  const dots: Place[] = [];
  for (const p of nearby) {
    if (!fresh(p)) continue;
    const crowded = dots.some((q) => Math.abs(q.lat - p.lat) < gap && Math.abs(q.lng - p.lng) < gap * 1.6);
    if (!crowded || picked?.id === p.id) dots.push(p);
  }
  const saved = picked ? toTry.find((t) => (t.place || t.name).toLowerCase() === picked.name.toLowerCase()) : undefined;
  const pickedMenu = picked && nearbyOn && !menus[picked.id] ? ready[picked.id] : undefined;
  const pickedCard = picked ? (
    <Box>
      <H2>{picked.name}</H2>
      {picked.address ? <Fine>{picked.address}</Fine> : null}
      {pickedMenu ? <Fine>{pickedMenu.borrowed ? c.borrowed(picked.name.split(/[,(–-]/)[0].trim() || picked.name) : c.ready}</Fine> : null}
      <Row wrap>
        {pickedMenu ? (
          <Pill
            label={c.pick}
            onPress={() => {
              if (!canPick()) return router.push('/paywall');
              setFull(false);
              router.push({
                pathname: '/reading',
                params: { mode: 'shared', menuId: pickedMenu.restaurant, ...(pickedMenu.borrowed ? { at: JSON.stringify({ id: picked.id, name: picked.name, lat: picked.lat, lng: picked.lng }) } : {}) },
              });
            }}
          />
        ) : null}
        <Pill
          label={c.imHere}
          onPress={() => {
            setHereAt({ id: picked.id.startsWith('try-') ? undefined : picked.id, name: picked.name, address: picked.address, spot: { lat: picked.lat, lng: picked.lng } });
            setFull(false);
            router.replace('/scan');
          }}
        />
        <Pill
          label={saved ? c.onList : c.toTry}
          onPress={() => (saved ? removeToTry(saved.id) : toggleToTry({ name: picked.name, place: picked.name, address: picked.address, spot: { lat: picked.lat, lng: picked.lng } }))}
        />
        <Pill label={c.directions} onPress={() => Linking.openURL(directionsUrl(picked, picked.name)).catch(() => {})} />
      </Row>
    </Box>
  ) : null;

  // The map itself, used inline and full screen. Only one is mounted at a time.
  const lamps = () =>
    maps && first ? (
      <maps.MapView
        style={StyleSheet.absoluteFill}
        userInterfaceStyle={theme.mode === 'day' ? 'light' : 'dark'}
        showsUserLocation
        initialRegion={{ latitude: first.lat, longitude: first.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        onRegionChangeComplete={onRegion}
        onPress={(e: { nativeEvent?: { action?: string } }) => {
          // A tap on a marker also reaches the map on iOS: only a tap on empty map closes the card.
          if (e.nativeEvent?.action === 'marker-press') return;
          setPicked(null);
          setSelected(null);
        }}
      >
        {dots.map((p) => (
          <maps.Marker
            key={p.id}
            coordinate={{ latitude: p.lat, longitude: p.lng }}
            tracksViewChanges={false}
            onPress={(e: { stopPropagation?: () => void }) => {
              e.stopPropagation?.();
              setSelected(null);
              setPicked(p);
            }}
            onSelect={() => {
              setSelected(null);
              setPicked(p);
            }}
          >
            <View style={styles.hit}>
              <View style={[styles.dot, { backgroundColor: theme.text, borderColor: theme.bg }, picked?.id === p.id && { width: 20, height: 20, borderRadius: 10, backgroundColor: theme.lamp, opacity: 1 }]} />
            </View>
          </maps.Marker>
        ))}
        {wishes.map((t) => (
          <maps.Marker
            key={t.id}
            coordinate={{ latitude: t.spot.lat, longitude: t.spot.lng }}
            tracksViewChanges={false}
            onPress={(e: { stopPropagation?: () => void }) => {
              e.stopPropagation?.();
              setSelected(null);
              setPicked({ id: t.id, name: t.place || t.name, address: t.address ?? '', lat: t.spot.lat, lng: t.spot.lng });
            }}
          >
            <View style={[styles.wish, { borderColor: theme.lamp, backgroundColor: theme.bg }]} />
          </maps.Marker>
        ))}
        {pinned.map((m) => {
          // Grows a little with each visit, never past 30, and shrinks when zoomed out so a busy street stays readable.
          const size = Math.round(Math.min(30, 20 + count(m.id) * 2) * (far ? 0.6 : 1));
          return (
            <maps.Marker
              key={m.id}
              coordinate={{ latitude: spots[m.id].lat, longitude: spots[m.id].lng }}
              onPress={(e: { stopPropagation?: () => void }) => {
                e.stopPropagation?.();
                setPicked(null);
                setSelected(m.id);
              }}
            >
              <View style={[styles.lamp, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.lamp, shadowColor: theme.lamp }, selected === m.id && styles.lampOn]} />
            </maps.Marker>
          );
        })}
      </maps.MapView>
    ) : null;

  return (
    <>
      <H1>{c.title}</H1>
      {first ? (
        maps ? (
          <View style={styles.map}>
            {full ? null : lamps()}
            <View style={[styles.expand, styles.scrim, { backgroundColor: theme.bg }]}>
              <Pill label={c.full} onPress={() => setFull(true)} />
            </View>
            {pickedCard && !full ? <View style={styles.inCard}>{pickedCard}</View> : null}
          </View>
        ) : (
          <Fine>{c.unavailable}</Fine>
        )
      ) : null}
      {maps && first ? (
        <Modal visible={full} animationType="slide" onRequestClose={() => setFull(false)}>
          <SafeAreaProvider>
          <View style={{ flex: 1, backgroundColor: theme.bg }}>
            {full ? lamps() : null}
            <SafeAreaView edges={['top']} style={styles.fullTop}>
              <View style={[styles.scrim, { backgroundColor: theme.bg }]}>
                <Pill label={c.close} onPress={() => setFull(false)} />
              </View>
            </SafeAreaView>
            {pickedCard ? (
              <SafeAreaView edges={['bottom']} style={styles.fullCard}>
                {pickedCard}
              </SafeAreaView>
            ) : null}
            {place ? (
              <SafeAreaView edges={['bottom']} style={styles.fullCard}>
                <Box>
                  <H2>{place.place}</H2>
                  <Fine>{c.visits(count(place.id))}</Fine>
                  <Row wrap>
                    <Pill label={c.directions} onPress={() => Linking.openURL(directionsUrl(spots[place.id], place.place)).catch(() => {})} />
                  </Row>
                </Box>
              </SafeAreaView>
            ) : null}
          </View>
          </SafeAreaProvider>
        </Modal>
      ) : null}

      {place ? (
        <Box>
          <H2>{place.place}</H2>
          <Fine>{[c.visits(count(place.id)), last ? c.last(last) : ''].filter(Boolean).join(' · ')}</Fine>
          <Row wrap>
            <Pill
              label={c.pick}
              onPress={() => (canPick() ? router.push({ pathname: '/reading', params: { mode: 'known', menuId: place.id } }) : router.push('/paywall'))}
            />
            <Pill label={c.directions} onPress={() => Linking.openURL(directionsUrl(spots[place.id], place.place)).catch(() => {})} />
            <Pill label={c.moveHere} onPress={() => pinHere(place.id)} />
            <Pill
              label={c.remove}
              onPress={() => {
                removeSpot(place.id);
                setSelected(null);
              }}
            />
          </Row>
        </Box>
      ) : null}

      {unpinned.length > 0 ? (
        <Stack gap={10}>
          {unpinned.map((m) => (
            <Row key={m.id} wrap>
              <Pill label={c.lookUp(m.place)} onPress={() => lookUp(m.id, m.place)} />
              <Pill label={c.pinHere(m.place)} onPress={() => pinHere(m.id)} />
            </Row>
          ))}
        </Stack>
      ) : null}
      <Sheet open={choices !== null} onClose={() => setChoices(null)}>
        <H2 style={{ fontSize: 26, lineHeight: 29 }}>{choices ? c.which(choices.name) : ''}</H2>
        {choices?.hits.map((p) => (
          <Pill
            key={p.id}
            label={p.address ? `${p.name} · ${p.address}` : p.name}
            onPress={() => {
              setSpot(choices.menuId, { lat: p.lat, lng: p.lng });
              setSelected(choices.menuId);
              setNote(c.found(choices.name));
              setChoices(null);
            }}
          />
        ))}
        <Pill
          label={c.noneOfThese}
          onPress={() => {
            if (choices) setNote(c.notFound(choices.name));
            setChoices(null);
          }}
        />
      </Sheet>
      {note ? <Fine>{note}</Fine> : null}
      {hasSample ? <Fine>{c.sample}</Fine> : null}
      <Row>
        <Pill label={c.stop} onPress={() => setPinPlaces(false)} />
      </Row>
    </>
  );
}

export default function MapTab() {
  const on = useStore((s) => s.features.map !== 'off');
  const pinPlaces = useStore((s) => s.pinPlaces);
  // No map on Android yet (services/features.ts): a link to it lands on Scan, not on a "coming soon" page.
  if (Platform.OS === 'android') return <Redirect href="/scan" />;
  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="map">
        <PlaceMap />
      </Feature>
      {on && pinPlaces ? <Intro id="map" label={copy.intro.map.label} title={copy.intro.map.title} text={copy.intro.map.text} cta={copy.intro.cta} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: { height: 460, borderRadius: 28, overflow: 'hidden' },
  expand: { position: 'absolute', top: 12, right: 12 },
  scrim: { borderRadius: 22, alignSelf: 'flex-start' },
  fullTop: { position: 'absolute', top: 0, left: 16, right: 16 },
  fullCard: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  lamp: { backgroundColor: WINE, borderWidth: 2, borderColor: WHITE, shadowColor: '#CD465C', shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, opacity: 0.9 },
  inCard: { position: 'absolute', left: 10, right: 10, bottom: 10 },
  wish: { width: 22, height: 22, borderRadius: 11, borderWidth: 2.5 },
  lampOn: { backgroundColor: WHITE, borderColor: WINE },
});
