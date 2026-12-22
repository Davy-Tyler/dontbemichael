/**
 * How much memory the office uses (owner, 2026-12-16: a user asked how much
 * the full office takes, even idle; "let offices collect this information and
 * send it if a bug is reported automatically or a user reports a problem").
 *
 * Three parts, in whole megabytes:
 *   app      the app's own processes (window, GPU, helpers Electron starts)
 *   members  each team member's session (one per terminal), Michael's included
 *   helpers  everything else the app or a session started (tool servers)
 * plus the computer's memory in gigabytes. Only numbers: the process table is
 * read as process id, parent id and memory, never a name, path or command.
 *
 * This file imports nothing, like failureReport.ts, so tests load it alone.
 */

/** One row of the process table. */
export interface ProcRow { pid: number; ppid: number; kb: number }

export interface MemorySnapshot {
  appMb: number;
  members: number;
  membersMb: number;
  memberMaxMb: number;
  helpersMb: number;
  totalMb: number;
}

/** `ps -A -o pid=,ppid=,rss=` on macOS and Linux: kilobytes. */
export function parsePsTable(text: string): ProcRow[] {
  const out: ProcRow[] = [];
  for (const line of text.split('\n')) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)$/);
    if (m) out.push({ pid: Number(m[1]), ppid: Number(m[2]), kb: Number(m[3]) });
  }
  return out;
}

/** The Windows table (WIN_TABLE_SCRIPT): process id, parent id, bytes. */
export function parseWinTable(text: string): ProcRow[] {
  const out: ProcRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)$/);
    if (m) out.push({ pid: Number(m[1]), ppid: Number(m[2]), kb: Math.round(Number(m[3]) / 1024) });
  }
  return out;
}

/** The PowerShell line that prints the Windows table: numbers only. */
export const WIN_TABLE_SCRIPT =
  'Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,WorkingSetSize | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $($_.WorkingSetSize)" }';

const mb = (kb: number) => Math.round(kb / 1024);

/**
 * Sums the table into the three parts. `appKb` is the app's own memory as
 * Electron reports it and `appPids` those processes, so they are not counted
 * again; `memberPids` are the members' terminals. Every other process under
 * the app (its main process, `mainPid`) is a helper. A member's own children
 * (its tool servers) are helpers too.
 */
export function summarize(p: { table: readonly ProcRow[]; mainPid: number; appPids: readonly number[]; appKb: number; memberPids: readonly number[] }): MemorySnapshot {
  const kids = new Map<number, ProcRow[]>();
  for (const r of p.table) {
    if (r.pid === r.ppid) continue;
    const list = kids.get(r.ppid);
    if (list) list.push(r); else kids.set(r.ppid, [r]);
  }
  const app = new Set(p.appPids);
  const members = new Set(p.memberPids);
  const byPid = new Map(p.table.map((r) => [r.pid, r]));
  const memberKb: number[] = [];
  for (const pid of members) { const r = byPid.get(pid); if (r) memberKb.push(r.kb); }
  let helpersKb = 0;
  const seen = new Set<number>([p.mainPid]);
  const stack = [p.mainPid];
  while (stack.length) {
    for (const r of kids.get(stack.pop()!) ?? []) {
      if (seen.has(r.pid)) continue;
      seen.add(r.pid);
      stack.push(r.pid);
      if (!app.has(r.pid) && !members.has(r.pid)) helpersKb += r.kb;
    }
  }
  const membersKb = memberKb.reduce((a, b) => a + b, 0);
  const s = { appMb: mb(p.appKb), members: memberKb.length, membersMb: mb(membersKb), memberMaxMb: mb(Math.max(0, ...memberKb)), helpersMb: mb(helpersKb) };
  return { ...s, totalMb: s.appMb + s.membersMb + s.helpersMb };
}

/** The report context keys (failureReport.ts CONTEXT_ANY checks each). */
export const MEMORY_KEYS = ['memApp', 'members', 'memMembers', 'memMemberMax', 'memHelpers', 'memPeak', 'ram'] as const;

/** The context a failure report carries: the latest sample, the highest
 *  total since the app started, and the computer's memory. */
export function memoryContext(s: MemorySnapshot, peakMb: number, ramBytes: number): Record<string, string> {
  return {
    memApp: String(s.appMb),
    members: String(s.members),
    memMembers: String(s.membersMb),
    memMemberMax: String(s.memberMaxMb),
    memHelpers: String(s.helpersMb),
    memPeak: String(Math.max(peakMb, s.totalMb)),
    ram: String(Math.round(ramBytes / 1024 ** 3))
  };
}

const size = (m: number) => (m >= 1024 ? `${(m / 1024).toFixed(1)} GB` : `${m} MB`);

/** The line the Report a problem form gets, in plain words. */
export function memoryLine(s: MemorySnapshot, peakMb: number, ramBytes: number): string {
  return `Office memory: ${size(s.totalMb)} in all (app ${size(s.appMb)}, ${s.members} team member sessions ${size(s.membersMb)}, largest ${size(s.memberMaxMb)}, helpers ${size(s.helpersMb)}); highest since opening ${size(Math.max(peakMb, s.totalMb))}; this computer has ${Math.round(ramBytes / 1024 ** 3)} GB.`;
}
