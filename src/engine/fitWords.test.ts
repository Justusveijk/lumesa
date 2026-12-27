import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitWords } from '../theme/fitWords';

test('a long word gets a smaller size, a short one keeps the full size', () => {
  const room = 375 - 48 - 56;
  assert.equal(fitWords('Ribs', 40, room), 40);
  assert.ok(fitWords('Carbonara', 40, room) < 32);
  assert.ok(fitWords('Carbonara', 40, room, 1.15) < fitWords('Carbonara', 40, room));
  assert.equal(fitWords('Fish and chips and peas', 40, room), fitWords('chips', 40, room));
});
