import assert from 'node:assert/strict';
import { test } from 'node:test';
import { simulate } from './learning';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the taste model beats a random dish by a clear margin', () => {
  const r = simulate(300, 10, 11);
  assert.ok(mean(r.learned) > mean(r.random) + 0.1, `learned ${mean(r.learned)} vs random ${mean(r.random)}`);
});

test('"Was I right?" answers make later picks better than the swipe test alone', () => {
  const r = simulate(300, 12, 11);
  const late = (xs: number[]) => mean(xs.slice(-4));
  assert.ok(late(r.learned) > late(r.frozen), `learned ${late(r.learned)} vs frozen ${late(r.frozen)}`);
});
