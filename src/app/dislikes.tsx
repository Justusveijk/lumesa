import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Body, Caps, Chip, Divider, Fine, FONT_CAP, H1, Pill, Row, Screen, Stack, Strong, TopBar } from '../components/ui';
import { copy } from '../copy/en';
import { ingredient, INGREDIENTS, KINDS, searchIngredients, USUAL, type Ingredient, type Kind } from '../engine/ingredients';
import { setDislike, useStore } from '../state/store';
import { fonts, useTheme } from '../theme';
import { WHITE, WINE } from '../theme/colors';

type Filter = 'all' | 'ticked' | Kind;
const byName = (a: Ingredient, b: Ingredient) => a.name.localeCompare(b.name);

/** Every ingredient Lumesa can steer around: search it, filter it, sort it, tick it. A tick saves right away. */
export default function Dislikes() {
  const theme = useTheme();
  const ticked = useStore((s) => s.profile.dislikes) ?? [];
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [az, setAz] = useState(false);
  const c = copy.dislikes;

  const shown = searchIngredients(query).filter((i) => filter === 'all' || (filter === 'ticked' ? ticked.includes(i.id) : i.kind === filter));
  // The full list opens with the usual suspects, then goes kind by kind. Any narrower view is one A to Z list.
  const grouped = filter === 'all' && !az && !query.trim();
  const groups: { title: string; items: Ingredient[] }[] = grouped
    ? [
        { title: c.usual, items: USUAL.map(ingredient).filter((i) => !!i) },
        ...KINDS.map((kind) => ({ title: kind as string, items: INGREDIENTS.filter((i) => i.kind === kind && !USUAL.includes(i.id)).sort(byName) })),
      ]
    : [{ title: '', items: [...shown].sort(byName) }];

  const row = (i: Ingredient) => {
    const on = ticked.includes(i.id);
    return (
      <Pressable
        key={i.id}
        accessibilityRole="checkbox"
        accessibilityLabel={i.name}
        accessibilityState={{ checked: on }}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setDislike(i.id, !on);
        }}
      >
        <Divider />
        <Row style={styles.row}>
          <Strong style={{ flex: 1 }}>{i.name}</Strong>
          <View style={[styles.tick, on ? { backgroundColor: WINE } : { borderWidth: 1.5, borderColor: theme.dim }]}>
            {on ? <Text allowFontScaling={false} style={styles.check}>✓</Text> : null}
          </View>
        </Row>
      </Pressable>
    );
  };

  return (
    <Screen scroll>
      <TopBar left={c.ticked(ticked.length)} right={<Pill label={c.done} onPress={() => router.back()} />} />
      <Stack gap={8}>
        <H1>{c.title}</H1>
        <Body>{c.sub}</Body>
      </Stack>
      <Stack>
        <TextInput
          value={query}
          onChangeText={setQuery}
          maxFontSizeMultiplier={FONT_CAP}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="done"
          accessibilityLabel={c.search}
          placeholder={c.search}
          placeholderTextColor={theme.dim}
          style={[styles.search, { backgroundColor: theme.tint, color: theme.text }]}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.filters} contentContainerStyle={styles.filtersInner}>
          {(['all', 'ticked', ...KINDS] as Filter[]).map((f) => (
            <Chip key={f} small label={f === 'all' ? c.all : f === 'ticked' ? c.onlyTicked : f} on={filter === f} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>
        <Row style={{ justifyContent: 'space-between', minHeight: 36 }}>
          <Fine style={{ flexShrink: 1 }}>{c.count(shown.length)}</Fine>
          {filter === 'all' && !query.trim() ? <Pill label={az ? c.byName : c.byKind} onPress={() => setAz((v) => !v)} /> : null}
        </Row>
      </Stack>
      {shown.length === 0 ? <Body>{filter === 'ticked' && !query.trim() ? c.emptyTicked : c.empty}</Body> : null}
      {groups.map(({ title, items }) =>
        items.length > 0 ? (
          <View key={title}>
            {title ? <Caps style={{ paddingBottom: 8 }}>{title}</Caps> : null}
            {items.map(row)}
          </View>
        ) : null,
      )}
      <Fine>{c.note}</Fine>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { height: 48, borderRadius: 24, paddingHorizontal: 18, fontFamily: fonts.body, fontSize: 16, letterSpacing: 0 },
  // Runs to the edges of the screen, so it's clear there is more to the side.
  filters: { marginHorizontal: -24 },
  filtersInner: { gap: 8, paddingHorizontal: 24 },
  row: { justifyContent: 'space-between', minHeight: 52, paddingVertical: 8 },
  tick: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  check: { color: WHITE, fontFamily: fonts.bold, fontSize: 14 },
});
