/**
 * A member's held asks and the owner's Always allow rules
 * (docs/designs/member-asks-to-run.md, owner 2026-12-21). Kept by the app in
 * its data folder, never a folder agents can write, so what runs is what the
 * owner allowed. The GitHub held store's pattern: hold, decide, run once.
 */
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { expireHeld, pruneHeld } from '../shared/github';
import {
  allowedMessage, commandFolder, commandRules, commandText, declinedMessage, expiredMessage, keyText, rulesCover, saysText,
  type MemberAsk, type MemberAskRule
} from '../shared/memberAsks';

const NOTE_MAX = 2000;

export interface MemberAskDeps {
  path: string;
  /** A message to the member: the owner's answer (fromOwner) or the app's notice. */
  tell(agentId: string, msg: { act: 'inform' | 'request'; subject: string; body: string }, fromOwner: boolean): void;
  /** Needs you reads the list again. */
  changed(): void;
  /** A new card: the plain words check may fill its line. */
  filed?(ask: MemberAsk): void;
  /** The member-asked count (fixed words only). */
  count?(agentId: string, tool: string, outcome: 'asked' | 'allowed' | 'declined' | 'expired' | 'ruled'): void;
  now?: () => number;
}

/** What the hook does with one PermissionRequest. */
export type AskVerdict = { kind: 'allow'; why: 'once' | 'rule' } | { kind: 'held'; ask: MemberAsk; fresh: boolean };

export class MemberAskStore {
  private asks: MemberAsk[] = [];
  private rules: MemberAskRule[] = [];
  private loaded = false;
  constructor(private readonly deps: MemberAskDeps) {}

  private now(): number { return this.deps.now?.() ?? Date.now(); }

  private load(): void {
    if (this.loaded) return;
    try {
      const raw = JSON.parse(readFileSync(this.deps.path, 'utf8')) as { asks?: unknown; rules?: unknown };
      this.asks = Array.isArray(raw.asks) ? (raw.asks as MemberAsk[]).filter((a) => a && typeof a.id === 'string' && typeof a.key === 'string' && typeof a.agentId === 'string') : [];
      this.rules = Array.isArray(raw.rules) ? (raw.rules as MemberAskRule[]).filter((r) => r && typeof r.agentId === 'string' && typeof r.words === 'string') : [];
    } catch { this.asks = []; this.rules = []; }
    this.loaded = true;
  }

  /** Throws when the file can't be written: the hook then refuses (fail closed). */
  private save(): void {
    this.asks = pruneHeld(this.asks, this.now());
    const tmp = `${this.deps.path}.${randomBytes(3).toString('hex')}.tmp`;
    writeFileSync(tmp, JSON.stringify({ asks: this.asks, rules: this.rules }, null, 2), { mode: 0o600 });
    renameSync(tmp, this.deps.path);
  }

  private expire(): MemberAsk[] {
    const was = new Map(this.asks.map((a) => [a.id, a.state]));
    const ids = expireHeld(this.asks, this.now());
    const gone = this.asks.filter((a) => ids.includes(a.id));
    for (const a of gone) {
      try { this.deps.tell(a.agentId, expiredMessage(a, was.get(a.id) === 'approved'), false); } catch { /* the card still goes */ }
      this.deps.count?.(a.agentId, a.tool, 'expired');
    }
    return gone;
  }

  /** Expire old ones and tell their members (called on a timer). */
  sweep(): void {
    this.load();
    if (!this.expire().length) return;
    this.save();
    this.deps.changed();
  }

  /** The cards waiting for the owner. */
  waiting(): MemberAsk[] {
    this.load();
    if (this.expire().length) { try { this.save(); } catch { /* next sweep */ } }
    return this.asks.filter((a) => a.state === 'waiting').map((a) => ({ ...a }));
  }

  /** The kinds of command this member may always run (E1). */
  rulesOf(agentId: string): string[] {
    this.load();
    return this.rules.filter((r) => r.agentId === agentId).map((r) => r.words);
  }

  /**
   * The hook's step for one "may I?": run an allowed once call (spent at once,
   * as the event carries no tool_use_id), run a call the member's rules cover,
   * or hold it on a card (the same card when that exact call already waits).
   */
  answer(agentId: string, tool: string, input: unknown, cwd: string): AskVerdict {
    this.load();
    this.expire();
    const key = createHash('sha256').update(keyText(agentId, cwd, tool, input)).digest('hex');
    const mine = this.asks.filter((a) => a.agentId === agentId && a.key === key);
    const approved = mine.find((a) => a.state === 'approved');
    if (approved) {
      approved.state = 'used';
      approved.decided = this.now();
      this.save();
      return { kind: 'allow', why: 'once' };
    }
    const i = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
    const outside = tool === 'Bash' && i.dangerouslyDisableSandbox === true;
    const command = commandText(tool, input);
    if (tool === 'Bash' && !outside && rulesCover(this.rulesOf(agentId), command)) {
      this.deps.count?.(agentId, tool, 'ruled');
      return { kind: 'allow', why: 'rule' };
    }
    const waiting = mine.find((a) => a.state === 'waiting');
    if (waiting) return { kind: 'held', ask: { ...waiting }, fresh: false };
    const rules = tool === 'Bash' && !outside ? commandRules(command) ?? undefined : undefined;
    const ask: MemberAsk = {
      id: `ma-${this.now().toString(36)}-${randomBytes(3).toString('hex')}`,
      agentId, tool, key, cwd, command,
      says: saysText(tool, input),
      outside,
      ...(tool === 'Bash' ? { folder: commandFolder(command) } : {}),
      ...(rules ? { rules } : {}),
      state: 'waiting',
      created: this.now()
    };
    const similar = rules ? this.similarTo(agentId, cwd, rules) : undefined;
    if (similar) ask.similar = { command: similar.command, at: similar.decided ?? similar.created };
    this.asks.push(ask);
    this.save();
    this.deps.count?.(agentId, tool, 'asked');
    this.deps.changed();
    try { this.deps.filed?.({ ...ask }); } catch { /* the card stands without plain words */ }
    return { kind: 'held', ask: { ...ask }, fresh: true };
  }

  /** An approved, unspent ask of this member in the same folder, with the same rule words (2a). */
  private similarTo(agentId: string, cwd: string, rules: string[]): MemberAsk | undefined {
    const same = (r?: string[]) => !!r && r.length === rules.length && r.every((w) => rules.includes(w));
    return this.asks.find((a) => a.agentId === agentId && a.cwd === cwd && a.state === 'approved' && same(a.rules));
  }

  /** The plain words check answered: the card shows its line. */
  setWords(id: string, plain: string, risk: string): void {
    this.load();
    const a = this.asks.find((x) => x.id === id);
    if (!a || a.state !== 'waiting') return;
    a.plain = plain;
    a.risk = risk;
    this.save();
    this.deps.changed();
  }

  /**
   * The owner's answer. "always" saves the ask's rules (shell commands inside
   * the member's limits only, D3) and allows this call once. "deny" may carry
   * the owner's words. Returns false when the card is gone or decided.
   */
  decide(id: string, decision: 'once' | 'always' | 'deny', note?: string): boolean {
    this.load();
    this.expire();
    const a = this.asks.find((x) => x.id === id);
    if (!a || a.state !== 'waiting') return false;
    if (decision === 'always' && (a.outside || !a.rules?.length)) return false;
    const n = typeof note === 'string' ? note.trim().slice(0, NOTE_MAX) : '';
    const before = { asks: this.asks.map((x) => ({ ...x })), rules: [...this.rules] };
    a.state = decision === 'deny' ? 'declined' : 'approved';
    a.decided = this.now();
    if (n) a.note = n;
    if (decision === 'always') {
      for (const words of a.rules!) {
        if (!this.rules.some((r) => r.agentId === a.agentId && r.words === words)) this.rules.push({ agentId: a.agentId, words, created: this.now() });
      }
    }
    // Not saved, not answered: the card stays, and no rule is live that the
    // owner was told had failed.
    try { this.save(); } catch (e) { this.asks = before.asks; this.rules = before.rules; throw e; }
    try {
      this.deps.tell(a.agentId, decision === 'deny' ? declinedMessage(a, n) : allowedMessage(a, decision === 'always' ? a.rules : undefined), true);
    } catch (e) { console.error('[asks] tell', e); }
    this.deps.count?.(a.agentId, a.tool, decision === 'deny' ? 'declined' : 'allowed');
    this.deps.changed();
    return true;
  }

  /** The owner removed a rule in the member's Capabilities. */
  removeRule(agentId: string, words: string): boolean {
    this.load();
    const before = this.rules.length;
    this.rules = this.rules.filter((r) => !(r.agentId === agentId && r.words === words));
    if (this.rules.length === before) return false;
    this.save();
    this.deps.changed();
    return true;
  }

  /** The member was let go or replaced: its rules, asks and cards go with it. */
  dropMember(agentId: string): void {
    this.load();
    const before = this.asks.length + this.rules.length;
    this.asks = this.asks.filter((a) => a.agentId !== agentId);
    this.rules = this.rules.filter((r) => r.agentId !== agentId);
    if (this.asks.length + this.rules.length === before) return;
    this.save();
    this.deps.changed();
  }
}
