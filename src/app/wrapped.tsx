import { router } from 'expo-router';
import { Share, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Feature, OnlyWhen, useFeature } from '../components/Feature';
import { Lamp } from '../components/Lamp';
import { Body, Cta, H1, H2, Pill, Row, Screen, Stack, Stat, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import type { Feature as TasteFeature } from '../engine/types';
import { useStore, wrapped } from '../state/store';
import { ThemeProvider } from '../theme';
import { reveal as revealPalette } from '../theme/colors';

const WORD: Partial<Record<TasteFeature, string>> = { slow: 'slow-cooked', plant: 'vegetables', poultry: 'chicken', raw: 'raw', fried: 'fried', grilled: 'grilled', baked: 'baked' };
const words = (features: TasteFeature[]) => {
  const w = features.map((f) => WORD[f] ?? f);
  return w.length <= 1 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;
};

/** The year so far, in Lumesa's words. Everything is counted from what's on this phone. */
export default function WrappedGate() {
  const on = useFeature('wrapped');
  return (
    <OnlyWhen on={on}>
      <Wrapped />
    </OnlyWhen>
  );
}

function Wrapped() {
  const visits = useStore((s) => s.visits);
  const on = useStore((s) => s.features.wrapped !== 'off');
  const w = wrapped(visits);
  const c = copy.wrapped;
  const close = <Pill label={c.close} onPress={() => router.back()} />;

  if (!on || w.dinners === 0) {
    return (
      <Screen>
        <TopBar left={copy.brand} right={close} />
        <Feature name="wrapped">
          <Stack gap={18}>
            <Lamp size={110} mood="think" />
            <H1>{c.title(w.year)}</H1>
            <Body>{c.empty}</Body>
          </Stack>
        </Feature>
        <View />
      </Screen>
    );
  }

  const best = w.best ? (w.best.picks[w.best.chosen] ?? w.best.picks[0]) : null;
  const lines = [
    w.topFeatures.length > 0 ? c.taste(words(w.topFeatures)) : null,
    w.favourite ? c.favourite(w.favourite.place, w.favourite.times) : null,
    w.judged > 0 ? c.score(w.right, w.judged) : null,
    best && w.best ? c.best(best.dish.name, w.best.place) : null,
    w.wildcards > 0 ? c.wildcards(w.wildcards) : null,
    w.drinksTaken > 0 ? c.drinks(w.drinksTaken) : null,
    w.firstScans > 0 ? c.firsts(w.firstScans) : null,
  ].filter((l): l is string => !!l);

  return (
    <ThemeProvider palette={revealPalette}>
      <StatusBar style="light" />
      <Screen scroll style={{ backgroundColor: revealPalette.bg }}>
        <TopBar left={copy.brand} right={close} />
        <Lamp size={120} tone="white" mood="happy" label={String(w.year)} labelSize={30} />
        <H1>{c.title(w.year)}</H1>
        <Row gap={12}>
          <Stat value={String(w.dinners)} label={c.dinners} />
          <Stat value={String(w.places)} label={c.places} />
        </Row>
        <Stack gap={14}>
          {lines.map((l) => (
            <H2 key={l}>{l}</H2>
          ))}
        </Stack>
        <Cta tone="white" label={c.share} onPress={() => Share.share({ message: c.shareMessage(w.year, w.dinners, w.places) }).catch(() => {})} />
      </Screen>
    </ThemeProvider>
  );
}
