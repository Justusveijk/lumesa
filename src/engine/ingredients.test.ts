import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cafeLinde } from '../data/demoMenus';
import { fromNote, hasIngredient, ingredient, INGREDIENTS, searchIngredients, setDislike, USUAL } from './ingredients';
import { emptyProfile, pick } from './taste';
import type { Dish, TasteProfile } from './types';

const dish = (name: string, about?: string, more: Partial<Dish> = {}): Dish => ({ id: name, name, about, section: 'main', features: [], contains: [], ...more });
const has = (id: string, d: Dish) => hasIngredient(d, ingredient(id)!);
const dislike = (...ids: string[]): TasteProfile => ids.reduce((p, id) => setDislike(p, id, true), emptyProfile());

test('the list is sound: unique ids, plain words, and every usual suspect exists', () => {
  assert.equal(new Set(INGREDIENTS.map((i) => i.id)).size, INGREDIENTS.length);
  assert.equal(new Set(INGREDIENTS.map((i) => i.name)).size, INGREDIENTS.length);
  for (const i of INGREDIENTS) for (const w of [...i.words, ...(i.inName ?? []), ...(i.not ?? [])]) assert.match(w, /^[a-z0-9]+( [a-z0-9]+)*\*?$/, `${i.id}: ${w}`);
  for (const id of USUAL) assert.ok(ingredient(id), id);
});

test('every ingredient is found in a dish that carries its own name', () => {
  for (const i of INGREDIENTS) {
    const name = i.name.replace(/^All /, '').split(' & ')[0];
    assert.ok(hasIngredient(dish(`Something with ${name}`), i), i.id);
  }
});

test('finds an ingredient in the name or the description, in several languages', () => {
  assert.ok(has('coriander', dish('Taco', 'Slow pork with lime and fresh coriander.')));
  assert.ok(has('coriander', dish('Zalm met koriandermayonaise')));
  assert.ok(has('mushrooms', dish('Risotto ai funghi porcini')));
  assert.ok(has('onion', dish('Soupe à l’oignon')));
  assert.ok(has('goats-cheese', dish('Salade met geitenkaas')));
  assert.ok(has('goats-cheese', dish('Goat’s cheese tart')));
  assert.ok(has('peppers', dish('Gevulde paprika')));
  assert.ok(has('lamb', dish('Shoulder, harissa', undefined, { features: ['lamb'] })));
});

test('does not trip over look-alikes', () => {
  assert.ok(!has('olives', dish('Burrata', 'Soft cheese with olive oil.')));
  assert.ok(!has('olives', dish('Brood met olijfolie')));
  assert.ok(has('olives', dish('Pasta', 'Tomato, olives and olive oil.')));
  assert.ok(!has('onion', dish('Verse vis uit de Noordzee')));
  assert.ok(!has('peppers', dish('Chicken', 'Rubbed with smoked paprika.')));
  assert.ok(!has('cream', dish('Vanilla ice cream')));
  assert.ok(!has('eggs', dish('Eggplant curry')));
  assert.ok(!has('fig', dish('Figaro salad')));
  assert.ok(!has('oysters', dish('Oyster mushrooms')));
  assert.ok(!has('apple', dish('Steak, pommes frites')));
  assert.ok(!has('olives', dish('Pizza without olives')));
});

test('a dish with a ticked ingredient is never picked while something else is left', () => {
  for (const id of ['mushrooms', 'lamb', 'chilli', 'tomato']) {
    const picks = pick(dislike(id), cafeLinde);
    assert.equal(picks.length, 3);
    for (const p of picks) assert.ok(!has(id, p.dish), `${id}: ${p.dish.name}`);
  }
});

test('when every dish has it, picks still come, and say so', () => {
  const menu = { ...cafeLinde, dishes: [dish('Lamb with coriander'), dish('Coriander soup')] };
  const picks = pick(dislike('coriander'), menu);
  assert.equal(picks.length, 2);
  assert.deepEqual(picks[0].disliked, ['Coriander']);
  assert.equal(pick(dislike('coriander'), { ...menu, dishes: [...menu.dishes, dish('Steak')] }).length, 1);
});

test('food rules always win: a ruled-out dish does not come back because of a tick', () => {
  const menu = { ...cafeLinde, dishes: [dish('Coriander soup'), dish('Pork chop', undefined, { contains: ['meat', 'pork'] })] };
  const picks = pick({ ...dislike('coriander'), rules: ['No pork'] }, menu);
  assert.deepEqual(picks.map((p) => p.dish.name), ['Coriander soup']);
});

test('search works in other languages, without accents, and from the start of a word', () => {
  const ids = (q: string) => searchIngredients(q).map((i) => i.id);
  assert.ok(ids('koriander').includes('coriander'));
  assert.ok(ids('Cèpe').includes('mushrooms'));
  assert.ok(ids('oliv').includes('olives'));
  assert.deepEqual(ids('zzz'), []);
  assert.equal(ids('  ').length, INGREDIENTS.length);
});

test('suggests what someone wrote in their own words, until it is ticked', () => {
  const p = { ...emptyProfile(), note: 'No raw onion, please. And coriander is the enemy.' };
  assert.deepEqual(fromNote(p).map((i) => i.id), ['coriander', 'onion']);
  assert.deepEqual(fromNote(setDislike(p, 'onion', true)).map((i) => i.id), ['coriander']);
  assert.deepEqual(setDislike(setDislike(p, 'onion', true), 'onion', false).dislikes, []);
});
