import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mealNow, outsideQuietHours, partOfDay } from './time';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const show = (x: Date) => `${x.getDate()} ${x.getHours()}:${String(x.getMinutes()).padStart(2, '0')}`;

test('a reminder in the day stays where it is', () => {
  assert.equal(show(outsideQuietHours(at(14, 15, 10))), '14 15:10');
  assert.equal(show(outsideQuietHours(at(14, 10, 0))), '14 10:00');
  assert.equal(show(outsideQuietHours(at(14, 21, 59))), '14 21:59');
});

test('a reminder at night moves to the next lunchtime', () => {
  assert.equal(show(outsideQuietHours(at(14, 22, 0))), '15 12:30');
  assert.equal(show(outsideQuietHours(at(14, 23, 40))), '15 12:30');
  assert.equal(show(outsideQuietHours(at(15, 2, 0))), '15 12:30');
  assert.equal(show(outsideQuietHours(at(15, 9, 59))), '15 12:30');
  // the last day of a month rolls into the next
  assert.equal(show(outsideQuietHours(new Date(2026, 11, 31, 23, 0))), '1 12:30');
});

test('the meal follows the clock', () => {
  assert.equal(mealNow(at(14, 8)), 'breakfast');
  assert.equal(mealNow(at(14, 13)), 'lunch');
  assert.equal(mealNow(at(14, 16, 29)), 'lunch');
  assert.equal(mealNow(at(14, 19)), 'dinner');
  assert.equal(mealNow(at(14, 23, 30)), 'late');
  assert.equal(mealNow(at(14, 2)), 'late');
  assert.equal(partOfDay(at(14, 13)), 'today');
  assert.equal(partOfDay(at(14, 20)), 'tonight');
});
