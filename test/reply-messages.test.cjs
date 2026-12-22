'use strict';

// The email reader for the reply parts check (MailService.replyMessages,
// docs/designs/mixed-topic-messages.md S14, S22, eng E2): which incoming
// messages a reply answers, back to the office's own last reply.
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');
const { MailService } = loadTs('src/main/mail.ts');

const server = { host: 'h', port: 993, secure: true };
const OWN = 'ops@business.example';

function msg({ id, from = 'Brad <brad@client.example>', refs = [], body, date = 'Mon, 14 Dec 2026 09:00:00 +0000', subject = 'Re: testimonial', extra = '' }) {
  return Buffer.from(`From: ${from}\r\nTo: ${OWN}\r\nSubject: ${subject}\r\nMessage-ID: ${id}\r\n${refs.length ? `References: ${refs.join(' ')}\r\nIn-Reply-To: ${refs.at(-1)}\r\n` : ''}Date: ${date}\r\n${extra}Content-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n`);
}

/** folders: { INBOX: [{ uid, src }], Sent: [...], Archive: [...] } */
function fake(folders, { extra = [], fail } = {}) {
  const config = { mailboxes: [{ id: 'ops', address: OWN, provider: 'other', imap: server, smtp: server, status: 'connected', createdAt: 1, updatedAt: 1 }, ...extra.map((address, i) => ({ id: `b${i}`, address, provider: 'other', imap: server, smtp: server, status: 'connected', createdAt: 1, updatedAt: 1 }))] };
  const list = [{ path: 'INBOX' }, { path: 'Archive', specialUse: '\\Archive' }, { path: 'Sent', specialUse: '\\Sent' }];
  const parsedHeader = (src, name) => {
    const m = new RegExp(`^${name}: (.*)$`, 'mi').exec(src.toString());
    return m ? m[1].trim() : '';
  };
  const deps = {
    getConfig: () => config, getPassword: () => 'pw', markStatus: () => {},
    createImap: () => {
      let current = null;
      return {
        async connect() {}, async logout() {}, close() {},
        async list() { return list; },
        async getMailboxLock(p) { current = p; return { release() {} }; },
        async search(q) {
          if (fail) throw fail;
          const box = folders[current] ?? [];
          // FROM and SUBJECT match part of the header, as IMAP does.
          const fromOk = (m, f) => parsedHeader(m.src, 'From').toLowerCase().includes(f.toLowerCase());
          if (q.subject !== undefined) {
            return box.filter((m) => parsedHeader(m.src, 'Subject').toLowerCase().includes(q.subject.toLowerCase())
              && (q.from ? fromOk(m, q.from) : q.or ? q.or.some((o) => fromOk(m, o.from)) : true)).map((m) => m.uid);
          }
          if (q.header?.['message-id']) return box.filter((m) => parsedHeader(m.src, 'Message-ID') === q.header['message-id']).map((m) => m.uid);
          if (q.header?.references) return box.filter((m) => parsedHeader(m.src, 'References').includes(q.header.references)).map((m) => m.uid);
          return [];
        },
        async fetchOne(uid, q) {
          const m = (folders[current] ?? []).find((x) => String(x.uid) === String(uid));
          if (!m) return false;
          if (q.source) return { uid, source: m.src, flags: new Set() };
          if (q.headers) return { uid, headers: Buffer.from(q.headers.map((h) => { const name = h.replace(/(^|-)([a-z])/g, (x) => x.toUpperCase()).replace('Message-Id', 'Message-ID'); const v = parsedHeader(m.src, name); return v ? `${name}: ${v}\r\n` : ''; }).join('')) };
          return { uid, size: m.src.length };
        },
        fetch() { throw new Error('not used'); }
      };
    }
  };
  return new MailService(deps);
}

test('the messages back to the office\'s last reply, oldest first, with that reply as earlier', async () => {
  const office = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, refs: ['<b0@client.example>'], body: 'We sent the testimonial page.' });
  const b1 = msg({ id: '<b1@client.example>', refs: ['<b0@client.example>', '<o1@business.example>'], body: 'Here is the new wording.' });
  const b2 = msg({ id: '<b2@client.example>', refs: ['<b0@client.example>', '<o1@business.example>', '<b1@client.example>'], body: 'Also, a client sync?\n\nOn Mon, Dec 14, 2026 at 9:00 AM Brad <brad@client.example> wrote:\n> Here is the new wording.', date: 'Mon, 14 Dec 2026 10:00:00 +0000' });
  const svc = fake({ INBOX: [{ uid: 2, src: b1 }, { uid: 3, src: b2 }], Sent: [{ uid: 9, src: office }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: '3' } });
  assert.deepEqual(got.messages.map((m) => m.text), ['Here is the new wording.', 'Also, a client sync?'], 'quoted history stripped');
  assert.equal(got.earlier, 'We sent the testimonial page.');
  assert.equal(got.key, '<b2@client.example>');
});

test('a later email from the sender that references the one answered is included', async () => {
  const b1 = msg({ id: '<b1@client.example>', body: 'Wording attached.' });
  const b2 = msg({ id: '<b2@client.example>', refs: ['<b1@client.example>'], body: 'And forward it to GAACC please.', date: 'Mon, 14 Dec 2026 11:00:00 +0000' });
  const svc = fake({ INBOX: [{ uid: 1, src: b1 }, { uid: 2, src: b2 }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: '1' } });
  assert.deepEqual(got.messages.map((m) => m.text), ['Wording attached.', 'And forward it to GAACC please.']);
});

test('by Message-ID (answers or a Send only thread) reads the same way', async () => {
  const b1 = msg({ id: '<b1@client.example>', body: 'Two things: wording and a sync.' });
  const svc = fake({ Archive: [{ uid: 5, src: b1 }] });
  const got = await svc.replyMessages('ops', { messageId: '<b1@client.example>' });
  assert.equal(got.messages.length, 1);
  assert.match(got.messages[0].from, /Brad/);
});

test('a follow up to the office\'s own email has nothing incoming', async () => {
  const office = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, body: 'Checking in.' });
  const svc = fake({ Sent: [{ uid: 4, src: office }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: 'sent:4' } });
  assert.deepEqual(got.messages, []);
});

test('unreadable: not found, or more than five messages', async () => {
  const svc = fake({ INBOX: [] });
  assert.deepEqual(await svc.replyMessages('ops', { messageId: '<gone@x>' }), { unreadable: 'not-found' });
  const refs = Array.from({ length: 6 }, (_, i) => `<b${i}@client.example>`);
  const inbox = refs.map((id, i) => ({ uid: i + 1, src: msg({ id, refs: refs.slice(0, i), body: `ask ${i}` }) }));
  const many = fake({ INBOX: inbox });
  assert.deepEqual(await many.replyMessages('ops', { ref: { mailbox: 'ops', id: '6' } }), { unreadable: 'too-many' });
});

// ── The last email finder (docs/designs/reply-card-last-email.md) ─────────
// Kelly's card to Rob: the office wrote twice after Rob, and the first of
// those went out with no References, so the thread no longer reaches him.

const ROB = 'Rob <rob@client.example>';
const people = { people: ['rob@client.example'], subject: 'Re: Spring tours' };

test('finder: back through the thread to their newest email, with ours after it', async () => {
  // Value: protects=the card links Rob's last email, not our own follow up (owner, 2026-12-18); fails_when=the walk stops at our email or ours is dropped; why_new=new finder; seam=none; no_claim=real IMAP (fake client)
  const rob = msg({ id: '<r1@client.example>', from: ROB, subject: 'Spring tours', body: 'Can you do April?', date: 'Tue, 08 Dec 2026 09:00:00 +0000' });
  const o1 = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, refs: ['<r1@client.example>'], body: 'Yes, April works.', date: 'Tue, 08 Dec 2026 13:00:00 +0000' });
  const o2 = msg({ id: '<o2@business.example>', from: `Ops <${OWN}>`, refs: ['<r1@client.example>', '<o1@business.example>'], body: 'Checking in.', date: 'Tue, 15 Dec 2026 09:00:00 +0000' });
  const svc = fake({ Archive: [{ uid: 1, src: rob }], Sent: [{ uid: 2, src: o1 }, { uid: 3, src: o2 }] });
  const got = await svc.lastFromThem('ops', { messageId: '<o2@business.example>' }, people);
  assert.equal(got.theirs.messageId, '<r1@client.example>');
  assert.equal(got.theirs.label, 'Rob, 8 Dec');
  assert.equal(got.theirs.mailbox, 'ops');
  assert.equal(got.ours.messageId, '<o2@business.example>', 'our newest, the 15 Dec follow up');
});

test('finder: they wrote again since, in the archive; then only theirs', async () => {
  // Value: protects=a newer customer email is found even after it was archived (eng E1); fails_when=only the inbox is searched or the older email wins; why_new=new; seam=none; no_claim=Gmail All Mail search
  const rob = msg({ id: '<r1@client.example>', from: ROB, subject: 'Spring tours', body: 'April?', date: 'Tue, 08 Dec 2026 09:00:00 +0000' });
  const o1 = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, refs: ['<r1@client.example>'], body: 'Yes.', date: 'Tue, 08 Dec 2026 13:00:00 +0000' });
  const rob2 = msg({ id: '<r2@client.example>', from: ROB, refs: ['<r1@client.example>', '<o1@business.example>'], subject: 'Re: Spring tours', body: 'And May?', date: 'Wed, 16 Dec 2026 09:00:00 +0000' });
  const svc = fake({ Archive: [{ uid: 1, src: rob }, { uid: 7, src: rob2 }], Sent: [{ uid: 2, src: o1 }] });
  const got = await svc.lastFromThem('ops', { messageId: '<o1@business.example>' }, people);
  assert.equal(got.theirs.messageId, '<r2@client.example>');
  assert.equal(got.ours, undefined, 'ours is older than theirs');
});

test('finder: a broken thread finds them by sender and subject, in the archive', async () => {
  // Value: protects=Kelly's case, where our 8 Dec reply kept no References; fails_when=no subject fallback, prefixes kept, another sender or subject matched; why_new=new; seam=none; no_claim=IMAP SUBJECT matching on real servers
  const rob = msg({ id: '<r1@client.example>', from: ROB, subject: 'Spring tours', body: 'April?', date: 'Tue, 08 Dec 2026 09:00:00 +0000' });
  const other = msg({ id: '<x1@other.example>', from: 'Ann <ann@other.example>', subject: 'Re: Spring tours', body: 'Me too', date: 'Thu, 17 Dec 2026 09:00:00 +0000' });
  const unrelated = msg({ id: '<r0@client.example>', from: ROB, subject: 'Spring tours invoice', body: 'Invoice', date: 'Fri, 18 Dec 2026 09:00:00 +0000' });
  const o1 = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, subject: 'Re: Spring tours', body: 'Yes.', date: 'Tue, 08 Dec 2026 13:00:00 +0000' });
  const o2 = msg({ id: '<o2@business.example>', from: `Ops <${OWN}>`, refs: ['<o1@business.example>'], subject: 'Re: Spring tours', body: 'Checking in.', date: 'Tue, 15 Dec 2026 09:00:00 +0000' });
  const svc = fake({ INBOX: [{ uid: 9, src: other }], Archive: [{ uid: 1, src: rob }, { uid: 3, src: unrelated }], Sent: [{ uid: 2, src: o1 }, { uid: 4, src: o2 }] });
  const got = await svc.lastFromThem('ops', { messageId: '<o2@business.example>' }, { people: ['rob@client.example', OWN], subject: 'Re: Fwd: Spring tours' });
  assert.equal(got.theirs.messageId, '<r1@client.example>');
  assert.equal(got.ours.messageId, '<o2@business.example>');
  // Nobody from the reply's recipients wrote: found nothing, which is not a failure.
  assert.deepEqual(await svc.lastFromThem('ops', { messageId: '<o2@business.example>' }, { people: ['nobody@else.example'], subject: 'Re: Spring tours' }), {});
});

test('finder: a teammate\'s reply from another business mailbox is ours', async () => {
  // Value: protects=the card never shows our own email as theirs (eng E3); fails_when=only this mailbox's address counts as the office; why_new=new; seam=none
  const rob = msg({ id: '<r1@client.example>', from: ROB, subject: 'Spring tours', body: 'April?', date: 'Tue, 08 Dec 2026 09:00:00 +0000' });
  const pam = msg({ id: '<p1@business.example>', from: 'Pam <help@business.example>', refs: ['<r1@client.example>'], body: 'Yes.', date: 'Wed, 09 Dec 2026 09:00:00 +0000' });
  const svc = fake({ Archive: [{ uid: 1, src: rob }, { uid: 2, src: pam }] }, { extra: ['Help@Business.example'] });
  const got = await svc.lastFromThem('ops', { messageId: '<p1@business.example>' }, people);
  assert.equal(got.theirs.messageId, '<r1@client.example>');
  assert.equal(got.ours.messageId, '<p1@business.example>');
});

test('finder: misses give one reason word, never a partial answer', async () => {
  // Value: protects=a failed lookup leaves the card and check as before and is logged with a fixed word (M6); fails_when=an error escapes or a partial result is used; why_new=new; seam=none
  assert.deepEqual(await fake({}).lastFromThem('ops', { messageId: '<gone@x>' }, people), { unread: 'not-found' });
  assert.deepEqual(await fake({}, { fail: new Error('socket hang up') }).lastFromThem('ops', { messageId: '<a@x>' }, people), { unread: 'unreadable' });
  assert.deepEqual(await fake({ Sent: [{ uid: 1, src: msg({ id: '<o@business.example>', from: OWN, body: 'x' }) }] }).lastFromThem('ops', { messageId: '<o@business.example>' }, people, 0), { unread: 'timeout' });
  // Our own emails, longer than the reads allow, and nothing by subject.
  const ids = Array.from({ length: 9 }, (_, i) => `<o${i}@business.example>`);
  const sent = ids.map((id, i) => ({ uid: i + 1, src: msg({ id, from: OWN, refs: ids.slice(0, i), subject: 'Re: Spring tours', body: `${i}` }) }));
  assert.deepEqual(await fake({ Sent: sent }).lastFromThem('ops', { messageId: ids[8] }, people), { unread: 'too-many' });
});

test('the check reads from their last email, with our later email as the earlier reply', async () => {
  // Value: protects=F2: a follow up is checked against what the customer asked, and parts our later email answered are not asked again (eng E5); fails_when=earlierId is ignored or the walk back overrides it; why_new=replyMessages took the thread's email only; seam=none
  const rob = msg({ id: '<r1@client.example>', from: ROB, subject: 'Spring tours', body: 'April? And a quote?', date: 'Tue, 08 Dec 2026 09:00:00 +0000' });
  const o2 = msg({ id: '<o2@business.example>', from: `Ops <${OWN}>`, body: 'April works; quote soon.', date: 'Tue, 15 Dec 2026 09:00:00 +0000' });
  const svc = fake({ Archive: [{ uid: 1, src: rob }], Sent: [{ uid: 2, src: o2 }] });
  const got = await svc.replyMessages('ops', { messageId: '<r1@client.example>' }, { earlierId: '<o2@business.example>' });
  assert.deepEqual(got.messages.map((m) => m.text), ['April? And a quote?']);
  assert.equal(got.earlier, 'April works; quote soon.');
  // Regression: without earlierId it reads as before.
  assert.equal((await svc.replyMessages('ops', { messageId: '<r1@client.example>' })).earlier, undefined);
});
