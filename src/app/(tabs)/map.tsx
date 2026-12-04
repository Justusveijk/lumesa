import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { Linking, Modal, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Feature } from '../../components/Feature';
import { Body, Box, Cta, Fine, H1, H2, Pill, Row, Screen, Stack } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';
import { askLocation, currentSpot, directionsUrl, locatePlace } from '../../services/location';
import { canPick, removeSpot, setPinPlaces, setSpot, useStore } from '../../state/store';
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
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const maps = useMemo(loadMaps, []);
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

  // With no lamps yet, the map still opens: centred on where you are.
  useEffect(() => {
    if (pinPlaces && pinned.length === 0 && !here) currentSpot().then((s) => s && setHere({ lat: s.lat, lng: s.lng })).catch(() => {});
  }, [pinPlaces, pinned.length, here]);

  if (!pinPlaces) {
    const allow = async () => {
      const res = await askLocation();
      if (res === 'granted') setPinPlaces(true);
      else setNote(c.denied);
    };
    return (
      <Stack gap={18}>
        <H1>{c.askTitle}</H1>
        <Body>{c.askSub}</Body>
        <Cta label={c.askCta} onPress={allow} />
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

  // The map itself, used inline and full screen. Only one is mounted at a time.
  const lamps = () =>
    maps && first ? (
      <maps.MapView
        style={StyleSheet.absoluteFill}
        userInterfaceStyle={theme.mode === 'day' ? 'light' : 'dark'}
        showsUserLocation
        initialRegion={{ latitude: first.lat, longitude: first.lng, latitudeDelta: 0.04, longitudeDelta: 0.04 }}
      >
        {pinned.map((m) => {
          const size = Math.min(44, 22 + count(m.id) * 5);
          return (
            <maps.Marker key={m.id} coordinate={{ latitude: spots[m.id].lat, longitude: spots[m.id].lng }} title={m.place} onPress={() => setSelected(m.id)}>
              <View style={[styles.lamp, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.lamp, shadowColor: theme.lamp }, selected === m.id && styles.lampOn]} />
            </maps.Marker>
          );
        })}
      </maps.MapView>
    ) : null;

  return (
    <>
      <H1>{c.title}</H1>
      {pinned.length === 0 ? <Body>{c.empty}</Body> : null}
      {first ? (
        maps ? (
          <View style={styles.map}>
            {full ? null : lamps()}
            <View style={[styles.expand, styles.scrim, { backgroundColor: theme.bg }]}>
              <Pill label={c.full} onPress={() => setFull(true)} />
            </View>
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
      {note ? <Fine>{note}</Fine> : null}
      {hasSample ? <Fine>{c.sample}</Fine> : null}
      <Row>
        <Pill label={c.stop} onPress={() => setPinPlaces(false)} />
      </Row>
    </>
  );
}

export default function MapTab() {
  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="map">
        <PlaceMap />
      </Feature>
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
  lampOn: { backgroundColor: WHITE, borderColor: WINE },
});
