'use strict';
// The closing bar's Tomorrow line sets a time's digits in mono and its day
// period small (design review 2026-12-16).
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');
const { clockParts } = loadTs('src/shared/clockParts.ts');

test('a clock time splits into its digits and its day period, in the locale\'s order', () => {
  // Value: protects=a 12 hour time shows "9:30" in mono with a small "AM", and a 24 hour locale shows no period; fails_when=the period stays glued to the digits (the wide mono gap the owner saw), a 24 hour locale grows a period, or a period first locale has it moved; why_new=new helper; seam=none, Node's own Intl data; no_claim=every locale Node ships
  const at = new Date(2026, 11, 17, 9, 30).getTime();
  const en = clockParts(at, 'en-US');
  assert.deepEqual(en.map((p) => p.period), [false, true]);
  assert.equal(en[0].text, '9:30');
  assert.match(en[1].text, /^AM$/i);
  const pm = clockParts(new Date(2026, 11, 17, 22, 0).getTime(), 'en-US');
  assert.equal(pm[0].text, '10:00');
  assert.match(pm[1].text, /^PM$/i);
  const de = clockParts(at, 'de-DE');
  assert.equal(de.length, 1, 'German has no day period');
  assert.match(de[0].text, /^0?9:30$/);
  assert.equal(de[0].period, false);
  const ko = clockParts(at, 'ko-KR');
  assert.equal(ko[0].period, true, 'Korean puts the period first and keeps it there');
  assert.equal(ko.map((p) => p.text).join(''), ko.map((p) => p.text).join('').trim());
});
