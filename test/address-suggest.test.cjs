'use strict';

/**
 * Address suggestions in the company profile (src/shared/photon.ts,
 * src/renderer/src/components/StreetField.tsx; owner, 2026-11-19: Photon,
 * the free OpenStreetMap search, since it needs no key in an open source app).
 *
 * Protects: a pick fills street, city, region, postal code and country the way
 * people write them; places with no street are left out; nothing is asked
 * until enough is typed; the request names only the app; a failure is plain
 * typing; OpenStreetMap is credited wherever suggestions show; a line under the
 * field says looking up, no match or not available
 * (docs/designs/address-lookup-feedback.md, owner 2026-12-18).
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const photon = loadTs('src/shared/photon.ts');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const feature = (properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [0, 0] }, properties });

test('nothing is asked until enough is typed; the request carries only the text and a language Photon knows', () => {
  assert.equal(photon.photonQueryUrl('12 '), null);
  assert.equal(photon.photonQueryUrl('x'.repeat(201)), null);
  const u = new URL(photon.photonQueryUrl('  1600   Pennsylvania  ', 'en-US'));
  assert.equal(u.origin + u.pathname, 'https://photon.komoot.io/api/');
  assert.equal(u.searchParams.get('q'), '1600 Pennsylvania');
  assert.equal(u.searchParams.get('lang'), 'en');
  assert.equal(u.searchParams.get('limit'), '6');
  assert.equal(new URL(photon.photonQueryUrl('Hauptstrasse 5', 'ja')).searchParams.get('lang'), null, 'a language it does not know: its default');
});

test('a pick fills the whole address, house number where the country writes it', () => {
  const s = photon.readPhoton({ features: [
    feature({ osm_key: 'building', housenumber: '1600', street: 'Pennsylvania Avenue Northwest', city: 'Washington', state: 'District of Columbia', postcode: '20500', country: 'United States', countrycode: 'US' }),
    feature({ osm_key: 'place', housenumber: '5', street: 'Hauptstraße', city: 'Berlin', state: 'Berlin', postcode: '10115', country: 'Deutschland', countrycode: 'DE' })
  ] });
  assert.deepEqual(s[0].address, { street: '1600 Pennsylvania Avenue Northwest', city: 'Washington', region: 'District of Columbia', postalCode: '20500', country: 'United States' });
  assert.equal(s[0].label, '1600 Pennsylvania Avenue Northwest, Washington, District of Columbia 20500, United States');
  assert.equal(s[1].address.street, 'Hauptstraße 5', 'the street first in Germany');
});

test('a street with no number, a town for a city, and no gaps for what is not known', () => {
  const s = photon.readPhoton({ features: [
    feature({ osm_key: 'highway', name: 'High Street', town: 'Bath', country: 'United Kingdom', countrycode: 'GB' })
  ] });
  assert.deepEqual(s[0].address, { street: 'High Street', city: 'Bath', country: 'United Kingdom' });
  assert.equal(s[0].label, 'High Street, Bath, United Kingdom');
});

test('an address outside city limits leaves the city empty, never the county or a district', () => {
  const s = photon.readPhoton({ features: [
    feature({ housenumber: '12', street: 'Ranch Road', district: 'Steiner Ranch', county: 'Travis County', state: 'Texas', postcode: '78732', country: 'United States', countrycode: 'US' }),
    feature({ housenumber: '3', street: 'Mill Lane', hamlet: 'Little Snoring', county: 'Norfolk', country: 'United Kingdom', countrycode: 'GB' })
  ] });
  assert.deepEqual(s[0].address, { street: '12 Ranch Road', region: 'Texas', postalCode: '78732', country: 'United States' }, 'the owner types the city the mail uses');
  assert.equal(s[0].label, '12 Ranch Road, Texas 78732, United States');
  assert.equal(s[1].address.city, 'Little Snoring', 'a hamlet is a place name');
});

test('places with no street are left out, repeats once, five at most, and a strange answer is no suggestions', () => {
  const city = feature({ osm_key: 'place', name: 'Austin', state: 'Texas', countrycode: 'US' });
  const same = feature({ housenumber: '1', street: 'Main Street', city: 'Austin', countrycode: 'US' });
  const many = Array.from({ length: 8 }, (_, i) => feature({ housenumber: String(i + 1), street: 'Main Street', city: 'Austin', countrycode: 'US' }));
  const s = photon.readPhoton({ features: [city, same, same, ...many] });
  assert.equal(s.length, 5);
  assert.equal(s.filter((x) => x.label.startsWith('1 Main Street')).length, 1);
  assert.ok(!s.some((x) => x.label === 'Texas'));
  for (const bad of [null, {}, { features: 'x' }, { features: [null, 5, 'x'] }]) assert.deepEqual(photon.readPhoton(bad), []);
});

test('main asks with a short wait, at most every 300 ms (too soon is busy), names only the app, and a failure is plain typing', () => {
  const main = read('src/main/index.ts');
  const h = main.slice(main.indexOf("ipcMain.handle('address:suggest'"), main.indexOf("/** The business menu and Settings' Your businesses"));
  assert.match(h, /if \(now - addressLastAt < 300\) return \{ ok: false, busy: true \};/, 'too soon is busy, not a failure (M5)');
  assert.match(h, /signal: AbortSignal\.timeout\(4000\)/);
  assert.match(h, /'User-Agent': `DontBeMichael\/\$\{app\.getVersion\(\)\} \(open source desktop app\)`/, 'the app, never the owner');
  assert.match(h, /\} catch \{\n\s*return \{ ok: false \};/);
});

test('the street field: a combobox in setup and Settings that credits OpenStreetMap', () => {
  const field = read('src/renderer/src/components/StreetField.tsx');
  assert.match(field, /role="combobox"/);
  assert.match(field, /<div style=\{\{ position: 'relative', display: 'flex', flexDirection: 'column' \}\}>/, 'the field fills the width, as the plain input did');
  assert.match(field, /aria-autocomplete="list"/);
  assert.match(field, /role="listbox"/);
  assert.match(field, /role="option"\n\s*aria-selected=\{i === active\}/);
  assert.match(field, /\{t\('companyProfile\.fromOsm'\)\}/, 'the ODbL credit under the list');
  assert.match(field, /const current = \(\): boolean => !done && latest\.current\.trim\(\) === q && focused\.current;/, 'an answer for older text is dropped');
  assert.match(field, /if \(!current\(\)\) return;\n\s*const step = lookupStep\(res, retried\);/);
  assert.match(read('src/renderer/src/components/CompanyProfileFields.tsx'), /<StreetField value=\{text\(value\.address\?\.street\)\}/);
  const en = JSON.parse(read('src/renderer/src/i18n/locales/en.json')).companyProfile;
  assert.equal(en.fromOsm, 'Suggestions from OpenStreetMap');
  for (const k of ['suggestions', 'fromOsm']) assert.doesNotMatch(en[k], /[–—]| - /, k);
});

test('what the line says for each answer: looking up while busy, then no match, not available, or the list', () => {
  // Value: protects=the owner can tell waiting, no match and a failure apart (owner D2, 2026-12-18); fails_when=busy shows not available, an empty answer looks like a failure, or a busy answer clears the list; why_new=the field had one silent state for all three; seam=none
  const two = [{ label: 'A', address: { street: 'A' } }, { label: 'B', address: { street: 'B' } }];
  assert.deepEqual(photon.lookupStep({ ok: true, suggestions: two }, false), { line: 'idle', suggestions: two, askAgain: false }, 'answers: the list, no line');
  assert.deepEqual(photon.lookupStep({ ok: true, suggestions: [] }, false), { line: 'none', suggestions: [], askAgain: false }, 'no match');
  assert.deepEqual(photon.lookupStep({ ok: true }, false), { line: 'none', suggestions: [], askAgain: false });
  assert.deepEqual(photon.lookupStep({ ok: false }, false), { line: 'down', suggestions: [], askAgain: false }, 'offline, slow or refused');
  assert.deepEqual(photon.lookupStep(undefined, false), { line: 'down', suggestions: [], askAgain: false }, 'no answer at all');
  // Busy is still looking: the list is left as it is and the field asks once more.
  assert.deepEqual(photon.lookupStep({ ok: false, busy: true }, false), { line: 'looking', askAgain: true });
  assert.deepEqual(photon.lookupStep({ ok: false, busy: true }, true), { line: 'idle', askAgain: false }, 'a second busy clears the line, never not available');
});

test('the street field: a status line under it that keeps its height, read aloud, with words and no dashes', () => {
  // Value: protects=the waiting line the owner chose (D1 = C) with its kept height (M1), screen reader wiring (M6) and reduced motion (M7); fails_when=the line is dropped, moves the fields, is silent to screen readers, or spins with reduced motion; why_new=new line; seam=none
  const field = read('src/renderer/src/components/StreetField.tsx');
  assert.match(field, /<div id=\{lineId\} role="status" aria-live="polite" style=\{lineStyle\}>/);
  assert.match(field, /aria-describedby=\{lineId\}\n\s*aria-busy=\{lookup === 'looking'\}/);
  assert.match(field, /const lineStyle: CSSProperties = \{\n\s*minHeight: 16,/, 'the line keeps its height');
  assert.ok(field.indexOf('id={lineId}') < field.indexOf('{shown && ('), 'the list opens under the line');
  assert.match(field, /\{lookup === 'looking' && \([\s\S]*?className="cth-busy-spin"[\s\S]*?\{t\('companyProfile\.lookingUp'\)\}/);
  assert.match(field, /\{lookup === 'none' && t\('companyProfile\.noMatch'\)\}/);
  assert.match(field, /\{lookup === 'down' && t\('companyProfile\.lookupDown'\)\}/);
  assert.match(field, /const SHOW_LOOKING_MS = 150;/, 'a remembered answer never flashes the line');
  assert.match(field, /setLookup\(\(l\) => \(l === 'looking' \? l : 'idle'\)\);/, 'typing clears no match and not available');
  assert.match(field, /onBlur=\{\(\) => \{ focused\.current = false; setLookup\('idle'\);/, 'leaving the field clears the line');
  const css = read('src/renderer/src/design/global.css');
  assert.match(css, /\n\.cth-busy-spin \{ animation: cth-spin 0\.9s linear infinite; \}/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.cth-busy-spin \{ animation: none; opacity: 0\.45; \}/);
  const en = JSON.parse(read('src/renderer/src/i18n/locales/en.json')).companyProfile;
  assert.equal(en.lookingUp, 'Looking up addresses…');
  assert.equal(en.noMatch, 'No matching address. Type the rest below.');
  assert.equal(en.lookupDown, "Address lookup isn't available right now. Type the address below.");
  for (const k of ['lookingUp', 'noMatch', 'lookupDown']) assert.doesNotMatch(en[k], /[–—]| - /, k);
});
