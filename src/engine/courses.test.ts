import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cafeLinde } from '../data/demoMenus';
import { copy } from '../copy/en';
import { comboLine, plateNames } from './lines';
import { coursesOn, emptyProfile, pick, pickCourses, platesOf, verdict } from './taste';
import type { Course, Dish, Menu, TasteProfile } from './types';

const me = (more: Partial<TasteProfile> = {}): TasteProfile => ({ ...emptyProfile(), ...more });
const sections = (p: { dish: Dish; also?: Dish[] }) => platesOf(p).map((d) => d.section);
const names = (p: { dish: Dish; also?: Dish[] }) => platesOf(p).map((d) => d.id).join('+');

test('saying nothing about courses picks exactly as before', () => {
  assert.deepEqual(pickCourses(me(), cafeLinde), pick(me(), cafeLinde));
  assert.deepEqual(pickCourses(me(), cafeLinde, []), pick(me(), cafeLinde));
});

test('only a starter gives three starters, only a main three mains', () => {
  for (const c of ['starter', 'main'] as Course[]) {
    const picks = pickCourses(me(), cafeLinde, [c]);
    assert.equal(picks.length, 3);
    assert.ok(picks.every((p) => p.dish.section === c && !p.also));
  }
});

test('more courses give different combinations, one dish each, in eating order', () => {
  // Tapped in the wrong order on purpose.
  const picks = pickCourses(me(), cafeLinde, ['dessert', 'main', 'starter']);
  assert.equal(picks.length, 3);
  for (const p of picks) {
    assert.deepEqual(sections(p), ['starter', 'main', 'dessert']);
    assert.equal(p.dish.section, 'main');
    assert.ok(comboLine(p).length > 0);
  }
  assert.equal(new Set(picks.map(names)).size, 3);
  assert.equal(new Set(picks.map((p) => p.dish.id)).size, 3);
});

test('one main and three starters still gives three different combinations', () => {
  const small: Menu = { ...cafeLinde, dishes: cafeLinde.dishes.filter((d) => d.section !== 'main' || d.id === 'lamb') };
  const picks = pickCourses(me(), small, ['starter', 'main']);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map(names)).size, 3);
});

test('the courses go together: no raw fish before the fish when something else is as good', () => {
  const picks = pickCourses(me({ weights: { fish: 0.2 } }), { ...cafeLinde, dishes: cafeLinde.dishes.filter((d) => d.section !== 'main' || d.id === 'seabass') }, ['starter', 'main']);
  assert.notEqual(names(picks[0]), 'tartare+seabass');
});

test('a ticked ingredient never sneaks in through another course', () => {
  // Every dessert here has egg, so the dessert is dropped rather than picked.
  const p = me({ dislikes: ['eggs'] });
  const menu: Menu = { ...cafeLinde, dishes: cafeLinde.dishes.map((d) => (d.id === 'tiramisu' ? { ...d, about: 'With egg cream.' } : d)) };
  const picks = pickCourses(p, menu, ['main', 'dessert']);
  assert.ok(picks.length > 0);
  assert.ok(picks.every((x) => !x.also && x.dish.section === 'main' && !x.disliked));
});

test('food rules hold for every course, and warnings cover all of them', () => {
  const picks = pickCourses(me({ rules: ['Vegetarian', 'Dairy-free'] }), cafeLinde, ['starter', 'main', 'dessert']);
  for (const p of picks) for (const d of platesOf(p)) assert.ok(!d.contains.some((c) => ['meat', 'fish', 'shellfish', 'dairy'].includes(c)), d.name);
  const flagged = picks.find((p) => platesOf(p).some((d) => d.mayContain?.includes('dairy')));
  assert.ok(flagged?.warnings.includes('dairy'));
});

test('the question only offers courses this person can order here', () => {
  assert.deepEqual(coursesOn(me(), cafeLinde), ['starter', 'main', 'dessert']);
  assert.deepEqual(coursesOn(me({ rules: ['Vegan'] }), cafeLinde), ['starter', 'main']);
  assert.deepEqual(coursesOn(me(), { ...cafeLinde, sharing: true }), []);
});

test('a dessert on its own is never paired with the red', () => {
  assert.equal(pickCourses(me(), cafeLinde, ['dessert'])[0].pairing, undefined);
});

test('a dinner of three courses teaches from all of them, as one signal', () => {
  const [p] = pickCourses(me(), cafeLinde, ['starter', 'main']);
  const after = verdict(me(), p.dish, true, undefined, p.also);
  assert.equal(after.signals, 1);
  for (const d of platesOf(p)) assert.ok(d.features.some((f) => (after.weights[f] ?? 0) > 0));
  const miss = verdict(me(), p.dish, false, undefined, p.also);
  const missOne = verdict(me(), p.dish, false);
  const f = p.dish.features[0];
  assert.ok(Math.abs(miss.weights[f] ?? 0) < Math.abs(missOne.weights[f] ?? 0));
});

test('a shared pick names the dishes and carries the App Store link', () => {
  const [p] = pickCourses(me(), cafeLinde, ['starter', 'main']);
  const text = copy.reveal.shareMessage(plateNames(platesOf(p)), 'Café Linde');
  assert.match(text, /^Lumesa picked the [^,]+ and the [^,]+ for me at Café Linde\.\nhttps:\/\/apps\.apple\.com\/app\/apple-store\/id6842968394\?/);
  assert.match(copy.reveal.shareMessageNoPlace('Tiramisu'), /ct=share/);
});
