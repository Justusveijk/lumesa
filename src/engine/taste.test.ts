import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cafeLinde } from '../data/demoMenus';
import { lineFor, pairingLine, tasteTitle, warningWords } from './lines';
import { SWIPE_DISHES } from './seed';
import { allowed, emptyProfile, withMood, lampLevel, learn, pairingFor, pick, score, setAvoid, setDrink, verdict, warningsFor } from './taste';
import { FEATURES, type Feature, type TasteProfile } from './types';

const swipe = (answers: Record<string, boolean>): TasteProfile => {
  let p = emptyProfile();
  for (const d of SWIPE_DISHES) if (d.name in answers) p = learn(p, d.features, answers[d.name]);
  return p;
};

test('a new profile is neutral', () => {
  assert.equal(score(emptyProfile(), ['slow', 'rich']), 0.5);
});

test('learning moves the score the right way and keeps moving', () => {
  let p = emptyProfile();
  const f: Feature[] = ['slow', 'rich', 'lamb'];
  const before = score(p, f);
  p = learn(p, f, true);
  const once = score(p, f);
  p = learn(p, f, true);
  assert.ok(once > before);
  assert.ok(score(p, f) > once);
  assert.ok(score(learn(emptyProfile(), f, false), f) < 0.5);
  assert.equal(p.signals, 2);
});

test('swipe dishes only use the fixed vocabulary', () => {
  for (const d of SWIPE_DISHES) for (const f of d.features) assert.ok((FEATURES as readonly string[]).includes(f), `${d.name}: ${f}`);
  for (const d of cafeLinde.dishes) for (const f of d.features) assert.ok((FEATURES as readonly string[]).includes(f), `${d.name}: ${f}`);
});

test('a slow-cooked lover gets the lamb, with a red to go with it', () => {
  const p = swipe({ 'Lamb shoulder': true, 'Sticky ribs': true, Oysters: false, 'Tuna tartare': false, Burrata: false });
  const picks = pick(p, cafeLinde);
  assert.equal(picks.length, 3);
  assert.equal(picks[0].dish.id, 'lamb');
  assert.equal(picks[0].role, 'best');
  assert.equal(picks[0].pairing?.id, 'syrah');
  assert.equal(pairingLine(picks[0]), 'With the Syrah.');
  assert.match(lineFor(picks[0]), /slow-cooked|lamb|rich/i);
  assert.deepEqual(picks.map((x) => x.role), ['best', 'different', 'wildcard']);
  assert.equal(new Set(picks.map((x) => x.dish.id)).size, 3);
});

test('a light, raw eater gets fish, not steak', () => {
  const p = swipe({ Oysters: true, 'Tuna tartare': true, 'Grilled sea bass': true, 'Truffle fries': false, 'Smash burger': false, 'Sticky ribs': false });
  const picks = pick(p, cafeLinde);
  assert.ok(['seabass', 'tartare', 'oysters'].includes(picks[0].dish.id), picks[0].dish.id);
  assert.ok(!picks.some((x) => x.dish.id === 'steak'));
});

test('food rules remove dishes and never leak', () => {
  const lamb = cafeLinde.dishes.find((d) => d.id === 'lamb')!;
  assert.equal(allowed(lamb, ['Vegetarian']), false);
  assert.equal(allowed(lamb, ['No pork']), true);

  const vegan: TasteProfile = { ...emptyProfile(), rules: ['Vegan'] };
  for (const x of pick(vegan, cafeLinde)) {
    assert.ok(!x.dish.contains.some((c) => ['meat', 'beef', 'pork', 'fish', 'shellfish', 'dairy', 'egg'].includes(c)), x.dish.name);
  }

  const veg = swipe({ 'Lamb shoulder': true, 'Smash burger': true, 'Sticky ribs': true });
  for (const x of pick({ ...veg, rules: ['Vegetarian'] }, cafeLinde)) {
    assert.ok(!x.dish.contains.some((c) => ['meat', 'beef', 'pork', 'fish', 'shellfish'].includes(c)), x.dish.name);
  }
});

test('no alcohol means no wine pairing', () => {
  const p = { ...swipe({ 'Lamb shoulder': true }), rules: ['No alcohol' as const] };
  const picks = pick(p, cafeLinde);
  for (const x of picks) assert.ok(!x.pairing || !x.pairing.contains.includes('alcohol'));
  assert.ok(!picks.some((x) => x.dish.contains.includes('alcohol')));
});

test('uncertain ingredients become warnings, not exclusions', () => {
  const lamb = cafeLinde.dishes.find((d) => d.id === 'lamb')!;
  assert.equal(allowed(lamb, ['Dairy-free']), true);
  assert.deepEqual(warningsFor(lamb, ['Dairy-free']), ['dairy']);
  assert.equal(warningWords(['dairy']), 'dairy');
  assert.equal(warningWords(['sesame', 'gluten']), 'sesame or gluten');
  assert.ok(warningsFor(lamb, ['Halal']).includes('meat'));
});

test('ruling out everything gives no picks instead of a wrong one', () => {
  const p: TasteProfile = { ...emptyProfile(), rules: ['Vegan', 'Gluten-free', 'No alcohol'] };
  const strict = { ...cafeLinde, dishes: cafeLinde.dishes.filter((d) => d.contains.includes('dairy') || d.contains.includes('meat')) };
  assert.deepEqual(pick(p, strict), []);
});

test('a miss teaches more than a swipe, and the reason matters', () => {
  const lamb = cafeLinde.dishes.find((d) => d.id === 'lamb')!;
  const liked = swipe({ 'Lamb shoulder': true, 'Sticky ribs': true });
  const before = score(liked, lamb.features);
  const after = verdict(liked, lamb, false, 'Too heavy');
  assert.ok(score(after, lamb.features) < before);
  assert.ok((after.weights.rich ?? 0) < (liked.weights.rich ?? 0));
  const place = verdict(liked, lamb, false, 'The place, not the pick');
  assert.equal(score(place, lamb.features), before);
});

test('titles and lamp level follow the profile', () => {
  assert.equal(tasteTitle(emptyProfile()), 'Still a mystery');
  assert.equal(tasteTitle(swipe({ 'Lamb shoulder': true, 'Sticky ribs': true })), 'Slow-cooked loyalist');
  assert.equal(lampLevel(emptyProfile()), 1);
  assert.equal(lampLevel({ ...emptyProfile(), signals: 12 }), 3);
});

test('picks are stable for the same inputs', () => {
  const p = swipe({ Burrata: true, Carbonara: true });
  assert.deepEqual(pick(p, cafeLinde).map((x) => x.dish.id), pick(p, cafeLinde).map((x) => x.dish.id));
});

test('a flat no to oysters keeps oysters out of every pick', () => {
  // A profile that would be handed oysters on taste alone.
  let p = swipe({ Oysters: true, 'Tuna tartare': true, 'Grilled sea bass': true, 'Truffle fries': false, 'Smash burger': false, 'Sticky ribs': false });
  assert.ok(pick(p, cafeLinde).some((x) => x.dish.id === 'oysters'), 'oysters should be a pick before the no');
  p = setAvoid(p, 'oyster', true);
  assert.ok(!pick(p, cafeLinde).some((x) => x.dish.id === 'oysters'));
  // Changing your mind lifts it again.
  assert.deepEqual(setAvoid(p, 'oyster', false).avoid, []);
});

test('the wildcard is still something they would probably like', () => {
  const p = swipe({ 'Lamb shoulder': true, 'Sticky ribs': true, 'Smash burger': true, Carbonara: true, Oysters: false, 'Tuna tartare': false });
  const picks = pick(p, cafeLinde);
  const likelyLeft = cafeLinde.dishes.filter((d) => ['starter', 'main'].includes(d.section) && score(p, d.features) >= 0.5).length;
  if (likelyLeft >= 3) assert.ok(picks[2].score >= 0.5, `${picks[2].dish.name} ${picks[2].score}`);
});

test('a drink style they said no to is never paired, and a yes comes first', () => {
  const lamb = cafeLinde.dishes.find((d) => d.features.includes('lamb'))!;
  assert.equal(pairingFor(lamb, cafeLinde, [])?.id, 'syrah');
  // No to big reds: the Syrah is out, so the next sensible kind steps in.
  const noBold = setDrink(emptyProfile(), 'red-bold', false);
  assert.equal(pairingFor(lamb, cafeLinde, [], noBold.drinks)?.drinkKind, 'beer');
  // A light red on the menu would still be offered: only that style got a no.
  const withPinot = { ...cafeLinde, dishes: [...cafeLinde.dishes, { id: 'pinot', name: 'Pinot noir', section: 'drink' as const, features: [], contains: ['alcohol' as const], drinkKind: 'red' as const, drinkStyle: 'red-light' as const }] };
  assert.equal(pairingFor(lamb, withPinot, [], noBold.drinks)?.id, 'pinot');
  assert.equal(pairingFor(lamb, withPinot, [], setDrink(emptyProfile(), 'red-light', true).drinks)?.id, 'pinot');
  assert.deepEqual(setDrink(noBold, 'red-bold', null).drinks, {});
});

test('tonight\'s mood changes the picks but never the saved taste', () => {
  const base = swipe({ 'Lamb shoulder': true, 'Smash burger': true, 'Sticky ribs': true });
  const meaty = pick(base, cafeLinde)[0].dish;
  assert.ok(meaty.features.some((f) => ['lamb', 'beef', 'pork', 'poultry'].includes(f)), meaty.name);
  const fishNight = pick(withMood(base, { craving: 'fish' }), cafeLinde)[0].dish;
  assert.ok(fishNight.features.some((f) => f === 'fish' || f === 'shellfish'), fishNight.name);
  assert.equal(base.weights.fish, undefined);
  // Not drinking: the lamb gets lemonade, not Syrah.
  const lamb = cafeLinde.dishes.find((d) => d.features.includes('lamb'))!;
  assert.equal(pairingFor(lamb, cafeLinde, [], withMood(base, { drinking: 'none' }).drinks)?.drinkKind, 'soft');
});

test('a sharing menu gets five plates, all different dishes', () => {
  const p = swipe({ 'Lamb shoulder': true, Burrata: true, 'Green curry': true, Oysters: false });
  const picks = pick(p, { ...cafeLinde, sharing: true });
  assert.equal(picks.length, 5);
  assert.equal(new Set(picks.map((x) => x.dish.id)).size, 5);
  assert.equal(pick(p, cafeLinde).length, 3);
});
