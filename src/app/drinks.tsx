import { router } from 'expo-router';
import { View } from 'react-native';
import { Body, Chip, Divider, Fine, H1, Pill, Row, Screen, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { excludedBy } from '../engine/taste';
import type { DrinkKind } from '../engine/types';
import { setDrink, useStore } from '../state/store';

const KINDS: DrinkKind[] = ['red', 'white', 'rose', 'sparkling', 'beer', 'cocktail', 'soft'];

/** A short yes-or-no on drinks, so pairings fit the person and not only the dish. */
export default function Drinks() {
  const profile = useStore((s) => s.profile);
  const likes = profile.drinks ?? {};
  const noAlcohol = excludedBy(profile.rules).has('alcohol');
  const shown = noAlcohol ? KINDS.filter((k) => k === 'soft') : KINDS;
  const c = copy.drinks;

  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <H1>{c.title}</H1>
      <Body>{c.sub}</Body>
      {noAlcohol ? <Fine>{c.ruled}</Fine> : null}
      <View>
        {shown.map((kind) => {
          const [name, line] = c.kinds[kind];
          const answer = likes[kind];
          return (
            <View key={kind}>
              <Divider />
              <View style={{ paddingVertical: 14, gap: 10 }}>
                <View style={{ gap: 2 }}>
                  <Strong>{name}</Strong>
                  <Fine>{line}</Fine>
                </View>
                <Row gap={8}>
                  <Chip small label={c.no} on={answer === false} onPress={() => setDrink(kind, answer === false ? null : false)} />
                  <Chip small label={c.yes} on={answer === true} onPress={() => setDrink(kind, answer === true ? null : true)} />
                </Row>
              </View>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
