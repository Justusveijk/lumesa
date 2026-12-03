import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Caps, Chip, Divider, Fine, H1, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { allowed } from '../engine/taste';
import type { Dish, Section } from '../engine/types';
import { useStore } from '../state/store';

type Filter = keyof typeof copy.menu.filters;
const FILTERS: Filter[] = ['all', 'veggie', 'light', 'spicy'];
const SECTION_NAME: Record<Section, string> = { starter: 'Starters', main: 'Mains', side: 'Sides', dessert: 'Desserts', drink: 'Drinks' };
const ORDER: Section[] = ['starter', 'main', 'side', 'dessert', 'drink'];

const matches = (d: Dish, f: Filter) =>
  f === 'all' ? true : f === 'veggie' ? allowed(d, ['Vegetarian']) && d.section !== 'drink' : d.features.includes(f);

/** The whole menu, for when you want to choose by hand. */
export default function WholeMenu() {
  const session = useStore((s) => s.session);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    if (!session) router.replace('/scan');
  }, [session]);
  if (!session) return null;

  const rank = new Map(session.picks.map((p, i) => [p.dish.id, `N°${i + 1}`]));
  const shown = session.menu.dishes.filter((d) => matches(d, filter));

  return (
    <Screen scroll>
      <TopBar left={<Pill label={copy.menu.back} onPress={() => router.back()} />} right={session.menu.place} />
      <H1>{copy.menu.title}</H1>
      <Row wrap gap={8}>
        {FILTERS.map((f) => (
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
            {dishes.map((d) => (
              <View key={d.id}>
                <Divider />
                <Row style={{ justifyContent: 'space-between', paddingVertical: 14 }}>
                  <Strong style={{ flex: 1 }}>{rank.has(d.id) ? `${rank.get(d.id)} · ${d.name}` : d.name}</Strong>
                  {d.price ? <Strong>{d.price}</Strong> : null}
                </Row>
              </View>
            ))}
          </Stack>
        );
      })}
      <Fine>{copy.menu.note}</Fine>
    </Screen>
  );
}
