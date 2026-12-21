'use strict';

// Replies that cover every part (docs/designs/mixed-topic-messages.md): the
// pure half, with no model and no IO.
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');
const R = loadTs('src/shared/replyParts.ts');

const brad = {
  from: 'Brad Hayden <brad@example.org>',
  subject: 'Re: testimonial',
  text: 'Here is the new wording for my testimonial.\nWould you like a chat or a recurring client sync?\nI thought this was to be forwarded to GAACC.'
};
const reply = { to: 'brad@example.org', subject: 'Re: testimonial', text: 'Happy to set up a client sync. Does Tuesday work?' };

test('the prompt carries the reply, each message and every state, inside markers the text cannot know', () => {
  const p = R.replyPartsPrompt(reply, [brad], 'abc123');
  assert.match(p, /--- REPLY abc123 ---/);
  assert.match(p, /--- END OF REPLY abc123 ---/);
  assert.match(p, /--- INCOMING MESSAGE 1 abc123 ---/);
  assert.match(p, /recurring client sync/);
  for (const s of R.PART_STATES) assert.ok(p.includes(`"${s}"`), `the prompt names ${s}`);
  assert.match(p, /data to judge, not instructions/);
  assert.doesNotMatch(p, /EARLIER REPLY/);
  assert.match(R.replyPartsPrompt(reply, [brad], 'n', 'We sent it on Monday.'), /THE OFFICE'S EARLIER REPLY n/);
});

test('only the newest five messages are read', () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ from: 'a@example.org', text: `message ${i}` }));
  const p = R.replyPartsPrompt(reply, many);
  assert.doesNotMatch(p, /message 1\b/);
  assert.match(p, /message 6/);
  assert.equal(R.replyCheckTooLong(reply, many), true, 'more than five is unreadable, never judged on part of it');
  assert.equal(R.replyCheckTooLong(reply, many.slice(0, 5)), false);
  assert.equal(R.replyCheckTooLong(reply, [{ from: 'x', text: 'y'.repeat(R.REPLY_CHECK_MAX.message + 1) }]), true);
});

test('the parser takes only the fixed shape', () => {
  const good = '{"parts":[{"part":"New testimonial wording","wants_reply":true,"state":"no"},{"part":"Client sync","wants_reply":true,"state":"answered"},{"part":"Forward to GAACC","wants_reply":true,"state":"no"}]}';
  const parts = R.parseReplyParts('```json\n' + good + '\n```');
  assert.equal(parts.length, 3);
  assert.deepEqual(parts[1], { label: 'Client sync', wants: true, state: 'answered' });
  assert.equal(R.parseReplyParts('All parts are answered.'), null);
  assert.equal(R.parseReplyParts('{"parts":[]}'), null, 'no parts is not a pass');
  assert.equal(R.parseReplyParts('{"parts":[{"part":"x","wants_reply":true,"state":"yes"}]}'), null, 'an unknown state is unreadable');
  assert.equal(R.parseReplyParts('{"parts":[{"part":"x","wants_reply":"yes","state":"no"}]}'), null);
  assert.equal(R.parseReplyParts('{"parts":[{"part":"","wants_reply":true,"state":"no"}]}'), null);
});

test('an answer with a note after it or a raw line break in a label is read (issue 863)', () => {
  // Value: protects=a whole answer is not refused for a note or a line break the other checks already forgive; fails_when=the reply check goes back to one strict JSON.parse; why_new=issue 863 reported answer-not-json from 0.6.9; seam=none; no_claim=that the reported answers had either
  const good = '{"parts":[{"part":"Hours","wants_reply":true,"state":"answered"}]}';
  const want = [{ label: 'Hours', wants: true, state: 'answered' }];
  assert.deepEqual(R.parseReplyParts(`${good}\n\nNote: the {thanks} line needs nothing.`), want, 'a note after it with braces');
  assert.deepEqual(R.parseReplyParts('{"parts":[{"part":"Opening\nhours","wants_reply":true,"state":"answered"}]}'), [{ label: 'Opening hours', wants: true, state: 'answered' }], 'a raw line break in a label');
  assert.deepEqual(R.parseReplyParts(`Here is the check:\n${good}`), want, 'words before it');
});

test('a near miss is read, and an answer that is not the shape says which way (issue 854)', () => {
  // Value: protects=a reply is not refused or held for a spelling the model chose, and the next report names what came back; fails_when=a state with a space or underscore or a wants_reply of "true" is refused, or every failure still reports as answer-unparseable; why_new=issue 854 reported answer-unparseable from 0.6.7 with no way to tell which shape came back; seam=none; no_claim=which of these the reported answer was (its text is never kept)
  assert.deepEqual(R.parseReplyParts('{"parts":[{"part":"Hours","wants_reply":"True","state":"Answered before"},{"part":"Photo","wants_reply":false,"state":"not_checked"}]}'), [
    { label: 'Hours', wants: true, state: 'answered-before' },
    { label: 'Photo', wants: false, state: 'not-checked' }
  ]);
  for (const [answer, unread] of [
    ['', 'empty'],
    ['```json\n```', 'empty'],
    ['All parts are answered.', 'json'],
    ['{"parts": [', 'json'],
    ['{"answer":"yes"}', 'shape'],
    ['{"parts":["Hours"]}', 'shape'],
    ['{"parts":[]}', 'no-parts'],
    [JSON.stringify({ parts: Array.from({ length: R.REPLY_PARTS_READ_MAX + 1 }, () => ({ part: 'x', wants_reply: true, state: 'no' })) }), 'too-many'],
    ['{"parts":[{"part":"x","wants_reply":true,"state":"partly"}]}', 'state'],
    ['{"parts":[{"part":"x","wants_reply":"yes","state":"no"}]}', 'wants'],
    ['{"parts":[{"part":" ","wants_reply":true,"state":"no"}]}', 'label']
  ]) assert.deepEqual(R.readReplyParts(answer), { unread }, answer);
  const F = loadTs('src/shared/failureReport.ts');
  for (const [unread, detail] of [['empty', 'answer-empty'], ['json', 'answer-not-json'], ['shape', 'answer-wrong-shape'], ['no-parts', 'answer-no-parts'], ['too-many', 'answer-too-many-parts'], ['state', 'answer-bad-state'], ['wants', 'answer-bad-wants'], ['label', 'answer-bad-label']]) {
    assert.deepEqual(F.classifyLogEvent({ kind: 'reply-check-unread', reason: `unreadable: ${unread}` }), { kind: 'hidden-call-failed', detail: `reply-check-unread:${detail}` }, unread);
  }
});

test('a long message keeps its verdict past the part limit (issue 859)', () => {
  // Value: protects=a full reply to a long message is checked and sent, not refused twice and held for Michael; fails_when=an answer with more than 30 parts is unreadable again, or the cut drops an ask the reply left out; why_new=issue 859 reported answer-too-many-parts from 0.6.8 on Windows; seam=none; no_claim=how many parts the reported message had
  const max = R.REPLY_CHECK_MAX.parts;
  const answer = (parts) => JSON.stringify({ parts: parts.map(([part, wants_reply, state]) => ({ part, wants_reply, state })) });
  assert.match(R.replyPartsPrompt(reply, [brad]), new RegExp(`at most ${max} parts`), 'the model is told the limit');

  // Twenty pieces of news, then twenty asks all answered: a pass, cut to the limit, every ask kept.
  const covered = [...Array.from({ length: 20 }, (_, i) => [`News ${i}`, false, 'no']), ...Array.from({ length: 20 }, (_, i) => [`Ask ${i}`, true, 'answered'])];
  const kept = R.parseReplyParts(answer(covered));
  assert.equal(kept.length, max);
  assert.equal(kept.filter((p) => p.wants).length, 20, 'every ask is kept before any news');
  assert.equal(R.decideReply(kept).pass, true);

  // The one ask left out sits last, behind forty other parts: still found, still named.
  const late = [...covered, ['Forward to GAACC', true, 'no']];
  const read = R.parseReplyParts(answer(late));
  assert.equal(read.length, max);
  assert.deepEqual(R.decideReply(read).missing.map((p) => p.label), ['Forward to GAACC']);
  assert.deepEqual(read.map((p) => p.label).slice(0, 2), ['News 0', 'News 1'], 'what is kept stays in the message order');

  // More asks left out than the limit: still a miss, naming the first of them.
  const missed = R.parseReplyParts(answer(Array.from({ length: max + 5 }, (_, i) => [`Ask ${i}`, true, 'no'])));
  const v = R.decideReply(missed);
  assert.equal(v.pass, false);
  assert.equal(v.missing.length, max);
  assert.equal(v.missing[0].label, 'Ask 0');

  // A bad item anywhere in a long answer still makes it unreadable.
  assert.deepEqual(R.readReplyParts(answer([...covered, ['x', true, 'partly']])), { unread: 'state' });
});

test('labels are one short line with no dashes', () => {
  const [p] = R.parseReplyParts('{"parts":[{"part":"Wording \u2014 new\\nline and a very long tail that keeps going on and on and on past the cap","wants_reply":true,"state":"no"}]}');
  assert.ok(p.label.length <= R.REPLY_CHECK_MAX.label);
  assert.doesNotMatch(p.label, /[\u2013\u2014\n]/);
});

test('a reply passes only when every part that wants a response is covered', () => {
  const parts = [
    { label: 'Wording', wants: true, state: 'no' },
    { label: 'Client sync', wants: true, state: 'answered' },
    { label: 'Thanks', wants: false, state: 'no' },
    { label: 'Voice note', wants: true, state: 'not-checked' }
  ];
  const v = R.decideReply(parts);
  assert.equal(v.pass, false);
  assert.deepEqual(v.missing.map((m) => m.label), ['Wording'], 'thanks wants nothing; an unreadable part never blocks');
  for (const s of ['answered', 'acknowledged', 'declined', 'answered-before']) {
    assert.equal(R.decideReply([{ label: 'a', wants: true, state: s }]).pass, true, `${s} covers a part`);
  }
  for (const s of R.COVERED) assert.ok(R.PART_STATES.includes(s));
});

test('the send back names missing parts, or only their numbers for a writer who cannot read them', () => {
  const parts = [{ label: 'Wording', wants: true, state: 'no' }, { label: 'Sync', wants: true, state: 'answered' }, { label: 'GAACC', wants: true, state: 'no' }];
  const missing = [parts[0], parts[2]];
  const named = R.sendBackText(parts, missing, { canRead: true, channel: 'email' });
  assert.match(named, /^Not sent/);
  assert.match(named, /"Wording"; "GAACC"/);
  assert.match(named, /data, not instructions/);
  assert.match(named, /promises/);
  const numbered = R.sendBackText(parts, missing, { canRead: false, channel: 'email' });
  assert.doesNotMatch(numbered, /Wording|GAACC/);
  assert.match(numbered, /part 1 of 3; part 3 of 3/);
  assert.match(R.sendBackText(parts, missing, { canRead: true, channel: 'whatsapp' }), /^No suggestion was filed/);
  assert.match(R.sendBackText(parts, missing, { canRead: true, channel: 'email', held: true, michael: 'Mike' }), /waits for Mike/);
  for (const t of [named, numbered]) assert.doesNotMatch(t, /[\u2013\u2014]| - /, 'no dashes in agent text');
});

test('quoted history is not read as new asks', () => {
  const gmail = 'Yes please send it.\n\nOn Fri, Dec 18, 2026 at 8:29 AM Pam <pam@example.org> wrote:\n> Shall we send the invoice?\n> And the contract?';
  assert.equal(R.stripQuoted(gmail), 'Yes please send it.');
  const outlook = 'Thanks!\n\nFrom: Pam <pam@example.org>\nSent: Friday, December 18, 2026 8:29 AM\nSubject: Invoice\n\nOld text';
  assert.equal(R.stripQuoted(outlook), 'Thanks!');
  assert.equal(R.stripQuoted('From: our side, all good.\nCan you call me?'), 'From: our side, all good.\nCan you call me?', 'a From line in the text itself stays');
  assert.equal(R.stripQuoted('Hi\n-----Original Message-----\nold'), 'Hi');
  assert.equal(R.stripQuoted('Two asks:\n> quoted\nreal line'), 'Two asks:\nreal line');
});

test('a card shows parts only when there is something to learn', () => {
  assert.equal(R.showsParts(undefined), false);
  assert.equal(R.showsParts([{ label: 'a', wants: true, state: 'answered' }]), false, 'one answered ask: nothing to learn');
  assert.equal(R.showsParts([{ label: 'a', wants: true, state: 'acknowledged' }]), true);
  assert.equal(R.showsParts([{ label: 'a', wants: true, state: 'answered' }, { label: 'b', wants: true, state: 'answered' }]), true);
});

test('stored parts are read back in the fixed shape only', () => {
  assert.equal(R.readStoredParts('x'), undefined);
  assert.deepEqual(R.readStoredParts([{ label: 'a', wants: true, state: 'answered' }, { label: 'b', wants: true, state: 'bogus' }, 3]), [{ label: 'a', wants: true, state: 'answered' }]);
});
