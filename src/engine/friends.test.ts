import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanFriendVisits, friendLine, friendsHereTitle } from './friends';

const anna = { name: 'Anna', dish: 'ossobuco', verdict: 'right' as const, at: '2026-12-01' };
const tom = { name: 'Tom', dish: 'tiramisu', verdict: null, at: '2026-11-01' };

test('drops anything without a name or a dish, keeps five', () => {
  const raw = [{ name: 'Anna', dish: 'ossobuco', verdict: 'right' }, { name: '', dish: 'x' }, { name: 'Bo' }, null, 'nope',
    ...Array.from({ length: 8 }, (_, i) => ({ name: `F${i}`, dish: 'soup', verdict: 'meh' }))];
  const out = cleanFriendVisits(raw);
  assert.equal(out.length, 5);
  assert.equal(out[0].verdict, 'right');
  assert.equal(out[1].verdict, null);
  assert.deepEqual(cleanFriendVisits({}), []);
});

test('one line per friend says what they had and how it went', () => {
  assert.equal(friendLine(anna), 'Anna had the ossobuco and loved it.');
  assert.equal(friendLine(tom), 'Tom had the tiramisu.');
  assert.equal(friendLine({ ...tom, verdict: 'wrong' }), 'Tom had the tiramisu, not their favourite.');
});

test('the title names one or two friends, then counts', () => {
  assert.equal(friendsHereTitle([]), '');
  assert.equal(friendsHereTitle([anna]), 'Anna was here');
  assert.equal(friendsHereTitle([anna, tom]), 'Anna and Tom were here');
  assert.equal(friendsHereTitle([anna, tom, tom]), 'Anna and 2 friends were here');
});
