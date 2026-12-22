/**
 * Samples how much memory the office uses (shared/officeMemory.ts): a minute
 * after the app starts, then every five minutes, so a failure report or a
 * Report a problem link can carry the latest numbers without waiting. A read
 * that fails keeps the last sample; nothing here ever throws out.
 */
import { memoryContext, memoryLine, parsePsTable, parseWinTable, summarize, WIN_TABLE_SCRIPT, type MemorySnapshot, type ProcRow } from '../shared/officeMemory';

export const FIRST_SAMPLE_MS = 60_000;
export const SAMPLE_EVERY_MS = 5 * 60_000;
const TABLE_TIMEOUT_MS = 15_000;

export interface MemorySamplerDeps {
  platform: string;
  mainPid: number;
  ramBytes: () => number;
  /** Electron's own processes: id and working set in kilobytes. */
  appMetrics: () => Array<{ pid: number; kb: number }>;
  /** The members' terminals, Michael's included. */
  memberPids: () => number[];
  /** Runs a program with arguments and gives its output. */
  run: (file: string, args: string[], timeoutMs: number) => Promise<string>;
  warn: (what: string, e?: unknown) => void;
}

export function createMemorySampler(deps: MemorySamplerDeps) {
  let latest: MemorySnapshot | null = null;
  let peakMb = 0;
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function table(): Promise<ProcRow[]> {
    if (deps.platform === 'win32') {
      return parseWinTable(await deps.run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WIN_TABLE_SCRIPT], TABLE_TIMEOUT_MS));
    }
    return parsePsTable(await deps.run('ps', ['-A', '-o', 'pid=,ppid=,rss='], TABLE_TIMEOUT_MS));
  }

  async function sample(): Promise<MemorySnapshot | null> {
    if (busy) return latest;
    busy = true;
    try {
      const metrics = deps.appMetrics();
      const s = summarize({
        table: await table(), mainPid: deps.mainPid,
        appPids: metrics.map((m) => m.pid), appKb: metrics.reduce((n, m) => n + m.kb, 0),
        memberPids: deps.memberPids()
      });
      latest = s;
      peakMb = Math.max(peakMb, s.totalMb);
    } catch (e) {
      deps.warn('sample', e);
    } finally {
      busy = false;
    }
    return latest;
  }

  function ram(): number { try { return deps.ramBytes(); } catch { return 0; } }

  return {
    start(): void {
      const next = (ms: number) => { timer = setTimeout(() => { void sample().finally(() => next(SAMPLE_EVERY_MS)); }, ms); timer.unref?.(); };
      next(FIRST_SAMPLE_MS);
    },
    stop(): void { clearTimeout(timer); },
    sample,
    /** Report context: the latest sample, or nothing before the first. */
    context(): Record<string, string> {
      return latest ? memoryContext(latest, peakMb, ram()) : {};
    },
    /** The Report a problem line, or null before the first sample. */
    line(): string | null {
      return latest ? memoryLine(latest, peakMb, ram()) : null;
    }
  };
}
