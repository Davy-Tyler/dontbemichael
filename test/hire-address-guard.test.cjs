'use strict';

/**
 * A hire link's manifest is fetched only from the public internet: an address
 * written as a literal that wraps this Mac or the local network is refused
 * before any request, in every IPv6 form that carries an IPv4 address.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');
const { fetchHireManifest } = loadTs('src/main/hire.ts');

test('a manifest address that wraps a private one is refused before any request', async () => {
  for (const host of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '[::1]', '[fe80::1]', '[fd00::1]', '[fec0::1]',
    '[::ffff:127.0.0.1]', '[0:0:0:0:0:ffff:7f00:1]', '[::ffff:a9fe:a9fe]', '[::7f00:1]', '[64:ff9b::a00:1]', '[2002:7f00:1::1]',
    '[2001:0:4136:e378:8000:63bf:80ff:fffe]', '[2001::7f00:1]', '[64:ff9b:1::a00:1]', '[2001:db8::1]', '[100::1]']) {
    const r = await fetchHireManifest(`https://${host}/hire.json`);
    assert.equal(r.ok, false, host);
    assert.match(r.error, /SSRF blocked/, host);
  }
});
