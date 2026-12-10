// Checks the profile colour box understands hex and RGB, and picks a readable letter colour.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseColor, textOn } from '../src/util.js';

test('reads hex in its usual forms', () => {
  assert.equal(parseColor('#FF5A4E'), '#ff5a4e');
  assert.equal(parseColor('ff5a4e'), '#ff5a4e');
  assert.equal(parseColor('#f54'), '#ff5544');
});
test('reads RGB in its usual forms', () => {
  assert.equal(parseColor('255, 90, 78'), '#ff5a4e');
  assert.equal(parseColor('rgb(255,90,78)'), '#ff5a4e');
  assert.equal(parseColor('255 90 78'), '#ff5a4e');
});
test('rejects things that are not colours', () => {
  for(const bad of ['', 'red', '#ff5a4', '300, 0, 0', '#gggggg', '1,2']) assert.equal(parseColor(bad), null, bad);
});
test('letter is dark on pale colours and white on dark ones', () => {
  assert.equal(textOn('#ffff99'), '#14142b');
  assert.equal(textOn('#ffffff'), '#14142b');
  assert.equal(textOn('#2340ff'), '#ffffff');
  assert.equal(textOn('#14142b'), '#ffffff');
});
