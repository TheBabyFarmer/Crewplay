// Checks that the game week flips at Monday 6:00am Townsville time (UTC+10).
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekKey } from '../src/week.js';

// Helper: a Townsville clock time → milliseconds
const aest = s => Date.parse(s + '+10:00');

test('flips at Monday 6:00am AEST', () => {
  assert.equal(weekKey(aest('2026-12-07T05:59:59')), 'wk20261130');
  assert.equal(weekKey(aest('2026-12-07T06:00:00')), 'wk20261207');
});

test('whole week shares one key', () => {
  assert.equal(weekKey(aest('2026-12-09T13:00:00')), 'wk20261207'); // Wednesday
  assert.equal(weekKey(aest('2026-12-14T05:30:00')), 'wk20261207'); // next Monday, before 6am
});

test('same key for players anywhere in the world', () => {
  const t = aest('2026-12-08T09:00:00');
  assert.equal(weekKey(t), 'wk20261207');
  // Same instant written as London time is the same moment, so the same week.
  assert.equal(weekKey(Date.parse('2026-12-07T23:00:00Z')), 'wk20261207');
});

test('crosses months and years', () => {
  assert.equal(weekKey(aest('2027-01-01T12:00:00')), 'wk20261228');
  assert.equal(weekKey(aest('2026-03-01T12:00:00')), 'wk20260223');
});
