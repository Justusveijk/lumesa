import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feature, useFeature } from '../../components/Feature';
import { Lamp } from '../../components/Lamp';
import { Intro } from '../../components/Sheet';
import { Box, Fine, H1, H2, Pill, Row, Screen, Stack, FONT_CAP } from '../../components/ui';
import { copy } from '../../copy/en';
import { BAR_SPACE } from '../../nav';
import { demoMode } from '../../services/config';
import { crews, refreshCrews, useCrews } from '../../services/crews';
import { currentSpot } from '../../services/location';
import { placesOff, searchPlaces, type Place } from '../../services/places';
import { ateAt, removeToTry, toggleToTry, useStore, type ToTry, type Visit } from '../../state/store';
import { fonts, useTheme } from '../../theme';

const key = (s: string) => s.trim().toLowerCase();

/** Been there: a visit at that place, or at the menu the dish was saved from. */
const beenThere = (t: ToTry, visits: Visit[]) =>
  ateAt(visits).some((v) => (t.menuId && v.menuId === t.menuId) || (v.place && key(v.place) === key(t.place || t.name)));

const line = (t: ToTry) => (t.place && t.place !== t.name ? `${t.name} (${t.place})` : t.name);

/** A shelf of lamps, one per place you mean to go. Each lights up once you've eaten there. */
function Shelf() {
  const theme = useTheme();
  const toTry = useStore((s) => s.toTry);
  const visits = useStore((s) => s.visits);
  const account = useStore((s) => s.account);
  const friendsOn = useFeature('friends');
  const { crews: tables } = useCrews();
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const c = copy.toTry;
  const canTable = friendsOn && (demoMode || !!account);

  useFocusEffect(
    useCallback(() => {
      if (canTable) refreshCrews();
    }, [canTable]),
  );

  // As you type, real restaurants near you come up, so a place is saved with its address and its spot on the map.
  const [hits, setHits] = useState<Place[]>([]);
  const [searched, setSearched] = useState('');
  // Without a location the search covers the whole world, so say that the results can be far away.
  const [anywhere, setAnywhere] = useState(false);
  useEffect(() => {
    const q = text.trim();
    if (q.length < 3) {
      setHits([]);
      setSearched('');
      return;
    }
    let live = true;
    const timer = setTimeout(async () => {
      const spot = await currentSpot();
      const found = await searchPlaces(q, spot);
      if (!live) return;
      setAnywhere(!spot);
      setHits(found.slice(0, 4));
      setSearched(q);
    }, 450);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);
  const has = (name: string) => toTry.some((t) => key(t.place || t.name) === key(name) || key(t.name) === key(name));
  const addPlace = (p: Place) => {
    if (has(p.name)) setNote(c.already(p.name));
    else toggleToTry({ name: p.name, place: p.name, address: p.address, spot: { lat: p.lat, lng: p.lng } });
    setText('');
  };

  const add = () => {
    const name = text.trim();
    if (!name) return;
    // Adding twice never removes: it just says so.
    if (has(name)) setNote(c.already(name));
    else toggleToTry({ name });
    setText('');
  };
  const item = toTry.find((t) => t.id === selected) ?? null;

  return (
    <>
      <H1>{c.title}</H1>
      <Row gap={8}>
        <TextInput
          maxFontSizeMultiplier={FONT_CAP}
          value={text}
          onChangeText={(t) => {
            setText(t);
            setNote('');
          }}
          onSubmitEditing={add}
          placeholder={c.placeholder}
          placeholderTextColor={theme.dim}
          accessibilityLabel={c.placeholder}
          returnKeyType="done"
          maxLength={60}
          style={[styles.input, { backgroundColor: theme.tint, color: theme.text }]}
        />
        <Pill label={c.add} onPress={add} disabled={text.trim() === ''} />
      </Row>

      {hits.length > 0 && anywhere ? <Fine>{c.anywhere}</Fine> : null}
      {hits.length > 0 ? (
        <Box style={{ gap: 0, paddingVertical: 6 }}>
          {hits.map((p) => (
            <Pressable key={p.id} onPress={() => addPlace(p)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.address}`} style={styles.hit}>
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.name, { color: theme.text, textAlign: 'left' }]}>{p.name}</Text>
              {p.address ? <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.place, { color: theme.dim, textAlign: 'left' }]}>{p.address}</Text> : null}
            </Pressable>
          ))}
        </Box>
      ) : null}

      {hits.length === 0 && searched && searched === text.trim() && !placesOff() ? <Fine>{c.noHits(searched)}</Fine> : null}
      {note && !item ? <Fine>{note}</Fine> : null}
      {toTry.length === 0 && hits.length === 0 && !searched ? <Fine>{c.empty}</Fine> : null}

      <View style={styles.shelf}>
        {toTry.map((t) => {
          const lit = beenThere(t, visits);
          const on = selected === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                setSelected(on ? null : t.id);
                setNote('');
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${line(t)}, ${lit ? c.lit : c.unlit}`}
              style={[styles.spot, on && { backgroundColor: theme.soft }]}
            >
              <Lamp size={44} halo={0.45} tone={lit ? 'wine' : 'off'} mood="still" style={{ margin: 6 }} />
              <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.name, { color: theme.text }]}>
                {t.name}
              </Text>
              {t.place && t.place !== t.name ? (
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.place, { color: theme.dim }]}>
                  {t.place}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {item ? (
        <Box>
          <H2>{item.name}</H2>
          <Fine>{[item.place && item.place !== item.name ? c.at(item.place) : '', item.address, beenThere(item, visits) ? c.lit : c.unlit].filter(Boolean).join(' · ')}</Fine>
          <Row wrap>
            <Pill label={c.shareOne} onPress={() => Share.share({ message: `${c.shareTitle}\n• ${line(item)}` }).catch(() => {})} />
            <Pill
              label={c.done}
              onPress={() => {
                removeToTry(item.id);
                setSelected(null);
              }}
            />
          </Row>
          {canTable && tables.length > 0 ? (
            <Stack gap={8}>
              <Fine>{c.toTable}</Fine>
              <Row wrap gap={8}>
                {tables.map((tb) => (
                  <Pill
                    key={tb.id}
                    label={tb.name}
                    onPress={() =>
                      crews
                        .suggest(tb.id, item.place || item.name)
                        .then(() => setNote(c.putUp(tb.name)))
                        .catch(() => setNote(copy.friends.errors.offline))
                    }
                  />
                ))}
              </Row>
            </Stack>
          ) : null}
          {note ? <Fine>{note}</Fine> : null}
        </Box>
      ) : null}

      {toTry.length > 1 ? (
        <Row>
          <Pill label={c.share} onPress={() => Share.share({ message: [c.shareTitle, ...toTry.map((t) => `• ${line(t)}`)].join('\n') }).catch(() => {})} />
        </Row>
      ) : null}
    </>
  );
}

export default function ToTryTab() {
  const on = useStore((s) => s.features.toTry !== 'off');
  return (
    <Screen scroll edges={['top']} style={{ paddingBottom: BAR_SPACE + 24 }}>
      <Feature name="toTry">
        <Shelf />
      </Feature>
      {on ? <Intro id="toTry" label={copy.intro.toTry.label} title={copy.intro.toTry.title} text={copy.intro.toTry.text} cta={copy.intro.cta} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, height: 44, borderRadius: 22, paddingHorizontal: 16, fontFamily: fonts.semi, fontSize: 15, letterSpacing: 0 },
  hit: { minHeight: 48, justifyContent: 'center', paddingVertical: 8, gap: 2 },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  spot: { width: '33.33%', alignItems: 'center', paddingVertical: 14, overflow: 'hidden', paddingHorizontal: 6, borderRadius: 20, gap: 2 },
  name: { fontFamily: fonts.bold, fontSize: 14, textAlign: 'center' },
  place: { fontFamily: fonts.semi, fontSize: 12, textAlign: 'center' },
});
