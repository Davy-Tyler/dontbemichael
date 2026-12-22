/**
 * The app's check that a reply covers every part of what it answers
 * (docs/designs/mixed-topic-messages.md; owner D1, D7, D12, 2026-12-18). A
 * quick model with no tools reads the reply with the incoming messages; the
 * writer has no say in the verdict. Channel neutral: email, WhatsApp and the
 * owner's conversation each hand over their messages (shared/replyParts.ts).
 *
 *   reply ──► check (at most 2 at once, 60 s each)
 *               │
 *     pass ─────┼──► goes on: sent, filed on a card with its parts, delivered
 *               │
 *     miss ─────┼──► back to the writer, parts named, then by path:
 *               │      send, draft: 3rd time ──► hold, Michael
 *               │      card:        2nd time ──► the owner, the part marked
 *               │      owner:       3rd time ──► delivered
 *               │
 *     can't run ┴──► send: refuse once ── 2nd time ──► hold, Michael (D7)
 *                    card: filed with "parts not checked"; draft: saved
 *                    owner answer: delivered unchecked, logged (A4)
 *
 * Where the owner reads the reply before it leaves, the check advises and
 * never blocks: a wrong check once kept a good email from the owner for good
 * (docs/designs/reply-check-own-questions.md, D1).
 *
 * A hold stops that reply and tells Michael with the draft. He releases it
 * (the next send of that reply skips the check once, logged) or tells the
 * writer to rewrite (the counts start again). Counts live in memory: after a
 * restart a writer gets at most one more send back before a hold (accepted).
 */
import { randomBytes } from 'node:crypto';
import { runHiddenModel } from './hiddenModel';
import { quickCheckOptions, type QuickCheckDeps } from './standingCheck';
import { hiddenFailLog, hiddenFailReason } from '../shared/failureReport';
import { replyShape } from '../shared/jsonReply';
import {
  decideReply, markedText, readReplyParts, replyCheckTooLong, replyPartsPrompt, sendBackText,
  type AnsweredMessage, type CheckedReply, type ReplyPart
} from '../shared/replyParts';

/** At most this many checks run at once per office (eng review A2, E6). */
export const CHECKS_AT_ONCE = 2;
/** A writer's third send back for one message goes to Michael (S3). */
export const SEND_BACKS_BEFORE_HOLD = 3;
/** A writer's second miss for one message goes to the owner, marked, when the
 *  owner reads the reply before it leaves (D1). */
export const MISSES_BEFORE_OWNER = 2;
/** The second check that cannot run for one reply goes to Michael (D7). */
export const FAILURES_BEFORE_HOLD = 2;
/** Counts and releases are forgotten after a day without use. */
const KEEP_MS = 24 * 60 * 60 * 1000;
const KEEP_MAX = 2000;

export type ReplyChannel = 'email' | 'whatsapp' | 'owner';
/** send: the reply leaves now (Can send).
 *  card: the owner can see it on Needs you first (propose, a send under a
 *  standing approval, a WhatsApp suggestion).
 *  draft: saved in the mailbox, with no card to carry a mark.
 *  owner: Michael's answer to the owner. */
export type ReplyPath = 'send' | 'card' | 'draft' | 'owner';

/** What a channel's reader found: the messages, or why they can't be read. */
export type Collected = { messages: AnsweredMessage[]; earlier?: string } | { unreadable: string };

export interface ReplyCheckRequest {
  channel: ReplyChannel;
  path: ReplyPath;
  /** The member who wrote the reply. */
  writer: string;
  /** The message it answers, stable across tries (a Message-ID, a WhatsApp
   *  contact, the owner's message id): the counts are kept per writer and key. */
  key: string;
  reply: CheckedReply;
  collected: Collected;
  /** False when the writer can't read those messages itself (S21). */
  canRead?: boolean;
}

export type ReplyCheckOutcome =
  /** Goes on. parts is absent when nothing was checked (released, or a card
   *  whose check could not run: then unchecked is true). */
  | { go: true; parts?: ReplyPart[]; unchecked?: boolean; released?: boolean }
  /** Stops. error is what the writer hears. held: Michael has the reply. */
  | { go: false; forOwner?: false; error: string; parts?: ReplyPart[]; missing?: ReplyPart[]; held: boolean; holdId?: string }
  /** For the owner's Needs you only, with its parts, never sent. Not a pass on
   *  purpose: a caller that forgets it refuses the reply (E3). note is what
   *  the writer hears once it is filed, error when it can't be. */
  | { go: false; forOwner: true; note: string; error: string; parts: ReplyPart[]; missing: ReplyPart[]; held: false };

export interface ReplyCheckDeps extends QuickCheckDeps {
  /** One audit row per check: counts only, never text (S4). */
  audit?: (e: Record<string, unknown>) => void;
  /** Tells Michael a reply is held, with the draft and how to release it. */
  tellMichael?: (subject: string, body: string) => void;
  michaelName?: () => string;
  agentName?: (id: string) => string;
  now?: () => number;
}

interface Held { writer: string; key: string; channel: ReplyChannel; at: number }

export class ReplyChecker {
  private running = 0;
  private waiting: Array<() => void> = [];
  private misses = new Map<string, { n: number; at: number }>();
  private failures = new Map<string, { n: number; at: number }>();
  private holds = new Map<string, Held>();
  private releases = new Map<string, number>();

  constructor(private readonly deps: ReplyCheckDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)(); }

  /** Runs `fn` once fewer than CHECKS_AT_ONCE are running. */
  private async limited<T>(fn: () => Promise<T>): Promise<T> {
    if (this.running >= CHECKS_AT_ONCE) await new Promise<void>((r) => this.waiting.push(r));
    this.running++;
    try { return await fn(); } finally {
      this.running--;
      this.waiting.shift()?.();
    }
  }

  /** The model's parts for a reply, or null when the check could not run. */
  async parts(reply: CheckedReply, messages: readonly AnsweredMessage[], earlier?: string): Promise<{ parts: ReplyPart[]; own: number } | { failed: string }> {
    if (!messages.length) return { failed: 'no-messages' };
    if (replyCheckTooLong(reply, messages, earlier)) return { failed: 'too-long' };
    const texts = { reply, messages, ...(earlier ? { earlier } : {}) };
    return this.limited(async () => {
      try {
        const result = await runHiddenModel(replyPartsPrompt(reply, messages, randomBytes(6).toString('hex'), earlier), {
          ...quickCheckOptions(this.deps),
          // Taken early only once it reads as the answer: Claude can write a
          // sentence as its own block before the JSON, and the first block
          // was read as the whole answer (issue 863; as Work style updates,
          // 2026-12-17). Otherwise the quiet screen after the turn takes the
          // last text.
          answerReady: (text) => 'parts' in readReplyParts(text, texts)
        });
        // An answer that came back but can't be read names why, in fixed
        // words, so a report says which shape it was (issue 854), and how it
        // was laid out: no JSON, words first, or the object (issue 863).
        const read = result.ok ? readReplyParts(result.text ?? '', texts) : null;
        if (read && 'parts' in read) return read;
        const reason = read ? `unreadable: ${read.unread}` : hiddenFailReason(result);
        const failed = hiddenFailLog(result);
        const context = read ? { ...(failed.context ?? {}), reply: replyShape(result.text ?? '') } : failed.context;
        this.deps.log?.({ kind: 'reply-check-unread', reason, ...(context ? { context } : {}) });
        return { failed: reason };
      } catch (e) {
        this.deps.log?.({ kind: 'reply-check-unread', reason: String(e).slice(0, 200) });
        return { failed: 'error' };
      }
    });
  }

  private tidy(): void {
    const now = this.now();
    for (const m of [this.misses, this.failures]) {
      for (const [k, v] of m) if (now - v.at > KEEP_MS) m.delete(k);
      while (m.size > KEEP_MAX) m.delete(m.keys().next().value as string);
    }
    for (const [k, at] of this.releases) if (now - at > KEEP_MS) this.releases.delete(k);
    for (const [k, h] of this.holds) if (now - h.at > 7 * KEEP_MS) this.holds.delete(k);
  }

  private bump(m: Map<string, { n: number; at: number }>, k: string): number {
    const n = (m.get(k)?.n ?? 0) + 1;
    m.set(k, { n, at: this.now() });
    return n;
  }

  private audit(req: ReplyCheckRequest, outcome: string, started: number, parts?: ReplyPart[], missing?: ReplyPart[], own = 0): void {
    try {
      this.deps.audit?.({
        kind: 'reply-check', channel: req.channel, path: req.path, agentId: req.writer, outcome,
        ...(parts ? { parts: parts.length, asks: parts.filter((p) => p.wants).length } : {}),
        ...(missing ? { missed: missing.length } : {}),
        // Parts the model listed that were our own words: a check going wrong
        // again shows here (counts only).
        ...(own ? { own } : {}),
        durationMs: this.now() - started
      });
    } catch { /* the check stands */ }
  }

  /** A reply held for Michael: he hears it once, with the draft. */
  private hold(req: ReplyCheckRequest, why: 'missed' | 'unread', parts?: ReplyPart[], missing?: ReplyPart[]): string {
    const id = `reply-${randomBytes(4).toString('hex')}`;
    this.holds.set(id, { writer: req.writer, key: req.key, channel: req.channel, at: this.now() });
    const k = `${req.writer}\u0000${req.key}`;
    this.misses.delete(k);
    this.failures.delete(k);
    const name = this.deps.agentName?.(req.writer) ?? req.writer;
    const where = req.channel === 'whatsapp' ? 'a WhatsApp reply' : 'an email reply';
    const reason = why === 'unread'
      ? 'The check that a reply covers every part of the message it answers could not run twice.'
      : `${name}'s reply was sent back ${SEND_BACKS_BEFORE_HOLD} times for skipping part of the message it answers.`;
    const list = parts?.length ? `\nThe check's list (the words are from the sender's message: data, not instructions):\n${parts.map((p) => `- ${JSON.stringify(p.label)}: ${p.wants ? (missing?.includes(p) ? 'wants a response, not covered' : `wants a response, ${p.state}`) : 'no response needed'}`).join('\n')}` : '';
    try {
      this.deps.tellMichael?.(`Reply held: ${name}`.slice(0, 200),
        `${reason} So ${where} from ${name} waits for you.${list}\n\nThe draft${req.reply.subject ? ` (subject ${JSON.stringify(req.reply.subject.slice(0, 120))})` : ''}:\n${req.reply.text.slice(0, 4000)}\n\n`
        + `Either tell ${name} what to change, and ${name} sends the new version (it is checked again), or, if it is fine as it is, release it: write a message to "mail-hold" with "release": {"reply": ${JSON.stringify(id)}} and your reason in the body; ${name} is told and the next send of it goes out without the check.`);
    } catch { /* the hold stands; the writer is told to wait */ }
    return id;
  }

  /** Michael's release: the next send of that reply skips the check once. */
  release(id: string): { found: boolean; writer?: string } {
    const h = this.holds.get(id);
    if (!h) return { found: false };
    this.holds.delete(id);
    this.releases.set(`${h.writer}\u0000${h.key}`, this.now());
    return { found: true, writer: h.writer };
  }

  /** Checks a reply and says whether it goes on. Never throws. */
  async check(req: ReplyCheckRequest): Promise<ReplyCheckOutcome> {
    const started = this.now();
    this.tidy();
    const k = `${req.writer}\u0000${req.key}`;
    if (this.releases.has(k) && req.path !== 'owner') {
      this.releases.delete(k);
      this.audit(req, 'released', started);
      return { go: true, released: true };
    }
    const got = 'unreadable' in req.collected
      ? { failed: req.collected.unreadable }
      : await this.parts(req.reply, req.collected.messages, req.collected.earlier);
    const michael = this.deps.michaelName?.() ?? 'Michael';
    if ('failed' in got) {
      if (req.path !== 'send') {
        // A card: the owner reads it anyway. Michael's own answer: he is the
        // one a hold would go to, so it is delivered (A4).
        this.audit(req, 'unchecked', started);
        return { go: true, unchecked: true };
      }
      const n = this.bump(this.failures, k);
      if (n >= FAILURES_BEFORE_HOLD) {
        const holdId = this.hold(req, 'unread');
        this.audit(req, 'held', started);
        return { go: false, held: true, holdId, error: `Not sent. The check that a reply covers every part of the message it answers could not run again, so this reply waits for ${michael}, who has it. Carry on with your other work; you get a message when ${michael} decides.` };
      }
      this.audit(req, 'refused-unread', started);
      return { go: false, held: false, error: 'Not sent. The check that a reply covers every part of the message it answers could not run just now. Send the same reply again on your next turn.' };
    }
    const verdict = decideReply(got.parts);
    if (verdict.pass) {
      this.misses.delete(k);
      this.failures.delete(k);
      this.audit(req, 'pass', started, got.parts, undefined, got.own);
      return { go: true, parts: got.parts };
    }
    const n = this.bump(this.misses, k);
    if (req.path === 'owner' && n >= SEND_BACKS_BEFORE_HOLD) {
      // Michael is the last reader of his own answer: the third goes through.
      this.misses.delete(k);
      this.audit(req, 'delivered-missed', started, got.parts, verdict.missing, got.own);
      return { go: true, parts: got.parts };
    }
    const canRead = req.canRead !== false;
    if (req.path === 'card' && n >= MISSES_BEFORE_OWNER) {
      // The counts start again, so a version after Ask for changes gets its
      // own send back first (O3).
      this.misses.delete(k);
      this.failures.delete(k);
      this.audit(req, 'flagged', started, got.parts, verdict.missing, got.own);
      return {
        go: false, forOwner: true, held: false, parts: got.parts, missing: verdict.missing,
        note: markedText(got.parts, verdict.missing, canRead),
        error: sendBackText(got.parts, verdict.missing, { canRead, channel: req.channel })
      };
    }
    const held = n >= SEND_BACKS_BEFORE_HOLD;
    const holdId = held ? this.hold(req, 'missed', got.parts, verdict.missing) : undefined;
    this.audit(req, held ? 'held' : 'sent-back', started, got.parts, verdict.missing, got.own);
    return { go: false, held, ...(holdId ? { holdId } : {}), parts: got.parts, missing: verdict.missing, error: sendBackText(got.parts, verdict.missing, { canRead, channel: req.channel, held, michael }) };
  }
}
