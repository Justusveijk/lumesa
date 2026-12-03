import { router } from 'expo-router';
import { View } from 'react-native';
import { Body, Caps, Chip, Divider, Fine, H1, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { excludedBy } from '../engine/taste';
import { DRINK_STYLES, STYLE_NAMES, type DrinkKind } from '../engine/types';
import { setDrink, useStore } from '../state/store';

const KINDS: DrinkKind[] = ['red', 'white', 'rose', 'sparkling', 'beer', 'cocktail', 'soft'];

/** Yes or no per style of drink, so pairings fit the person and not only the dish. */
export default function Drinks() {
  const profile = useStore((s) => s.profile);
  const likes = profile.drinks ?? {};
  const noAlcohol = excludedBy(profile.rules).has('alcohol');
  const kinds = noAlcohol ? KINDS.filter((k) => k === 'soft') : KINDS;
  const shown = STYLE_NAMES.filter((s) => kinds.includes(DRINK_STYLES[s]));
  const answered = shown.filter((s) => likes[s] !== undefined).length;
  const c = copy.drinks;

  return (
    <Screen scroll>
      <TopBar left={copy.brand} right={<Pill label={c.back} onPress={() => router.back()} />} />
      <H1>{c.title}</H1>
      <Body>{c.sub}</Body>
      <Fine>{noAlcohol ? c.ruled : c.count(answered, shown.length)}</Fine>
      {kinds.map((kind) => {
        const styles = shown.filter((s) => DRINK_STYLES[s] === kind);
        return (
          <Stack key={kind} gap={0}>
            {styles.length > 1 ? <Caps style={{ paddingBottom: 8 }}>{c.groups[kind]}</Caps> : null}
            {styles.map((style) => {
              const [name, line] = c.styles[style];
              const answer = likes[style];
              return (
                <View key={style}>
                  <Divider />
                  <View style={{ paddingVertical: 14, gap: 10 }}>
                    <View style={{ gap: 2 }}>
                      <Strong>{name}</Strong>
                      <Fine>{line}</Fine>
                    </View>
                    <Row gap={8}>
                      <Chip small label={c.no} on={answer === false} onPress={() => setDrink(style, answer === false ? null : false)} />
                      <Chip small label={c.yes} on={answer === true} onPress={() => setDrink(style, answer === true ? null : true)} />
                    </Row>
                  </View>
                </View>
              );
            })}
          </Stack>
        );
      })}
    </Screen>
  );
}
