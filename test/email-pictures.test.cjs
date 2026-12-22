'use strict';

/**
 * Show pictures (docs/designs/original-email-view.md, R2, R6): main fetches an
 * email's web pictures, and never from this Mac or the local network, however
 * the address gets there (a name, a redirect, DNS), only real pictures, within
 * the limits. A local HTTP server stands in for the web; the test allows its
 * one address and nothing else.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const loadTs = require('./load-ts.cjs');
const { isPublicAddress } = loadTs('src/main/siteLogo.ts');

const { pictureType, fetchPicture, fetchPictures, guardedLookup, PICTURE_REDIRECTS } = loadTs('src/main/emailPictures.ts');

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(24)]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

async function server(t, handler) {
  const seen = [];
  const s = http.createServer((req, res) => { seen.push(req); handler(req, res); });
  const port = await new Promise((resolve) => s.listen(0, '127.0.0.1', () => resolve(s.address().port)));
  t.after(() => s.close());
  return { base: `http://127.0.0.1:${port}`, port, seen };
}
const onlyLocal = (ip) => ip === '127.0.0.1';
const budget = () => ({ bytes: 15 * 1024 * 1024, until: Date.now() + 15_000 });

test('only addresses on the open internet count, in the form URL writes them', () => {
  // URL rewrites an IPv6 host before the check sees it: ::ffff:127.0.0.1
  // arrives as ::ffff:7f00:1 (email pictures report, 2026-12-13).
  const host = (link) => new URL(link).hostname.replace(/^\[|\]$/g, '');
  for (const link of ['http://127.0.0.1/', 'http://10.1.2.3/', 'http://172.16.0.1/', 'http://192.168.1.1/', 'http://169.254.169.254/', 'http://100.64.0.1/', 'http://0.0.0.0/', 'http://224.0.0.1/',
    'http://[::1]/', 'http://[::]/', 'http://[0:0:0:0:0:0:0:1]/', 'http://[fe80::1]/', 'http://[fd00::1]/', 'http://[fec0::1]/',
    'http://[::ffff:127.0.0.1]/', 'http://[::ffff:169.254.169.254]/', 'http://[::ffff:10.0.0.1]/', 'http://[::ffff:192.168.1.1]/', 'http://[0:0:0:0:0:ffff:7f00:1]/',
    'http://[::127.0.0.1]/', 'http://[::ffff:0:127.0.0.1]/', 'http://[2002:7f00:1::]/', 'http://[64:ff9b::127.0.0.1]/', 'http://[64:ff9b:1::a00:1]/',
    'http://[2001:0:4136:e378:8000:63bf:80ff:fffe]/', 'http://[2001::7f00:1]/']) {
    assert.equal(isPublicAddress(host(link)), false, link);
  }
  for (const link of ['http://93.184.216.34/', 'http://8.8.8.8/', 'http://172.32.0.1/', 'http://[2606:4700::1111]/', 'http://[::ffff:93.184.216.34]/']) assert.equal(isPublicAddress(host(link)), true, link);
  assert.equal(isPublicAddress('not an ip'), false);
});

test('a picture is judged by its first bytes, never its claimed type', () => {
  assert.equal(pictureType(PNG), 'image/png');
  assert.equal(pictureType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(pictureType(Buffer.from('GIF89a......')), 'image/gif');
  assert.equal(pictureType(SVG), null, 'no SVG');
  assert.equal(pictureType(Buffer.from('<html>')), null);
});

test('a picture comes back as data, with no cookie or referrer sent', async (t) => {
  const { base, seen } = await server(t, (_req, res) => { res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(PNG); });
  const data = await fetchPicture(`${base}/logo.png`, budget(), { allowed: onlyLocal });
  assert.equal(data, `data:image/png;base64,${PNG.toString('base64')}`);
  assert.equal(seen[0].headers.cookie, undefined);
  assert.equal(seen[0].headers.referer, undefined);
});

test('a body that is not a picture is refused, whatever its header says', async (t) => {
  const { base } = await server(t, (req, res) => { res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(req.url === '/svg' ? SVG : '<html>hi</html>'); });
  assert.equal(await fetchPicture(`${base}/html`, budget(), { allowed: onlyLocal }), null);
  assert.equal(await fetchPicture(`${base}/svg`, budget(), { allowed: onlyLocal }), null);
});

test('this Mac and the local network are never reached in the app', async (t) => {
  const { base, seen } = await server(t, (_req, res) => { res.writeHead(200); res.end(PNG); });
  assert.equal(await fetchPicture(`${base}/x.png`, budget()), null, 'an address on this Mac');
  // A name that resolves to a private address, through the guarded lookup.
  const local = (_host, _opts, cb) => cb(null, [{ address: '127.0.0.1', family: 4 }]);
  assert.equal(await fetchPicture(`http://pictures.example:${new URL(base).port}/x.png`, budget(), { dnsLookup: local }), null, 'a name that points here');
  // This Mac written as an IPv4 mapped IPv6 address, which URL turns to hex.
  assert.equal(await fetchPicture(`http://[::ffff:127.0.0.1]:${new URL(base).port}/x.png`, budget()), null, 'a mapped address');
  assert.equal(await fetchPicture(`http://[0:0:0:0:0:ffff:7f00:1]:${new URL(base).port}/x.png`, budget()), null, 'a mapped address written out');
  // Value (extension): protects=a name whose DNS answer wraps this Mac in an IPv6 form is refused by the app's own check; fails_when=the request or the lookup falls back to a looser check than isPublicAddress; why_new=the name rows above answer plain 127.0.0.1, which every check refuses; seam=none
  for (const address of ['::ffff:7f00:1', '::ffff:0:7f00:1', '2002:7f00:1::1', 'fec0::1', '2001:0:4136:e378:8000:63bf:80ff:fffe']) {
    const wrapped = (_host, _opts, cb) => cb(null, [{ address, family: 6 }]);
    assert.equal(await fetchPicture(`http://pictures.example:${new URL(base).port}/x.png`, budget(), { dnsLookup: wrapped }), null, address);
    const err = await new Promise((resolve) => guardedLookup(wrapped)('x.example', {}, (e) => resolve(e)));
    assert.equal(err?.code, 'EPRIVATE', `the lookup refuses ${address}`);
  }
  assert.equal(seen.length, 0, 'nothing reached the server');
});

test('a redirect to a private address is refused, at each hop', async (t) => {
  const { base, port, seen } = await server(t, (req, res) => {
    if (req.url === '/to-literal') { res.writeHead(302, { Location: `http://127.0.0.2:${port}/x.png` }); res.end(); return; }
    if (req.url === '/to-mapped') { res.writeHead(302, { Location: `http://[::ffff:127.0.0.1]:${port}/x.png` }); res.end(); return; }
    if (req.url === '/to-name') { res.writeHead(302, { Location: `http://inside.example:${port}/x.png` }); res.end(); return; }
    res.writeHead(200); res.end(PNG);
  });
  assert.equal(await fetchPicture(`${base}/to-literal`, budget(), { allowed: onlyLocal }), null);
  const inside = (_host, _opts, cb) => cb(null, [{ address: '10.0.0.5', family: 4 }]);
  assert.equal(await fetchPicture(`${base}/to-name`, budget(), { allowed: onlyLocal, dnsLookup: inside }), null);
  // The first hop is this test's server; every later hop meets the app's own check.
  const firstHopThenApp = (ip) => ip === '127.0.0.1' || isPublicAddress(ip);
  assert.equal(await fetchPicture(`${base}/to-mapped`, budget(), { allowed: firstHopThenApp }), null);
  assert.deepEqual(seen.map((r) => r.url), ['/to-literal', '/to-name', '/to-mapped'], 'only the first hops were fetched');
});

test('a lookup with any private answer is refused (DNS rebinding)', async () => {
  const mixed = (_host, _opts, cb) => cb(null, [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }]);
  const err = await new Promise((resolve) => guardedLookup(mixed)('x.example', {}, (e) => resolve(e)));
  assert.equal(err?.code, 'EPRIVATE');
});

test('redirects stop after three', async (t) => {
  const { base, seen } = await server(t, (req, res) => { res.writeHead(302, { Location: `/r${seen.length}` }); res.end(); });
  assert.equal(await fetchPicture(`${base}/start`, budget(), { allowed: onlyLocal }), null);
  assert.equal(seen.length, PICTURE_REDIRECTS + 1);
});

test('one email fetches at most four at a time and keys pictures by the address it wrote', async (t) => {
  let now = 0;
  let most = 0;
  const { base } = await server(t, (_req, res) => {
    now++; most = Math.max(most, now);
    setTimeout(() => { now--; res.writeHead(200); res.end(PNG); }, 20);
  });
  const urls = Array.from({ length: 10 }, (_, i) => ({ raw: `${base}/${i}.png?a=1&amp;b=2`, url: `${base}/${i}.png?a=1&b=2` }));
  const { pictures, failed } = await fetchPictures(urls, { allowed: onlyLocal });
  assert.equal(Object.keys(pictures).length, 10);
  assert.equal(failed, 0);
  assert.ok(pictures[urls[3].raw].startsWith('data:image/png;base64,'));
  assert.ok(most <= 4, `at most four at once (saw ${most})`);
});

test('a picture over 5 MB is dropped', async (t) => {
  const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
  const { base } = await server(t, (_req, res) => { res.writeHead(200); res.end(big); });
  assert.equal(await fetchPicture(`${base}/big.png`, budget(), { allowed: onlyLocal }), null);
});
