import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CUISINES } from './cuisines';
import { mentioned, swipedOut } from './ingredients';
import { SWIPE_DISHES } from './seed';
import { emptyProfile, leanings, learn, pick, score, setWant, tuned, withMood, wordRuledOut, WORD_GROUPS } from './taste';
import { FEATURES, type Dish, type Feature, type Menu } from './types';

const dish = (id: string, features: Feature[]): Dish => ({ id, name: `Dish ${id}`, section: 'main', features, contains: [] }) as Dish;
const menu = (...dishes: Dish[]) => ({ id: 'm', place: 'Test', dishes }) as Menu;

test('every word dishes are described in can be steered, exactly once', () => {
  assert.deepEqual(WORD_GROUPS.flatMap((g) => g.words).sort(), [...FEATURES].sort());
});

test('what someone says outright beats what a few swipes suggested', () => {
  let p = emptyProfile();
  for (let i = 0; i < 3; i++) p = learn(p, ['fish', 'light'], true);
  p = setWant(p, 'fish', -1);
  assert.ok(score(p, ['fish', 'grilled']) < 0.5);
  assert.equal(pick(p, menu(dish('a', ['fish', 'grilled']), dish('b', ['pork', 'grilled'])))[0].dish.id, 'b');
});

test('taking it back leaves what Lumesa learned untouched', () => {
  const p = learn(emptyProfile(), ['spicy'], true);
  assert.deepEqual(tuned(setWant(setWant(p, 'spicy', -1), 'spicy', null)), p.weights);
});

test('the picks still learn after someone said what they love', () => {
  const p = setWant(emptyProfile(), 'spicy', 1);
  assert.ok(score(learn(p, ['spicy', 'fried'], false), ['spicy', 'fried']) < score(p, ['spicy', 'fried']));
});

test('a craving tonight beats "less of this" in general, without changing it', () => {
  const p = setWant(emptyProfile(), 'spicy', -1);
  const tonight = withMood(p, { craving: 'spicy' } as Parameters<typeof withMood>[1]);
  assert.ok(score(tonight, ['spicy']) > 0.5);
  assert.equal(p.wants?.spicy, -1);
});

test('words they set themselves are not repeated under what Lumesa noticed', () => {
  let p = emptyProfile();
  for (let i = 0; i < 4; i++) p = learn(p, ['spicy', 'crispy'], true);
  assert.ok(leanings(p).likes.includes('spicy'));
  assert.ok(!leanings(setWant(p, 'spicy', 1)).likes.includes('spicy'));
});

test('words their food rules already leave out are not offered', () => {
  assert.ok(wordRuledOut('pork', ['No pork']));
  assert.ok(!wordRuledOut('fish', ['No pork']));
});

test('a "nope" is found on the menu by whole words, in other languages too', () => {
  for (const d of [...SWIPE_DISHES, ...Object.values(CUISINES).flat()]) assert.ok(swipedOut(d.name, d.key), d.name);
  const yes: [string, string][] = [['Zes oesters', 'oyster'], ['Steak tartaar', 'tartare'], ['Zeebaars, venkel', 'sea bass'], ['Lamsschouder', 'lamb shoulder'], ['Huîtres', 'oyster']];
  const no: [string, string][] = [['Pork medallions', 'dal'], ['Pommes Anna', 'pom'], ['Guacamole', 'mole'], ['Austernpilze', 'oyster'], ['Fish & chips, tartare sauce', 'tartare'], ['Rib-eye 300g', 'ribs']];
  for (const [name, key] of yes) assert.ok(swipedOut(name, key), name);
  for (const [name, key] of no) assert.ok(!swipedOut(name, key), name);
});

test('ingredients in someone’s own words are recognised', () => {
  assert.deepEqual(mentioned('Coriander is the enemy, and no olives please').map((i) => i.id).sort(), ['coriander', 'olives']);
  assert.deepEqual(mentioned('  '), []);
});

test('tonight’s craving decides N°1, also against a strong general taste', () => {
  let p = emptyProfile();
  for (const f of ['spicy', 'crispy', 'fried'] as Feature[]) p = setWant(p, f, 1);
  p = setWant(p, 'creamy', -1);
  const m = menu(dish('chicken', ['poultry', 'fried', 'crispy', 'spicy']), dish('pasta', ['pasta', 'creamy', 'rich']), dish('soup', ['plant', 'light']));
  assert.equal(pick(p, m)[0].dish.id, 'chicken');
  assert.equal(pick(withMood(p, { craving: 'pasta' } as Parameters<typeof withMood>[1]), m)[0].dish.id, 'pasta');
});
