import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feature, OnlyWhen, useFeature } from '../components/Feature';
import { Lamp } from '../components/Lamp';
import { SwipeDeck } from '../components/SwipeDeck';
import { Body, Caps, Cta, Fine, H1, Pill, Row, Screen, Stack, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { directionsUrl } from '../services/location';
import { canPick, useStore, whereAnswer, whereDeck } from '../state/store';
import { ThemeProvider } from '../theme';
import { reveal as revealPalette } from '../theme/colors';

/**
 * "Where and what": swipe real dishes from places Lumesa knows, and get one answer:
 * go here, order this. Until the server exists it only knows menus scanned on this phone.
 */
export default function WhereGate() {
  const on = useFeature('whereWhat');
  return (
    <OnlyWhen on={on}>
      <Where />
    </OnlyWhen>
  );
}

function Where() {
  const profile = useStore((s) => s.profile);
  const menus = useStore((s) => s.menus);
  const spots = useStore((s) => s.spots);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const liked = useRef<ReturnType<typeof whereDeck>>([]);
  // Dealt once per round, so the cards don't reshuffle while swiping.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const deck = useMemo(() => whereDeck(profile, menus), [round]);
  const places = new Set(deck.map((d) => d.menu.id)).size;
  const c = copy.where;
  const close = <Pill label={c.close} onPress={() => router.back()} />;

  const restart = () => {
    liked.current = [];
    setDone(false);
    setRound((r) => r + 1);
  };

  if (places < 2) {
    return (
      <Screen>
        <TopBar left={copy.brand} right={close} />
        <Feature name="whereWhat">
          <Stack gap={18}>
            <Lamp size={110} mood="think" />
            <H1>{c.fewTitle}</H1>
            <Body>{places === 0 ? c.fewNone : c.fewOne}</Body>
          </Stack>
        </Feature>
        <View />
      </Screen>
    );
  }

  if (done) {
    const answer = whereAnswer(liked.current);
    if (!answer) {
      return (
        <Screen>
          <TopBar left={copy.brand} right={close} />
          <Stack gap={18}>
            <Lamp size={110} mood="sad" />
            <H1>{c.noneTitle}</H1>
            <Body>{c.noneSub}</Body>
          </Stack>
          <Cta label={c.again} onPress={restart} />
        </Screen>
      );
    }
    const spot = spots[answer.menu.id];
    return (
      <ThemeProvider palette={revealPalette}>
        <StatusBar style="light" />
        <Screen style={{ backgroundColor: revealPalette.bg }}>
          <TopBar left={copy.brand} right={close} />
          <Stack gap={18}>
            <Lamp size={150} tone="white" mood="flare" />
            <Caps>{c.go}</Caps>
            <H1>{answer.menu.place}</H1>
            <Body>{c.get(answer.dish.name)}</Body>
          </Stack>
          <Stack center>
            <Cta
              tone="white"
              label={c.pick}
              onPress={() => (canPick() ? router.replace({ pathname: '/reading', params: { mode: 'known', menuId: answer.menu.id } }) : router.push('/paywall'))}
            />
            <Row>
              {spot ? <Pill label={c.directions} onPress={() => Linking.openURL(directionsUrl(spot, answer.menu.place)).catch(() => {})} /> : null}
              <Pill label={c.again} onPress={restart} />
            </Row>
          </Stack>
        </Screen>
      </ThemeProvider>
    );
  }

  return (
    <Screen>
      <SwipeDeck
        key={round}
        cards={deck.map((d) => ({ id: `${d.menu.id}:${d.dish.id}`, name: d.dish.name, note: d.dish.price ?? '', label: c.cardLabel(d.menu.place) }))}
        title={c.title}
        sub={c.sub}
        skipLabel={c.skip}
        header={(n, total) => <TopBar left={`${n} / ${total}`} right={close} />}
        onAnswer={(card, yes) => {
          const hit = deck.find((d) => `${d.menu.id}:${d.dish.id}` === card.id);
          if (hit && yes) liked.current.push(hit);
        }}
        onDone={() => setDone(true)}
      />
      <Fine center>{c.note}</Fine>
    </Screen>
  );
}
