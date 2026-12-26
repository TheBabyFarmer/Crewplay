// Checks the weekly-content checker, and that every week file in content/weeks is valid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkWeek, toGameSet } from '../src/content-check.js';
import { readWeeks, opensAt, weekAfter } from '../scripts/content-lib.mjs';

const good = () => ({
  week: 'wk20270104', status: 'draft',
  trivia: Array.from({ length: 8 }, (_, i) => ({ q: `Question ${i}?`, a: 'Right', wrong: ['W1', 'W2', 'W3'] })),
  puzzles: Array.from({ length: 3 }, (_, i) => ({ q: `Riddle ${i}`, a: ['answer'], h: 'Hint' })),
  words: Array.from({ length: 12 }, (_, i) => `word${i}`),
});

test('a complete week passes', () => assert.deepEqual(checkWeek(good(), 'wk20270104'), []));

test('problems are reported in plain English', () => {
  const w = good(); w.trivia.pop(); w.trivia[0].wrong = ['Right', 'x', 'y']; w.puzzles[1].a = []; w.words[1] = 'word0';
  const errs = checkWeek(w, 'wk20270104').join(' | ');
  assert.match(errs, /exactly 8 trivia/);
  assert.match(errs, /4 answers must all be different/);
  assert.match(errs, /Puzzle 2: needs at least one accepted answer/);
  assert.match(errs, /must not repeat/);
});

test('a file for the wrong week is refused', () => assert.match(checkWeek(good(), 'wk20270111').join(), /file is for wk20270111/));

test('trivia becomes [question, [right, ...wrong]] for the games', () => {
  const s = toGameSet(good());
  assert.deepEqual(s.trivia[0], ['Question 0?', ['Right', 'W1', 'W2', 'W3']]);
  assert.equal(s.words.length, 12);
});

test('weeks open at Monday 6am Townsville time', () => {
  assert.equal(new Date(opensAt('wk20261228')).toISOString(), '2026-12-27T20:00:00.000Z');
  assert.equal(weekAfter('wk20261228'), 'wk20270104');
});

test('every week file in content/weeks is valid', () => {
  for(const { wk, data, parseError } of readWeeks()){
    assert.equal(parseError, null, `${wk} is not valid JSON`);
    assert.deepEqual(checkWeek(data, wk), [], `${wk} has problems`);
  }
});
