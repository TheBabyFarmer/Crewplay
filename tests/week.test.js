// Checks that the game week flips at exactly Monday 6:00am on the turf's clock.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weekKey } from '../src/week.js';
import { TURFS } from '../src/turfs.js';

const TSV = TURFS.townsville.tz;
const aest = s => Date.parse(s + '+10:00');   // a Townsville clock time

test('Townsville: flips at Monday 6:00am AEST', () => {
  assert.equal(weekKey(aest('2026-12-07T05:59:59'), TSV), 'wk20261130');
  assert.equal(weekKey(aest('2026-12-07T06:00:00'), TSV), 'wk20261207');
});

test('whole week shares one key', () => {
  assert.equal(weekKey(aest('2026-12-09T13:00:00'), TSV), 'wk20261207'); // Wednesday
  assert.equal(weekKey(aest('2026-12-14T05:30:00'), TSV), 'wk20261207'); // next Monday, before 6am
});

test('same key for members anywhere in the world', () => {
  // 11pm Sunday in London is 9am Monday in Townsville: the same moment, so the same week.
  assert.equal(weekKey(Date.parse('2026-12-07T23:00:00Z'), TSV), 'wk20261207');
});

test('crosses months and years', () => {
  assert.equal(weekKey(aest('2027-01-01T12:00:00'), TSV), 'wk20261228');
  assert.equal(weekKey(aest('2026-03-01T12:00:00'), TSV), 'wk20260223');
});

test('future turfs with daylight saving still open at 6am local', () => {
  // Sydney is on AEDT (UTC+11) in December.
  assert.equal(weekKey(Date.parse('2026-12-07T05:59:00+11:00'), 'Australia/Sydney'), 'wk20261130');
  assert.equal(weekKey(Date.parse('2026-12-07T06:00:00+11:00'), 'Australia/Sydney'), 'wk20261207');
});
