/**
 * Keeps the flagged emails that hold replies (shared/mailHolds.ts) in the
 * office's data folder, so a restart never lets a held reply through.
 */
import { readFileSync, renameSync } from 'node:fs';
import { writeFileAtomic } from './atomicFile';
import { heldBy, withFlagged, type FlaggedEmail, type OutgoingShape } from '../shared/mailHolds';

export interface MailHoldDeps {
  path: string;
  now?: () => number;
  /** Tells a member its reply was released. */
  tell?: (agentId: string, subject: string, body: string) => void;
  /** Michael's current name. */
  michael?: () => string;
}

export class MailHoldStore {
  private list: FlaggedEmail[] = [];
  private loaded = false;
  constructor(private readonly deps: MailHoldDeps) {}

  private now(): number { return (this.deps.now ?? Date.now)(); }

  private load(): void {
    if (this.loaded) return;
    let text: string | null = null;
    try { text = readFileSync(this.deps.path, 'utf8'); } catch (e) {
      // No file yet is an empty list. Any other failure holds every send until
      // it can be read (ship review: an unreadable list must not let sends through).
      if ((e as NodeJS.ErrnoException)?.code !== 'ENOENT') throw e;
    }
    if (text !== null) {
      try {
        const raw = JSON.parse(text) as { flagged?: unknown };
        if (Array.isArray(raw.flagged)) {
          const strings = (v: unknown): string[] | undefined => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;
          this.list = raw.flagged.filter((f): f is FlaggedEmail => !!f && typeof f === 'object'
            && typeof (f as FlaggedEmail).mailbox === 'string' && typeof (f as FlaggedEmail).id === 'string' && typeof (f as FlaggedEmail).at === 'number')
            .map((f) => ({ ...f, heldFor: strings(f.heldFor), files: strings(f.files) }));
        }
      } catch {
        // Kept beside it, never written over: the next save starts a new list
        // (adversarial review: a bad file was silently replaced).
        try { renameSync(this.deps.path, `${this.deps.path}.unreadable-${this.now()}`); } catch { /* the new list still saves */ }
      }
    }
    this.loaded = true;
  }

  private save(): void {
    writeFileAtomic(this.deps.path, JSON.stringify({ flagged: this.list }, null, 2));
  }

  /** An email a member read had lines aimed at an AI. */
  flagged(f: Omit<FlaggedEmail, 'at'>): void {
    this.load();
    this.list = withFlagged(this.list, { ...f, at: this.now() });
    this.save();
  }

  /** The flagged email holding this send, or null to send. `first` is true
   *  until Michael has been told about this member's hold (`told`). */
  check(agentId: string, out: OutgoingShape): { held: FlaggedEmail; first: boolean } | null {
    this.load();
    const f = heldBy(this.list, out, this.now());
    if (!f) return null;
    return { held: { ...f }, first: !f.heldFor?.includes(agentId) };
  }

  /** Michael was told this member is held, so the next try tells him no more,
   *  and the member hears when he releases it. Recorded only after the notice
   *  went, so a lost notice is sent again (adversarial review). */
  told(agentId: string, held: Pick<FlaggedEmail, 'mailbox' | 'id'>): void {
    this.load();
    const f = this.list.find((x) => x.mailbox === held.mailbox && x.id === held.id);
    if (!f || f.heldFor?.includes(agentId)) return;
    f.heldFor = [...(f.heldFor ?? []), agentId];
    try { this.save(); } catch { /* Michael is told again next time */ }
  }

  /** Michael's release: replies to it go from now on. It covers every email
   *  from that sender flagged so far, so one decision is one release, and a
   *  repeat tells nobody again (red team). Returns the members told. */
  release(mailbox: string, id: string, why: string): { found: boolean; told: string[] } {
    this.load();
    const f = this.list.find((x) => x.mailbox === mailbox && x.id === id);
    if (!f) return { found: false, told: [] };
    if (f.releasedAt) return { found: true, told: [] };
    const group = this.list.filter((x) => !x.releasedAt && (x === f || (!!f.from && x.from === f.from)));
    const at = this.now();
    for (const x of group) x.releasedAt = at;
    // Unsaved means not released: the hold stands and Michael hears the error.
    try { this.save(); } catch (e) { for (const x of group) delete x.releasedAt; throw e; }
    const told = [...new Set(group.flatMap((x) => x.heldFor ?? []))];
    for (const agentId of told) {
      try {
        this.deps.tell?.(agentId, 'Reply released', `${this.deps.michael?.() ?? 'Michael'} released your reply about the email${f.from ? ` from ${f.from}` : ''}${f.subject ? ` (subject ${JSON.stringify(f.subject.slice(0, 120))})` : ''}. You can send it now.${why ? ` Their note: ${why.slice(0, 500)}` : ''}`);
      } catch { /* the release stands */ }
    }
    return { found: true, told };
  }
}
