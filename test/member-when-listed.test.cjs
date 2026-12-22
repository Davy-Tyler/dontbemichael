'use strict';

/**
 * A job update card waits for its member when the window's list briefly lacks
 * them (2026-12-17). At launch main archives every member whose session is not
 * running yet, and the card that worked itself out the moment it opened said
 * "Claude ran into a problem and gave no answer" for Kelly, logging nothing.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const loadTs = require('./load-ts.cjs');

const { memberWhenListed, MEMBER_WAIT_MS } = loadTs('src/renderer/src/shell/memberWhenListed.ts');

function fakeStore(agents) {
  let state = { agents };
  const listeners = new Set();
  return {
    getState: () => state,
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    set(next) { state = { agents: next }; for (const fn of [...listeners]) fn(state); },
    listeners
  };
}

test('a listed member is found at once', async () => {
  const store = fakeStore([{ id: 'kelly', name: 'Kelly' }]);
  assert.deepEqual(await memberWhenListed(store, 'kelly'), { id: 'kelly', name: 'Kelly' });
  assert.equal(store.listeners.size, 0);
});

test('a member out of the list for a moment is waited for', async () => {
  // Value: protects=an update card opened at launch works out the change instead of failing; fails_when=the card looks its member up once and gives up; why_new=Kelly's card failed on every launch with nothing logged; seam=fake store
  const store = fakeStore([{ id: 'pam' }]);
  const found = memberWhenListed(store, 'kelly', 1000);
  store.set([{ id: 'pam' }]);
  store.set([{ id: 'pam' }, { id: 'kelly', name: 'Kelly' }]);
  assert.deepEqual(await found, { id: 'kelly', name: 'Kelly' });
  assert.equal(store.listeners.size, 0, 'stops listening once found');
});

test('a member who never comes back fails after the wait', async () => {
  const store = fakeStore([]);
  assert.equal(await memberWhenListed(store, 'kelly', 20), undefined);
  assert.equal(store.listeners.size, 0);
  assert.equal(MEMBER_WAIT_MS, 30_000);
});

test('the update card waits for its member before working out the change', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '..', 'src/renderer/src/components/WorkStyleUpdateCards.tsx'), 'utf8');
  assert.match(src, /const agent = await memberWhenListed\(useStore, offer\.agentId\);\s*if \(!agent\) return \{ kind: 'error', reason: 'failed' \};/);
  assert.doesNotMatch(src, /const agent = useStore\.getState\(\)\.agents\.find\(\(a\) => a\.id === offer\.agentId\);\s*if \(!agent\)/);
});
