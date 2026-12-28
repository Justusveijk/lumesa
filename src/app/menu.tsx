import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Caps, Chip, Divider, Fine, H1, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { allowed } from '../engine/taste';
import { platesOf } from '../engine/taste';
import type { Dish, Rule, Section } from '../engine/types';
import { useFeature } from '../components/Feature';
import { endVisit, isSaved, toggleToTry, useStore } from '../state/store';
import { fonts } from '../theme';

/** N°1 is the full wine, N°2 and N°3 step lighter. The last is light enough to need dark ink. */
const SHADES = [
  { bg: '#9E2B3C', ink: '#FFFFFF' },
  { bg: '#B8475A', ink: '#FFFFFF' },
  { bg: '#D98895', ink: '#1C1113' },
];

type Filter = keyof typeof copy.menu.filters;
const FILTERS: Filter[] = ['all', 'mine', 'veggie', 'vegan', 'fish', 'meat', 'light', 'spicy', 'cheap', 'chef'];

const MEAT = ['beef', 'pork', 'lamb', 'poultry'] as const;
/** The first number in a printed price: "€18,50" is 18.5. */
const priceOf = (d: Dish) => {
  const m = d.price?.replace(',', '.').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const SECTION_NAME: Record<Section, string> = { starter: 'Starters', main: 'Mains', side: 'Sides', dessert: 'Desserts', drink: 'Drinks' };
const ORDER: Section[] = ['starter', 'main', 'side', 'dessert', 'drink'];

function matches(d: Dish, f: Filter, ctx: { rules: Rule[]; cheapUnder: number | null }): boolean {
  const food = d.section !== 'drink';
  switch (f) {
    case 'all':
      return true;
    case 'mine':
      return allowed(d, ctx.rules);
    case 'veggie':
      return food && allowed(d, ['Vegetarian']);
    case 'vegan':
      return food && allowed(d, ['Vegan']);
    case 'fish':
      return d.features.includes('fish') || d.features.includes('shellfish');
    case 'meat':
      return d.features.some((x) => (MEAT as readonly string[]).includes(x));
    case 'light':
    case 'spicy':
      return d.features.includes(f);
    case 'cheap': {
      const p = priceOf(d);
      return food && p !== null && ctx.cheapUnder !== null && p <= ctx.cheapUnder;
    }
    case 'chef':
      return !!d.recommended;
  }
}

/** The whole menu, for when you want to choose by hand. */
export default function WholeMenu() {
  const session = useStore((s) => s.session);
  const [filter, setFilter] = useState<Filter>('all');
  const rules = useStore((s) => s.profile.rules);

  const leaving = useRef(false);
  const toTry = useStore((s) => s.toTry);
  const toTryOn = useFeature('toTry');

  useEffect(() => {
    if (!session && !leaving.current) router.replace('/scan');
  }, [session]);
  if (!session) return null;

  const readOn = new Date(session.menu.scannedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const scanAgain = () => {
    leaving.current = true;
    router.dismissAll();
    endVisit();
  };

  const rank = new Map([...session.picks].reverse().flatMap((p, i, all) => platesOf(p).map((d) => [d.id, all.length - 1 - i] as const)));
  // "Cheaper" means the cheaper third of the food on this menu.
  const foodPrices = session.menu.dishes.filter((d) => d.section !== 'drink').map(priceOf).filter((p): p is number => p !== null).sort((a, b) => a - b);
  const cheapUnder = foodPrices.length >= 3 ? foodPrices[Math.floor((foodPrices.length - 1) / 3)] : null;
  const ctx = { rules, cheapUnder };
  const available = FILTERS.filter((f) => f === 'all' || session.menu.dishes.some((d) => matches(d, f, ctx)));
  const shown = session.menu.dishes.filter((d) => matches(d, filter, ctx));

  return (
    <Screen scroll>
      <TopBar left={<Pill label={copy.menu.back} onPress={() => router.back()} />} right={session.menu.place} />
      <H1>{copy.menu.title}</H1>
      <Row wrap gap={8}>
        {available.map((f) => (
          <Chip key={f} small label={copy.menu.filters[f]} on={filter === f} onPress={() => setFilter(f)} />
        ))}
      </Row>
      {shown.length === 0 ? <Fine>{copy.menu.empty}</Fine> : null}
      {ORDER.map((section) => {
        const dishes = shown.filter((d) => d.section === section);
        if (dishes.length === 0) return null;
        return (
          <Stack key={section} gap={0}>
            <Caps style={{ paddingBottom: 8 }}>{SECTION_NAME[section]}</Caps>
            {dishes.map((d) => {
              const n = rank.get(d.id);
              const shade = n === undefined ? undefined : SHADES[Math.min(n, SHADES.length - 1)];
              if (!shade || n === undefined) {
                return (
                  <Pressable
                    key={d.id}
                    disabled={!toTryOn || d.section === 'drink'}
                    onPress={() => toggleToTry({ name: d.name, place: session.menu.place || undefined, menuId: session.menu.id })}
                    accessibilityRole={toTryOn ? 'button' : undefined}
                    accessibilityHint={toTryOn ? copy.toTry.save : undefined}
                  >
                    <Divider />
                    <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Strong>{d.name}</Strong>
                        {d.about ? <Fine>{d.about}</Fine> : null}
                        {d.recommended ? <Caps>{copy.reveal.chefPick}</Caps> : null}
                        {toTryOn && isSaved(toTry, d.name, session.menu.id) ? <Caps>{copy.toTry.saved}</Caps> : null}
                      </View>
                      {d.price ? <Strong>{d.price}</Strong> : null}
                    </Row>
                  </Pressable>
                );
              }
              return (
                <View key={d.id} style={[styles.pick, { backgroundColor: shade.bg }]} accessible accessibilityLabel={`${copy.menu.pickLabel(n + 1)}: ${d.name}${d.price ? `, ${d.price}` : ''}`}>
                  <View style={[styles.badge, { backgroundColor: shade.ink }]}>
                    <Text allowFontScaling={false} style={[styles.badgeText, { color: shade.bg }]}>{n + 1}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Strong style={{ color: shade.ink }}>{d.name}</Strong>
                    {d.about ? <Fine style={{ color: shade.ink }}>{d.about}</Fine> : null}
                  </View>
                  {d.price ? <Strong style={{ color: shade.ink }}>{d.price}</Strong> : null}
                </View>
              );
            })}
          </Stack>
        );
      })}
      <Fine>{copy.menu.note}</Fine>
      {toTryOn ? <Fine>{copy.toTry.hint}</Fine> : null}
      <Row wrap>
        <Fine>{copy.menu.readOn(readOn)}</Fine>
      </Row>
      <Row>
        <Pill label={copy.menu.changed} onPress={scanAgain} />
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pick: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 16, marginVertical: 4 },
  badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 16 },
});
