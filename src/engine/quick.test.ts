import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rng, simulate } from './learning';
import { emptyProfile, leanings, pick, quickDeck, QUICK, score, setSwipe, setWant, SWIPE, tuned, WANT, withMood } from './taste';
import { FEATURES, type Dish, type Feature, type Menu } from './types';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('every round asks something new, until everything has been asked', () => {
  const r = rng(4);
  let p = emptyProfile();
  const seen = new Set<Feature>();
  for (let round = 0; round < FEATURES.length / QUICK; round++) {
    const deck = quickDeck(p, r);
    assert.equal(deck.length, QUICK);
    for (const f of deck) {
      assert.ok(!seen.has(f), `${f} asked twice`);
      seen.add(f);
      p = setSwipe(p, f, 0);
    }
  }
  assert.equal(seen.size, FEATURES.length);
  assert.equal(quickDeck(p, r).length, QUICK);
});

test('two people get a different set', () => {
  assert.notDeepEqual(quickDeck(emptyProfile(), rng(1)), quickDeck(emptyProfile(), rng(2)));
});

test('nothing they already said, and nothing their food rules leave out, is asked', () => {
  const p = { ...setWant(emptyProfile(), 'spicy', 1), rules: ['Vegetarian' as const] };
  const all = quickDeck(p, rng(1), 99);
  for (const f of ['spicy', 'beef', 'pork', 'lamb', 'poultry', 'fish', 'shellfish'] as Feature[]) assert.ok(!all.includes(f), f);
});

test('a no to one flavour says nothing about the others', () => {
  const p = setSwipe(emptyProfile(), 'fish', -1);
  assert.deepEqual(tuned(p), { fish: -SWIPE });
  assert.deepEqual(leanings(p).lessSo, ['fish']);
});

test('what they love counts far more than a quick answer, and replaces it', () => {
  assert.ok(WANT > 4 * SWIPE);
  const p = setWant(setSwipe(emptyProfile(), 'spicy', -1), 'spicy', 1);
  assert.equal(tuned(p).spicy, WANT);
});

test('a craving tonight beats a quick no', () => {
  const p = setSwipe(emptyProfile(), 'fish', -1);
  const dish = (id: string, features: Feature[]) => ({ id, name: id, section: 'main', features, contains: [] }) as Dish;
  const m = { id: 'm', place: 'Test', dishes: [dish('steak', ['beef', 'grilled']), dish('bass', ['fish', 'grilled'])] } as Menu;
  const tonight = withMood(p, { craving: 'fish' } as Parameters<typeof withMood>[1]);
  assert.ok(score(tonight, ['fish']) > 0.5);
  assert.equal(pick(tonight, m)[0].dish.id, 'bass');
});

test('another round of questions makes the first picks better', () => {
  const early = (rounds: number) => mean(simulate(400, 3, 11, 0, rounds).learned);
  const [none, one, three] = [early(0), early(1), early(3)];
  assert.ok(one > none + 0.05, `one ${one} vs none ${none}`);
  assert.ok(three > one + 0.04, `three ${three} vs one ${one}`);
});
