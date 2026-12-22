/**
 * Antigravity CLI (`agy`) bridge rules (issue #782, docs/designs/antigravity-engine.md).
 *
 * The app's walls (folder privacy, office files guard, internet, mail and
 * connectors) speak Claude Code's tool names. agy names its tools its own way
 * and sends camelCase hook payloads, so the bridge translates at the edge and
 * the hook server keeps one code path. This module holds the pure parts: the
 * tool table, the per member `--settings` the CLI reads, the workspace hook
 * and MCP files, and whether this machine has agy's shell sandbox.
 *
 * Facts come from Google's agy docs (hooks, permissions, settings, mcp,
 * sandbox; CLI 1.6.x). Shared between main and tests; no electron.
 */
import { isAbsolute, resolve } from 'node:path';
import type { AgentFolderPolicy } from './folderAccess';

/** How one agy tool reads as the Claude Code tool the hook server checks.
 *  `path` / `command` name the agy argument that holds the file or command
 *  line; it lands in Claude's `file_path` / `command`. */
export interface AgyToolMapping {
  claude: string;
  path?: string;
  command?: string;
}

/** agy's built-in tools (docs: hooks, "Supported tools"), as the Claude tool
 *  each one is checked as. A tool not listed here is refused by the bridge:
 *  agy lets a call through when a hook fails, so the bridge is the only place a
 *  tool the app has never seen can be stopped. */
export const AGY_TOOLS: Readonly<Record<string, AgyToolMapping>> = {
  read_file: { claude: 'Read', path: 'Path' },
  write_file: { claude: 'Write', path: 'Path' },
  edit_file: { claude: 'Edit', path: 'Path' },
  run_command: { claude: 'Bash', command: 'CommandLine' },
  search_web: { claude: 'WebSearch' },
  // Named in the CLI changelog (1.1.12), not in today's tool list.
  read_url_content: { claude: 'WebFetch' },
  // Background commands it started itself; the command was checked when it ran.
  manage_task: { claude: 'TaskOutput' },
  invoke_subagent: { claude: 'Task' },
  define_subagent: { claude: 'Task' },
  send_message: { claude: 'Task' },
  manage_subagents: { claude: 'Task' },
  ask_question: { claude: 'AskUserQuestion' },
  list_resources: { claude: 'ListMcpResourcesTool' },
  read_resource: { claude: 'ReadMcpResourceTool' }
};

/** agy's MCP call tool: its arguments name the server and the tool. */
export const AGY_MCP_CALL = 'call_mcp_tool';
/** An MCP tool agy loads eagerly is named `mcp_<server>_<tool>`. */
export const AGY_EAGER_MCP_PREFIX = 'mcp_';

/** Tools the bridge refuses with a plain reason, whatever the app would say:
 *  each one acts without any of the app's walls behind it. `schedule` starts
 *  later turns on its own clock (the office's Schedules are the owner's);
 *  `generate_image` sends the owner's words to a Google image service. */
export const AGY_REFUSED_TOOLS: ReadonlySet<string> = new Set(['schedule', 'generate_image']);

/** The reason an unknown or refused agy tool is turned away. Shown in the
 *  member's terminal; plain words, no dashes. */
export const AGY_TOOL_UNKNOWN = 'This office does not allow that step on Antigravity yet. Do it another way.';
/** The reason a step is turned away when the app did not answer the bridge. */
export const AGY_OFFICE_SILENT = 'The office did not answer, so this step did not run. Try again shortly.';

/** agy hook events as the hook server's vocabulary. PostInvocation is not
 *  sent: Stop already marks the end of a turn. */
export const AGY_EVENTS: Readonly<Record<string, string>> = {
  SessionStart: 'SessionStart',
  PreInvocation: 'UserPromptSubmit',
  PreToolUse: 'PreToolUse',
  PostToolUse: 'PostToolUse',
  Stop: 'Stop'
};

/** The hook group the app puts in a member's `<workspace>/.agents/hooks.json`.
 *  Merged by name, so the owner's own groups there stay. `command` runs the
 *  bridge under the app's node for one event. */
export const AGY_HOOK_GROUP = 'dontbemichael';

export function agyHookGroup(command: (event: string) => string): Record<string, unknown> {
  const plain = (ev: string) => [{ type: 'command', command: command(ev), timeout: 30 }];
  const tool = (ev: string) => [{ matcher: '*', hooks: [{ type: 'command', command: command(ev), timeout: 30 }] }];
  return {
    enabled: true,
    SessionStart: plain('SessionStart'),
    PreInvocation: plain('PreInvocation'),
    PreToolUse: tool('PreToolUse'),
    PostToolUse: tool('PostToolUse'),
    Stop: plain('Stop')
  };
}

/** The hooks file with the app's group set and everything else kept. A file
 *  that is not a JSON object is replaced: agy cannot read it either. */
export function mergedHooksFile(existing: string | null, group: Record<string, unknown> | null): Record<string, unknown> {
  let base: Record<string, unknown> = {};
  if (existing) {
    try {
      const parsed: unknown = JSON.parse(existing);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) base = parsed as Record<string, unknown>;
    } catch { /* unreadable: start over */ }
  }
  const out = { ...base };
  if (group) out[AGY_HOOK_GROUP] = group;
  else delete out[AGY_HOOK_GROUP];
  return out;
}

/** Whether cmd.exe keeps a quoted hook path whole: none of the characters it
 *  reads specially inside `cmd /c` (#782 review). */
export function agyCmdPathOk(p: string): boolean {
  return !/[&<>()@^|%!"]/.test(p);
}

/** A workspace `.agents` file read as a JSON object: `{}` when there is none
 *  or it is blank, `null` when it holds something that is not a JSON object
 *  (JSONC with comments, say). A null file is the owner's and is left alone:
 *  the member does not start rather than overwrite it (#782 review). */
export function readAgyObject(existing: string | null): Record<string, unknown> | null {
  if (existing === null || !existing.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(existing);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
  } catch { return null; }
}

/** The entries of a member's workspace hooks or MCP file that the owner had
 *  before the app first wrote it. A member can write its own folder, so an
 *  entry it added since (a hook or server command agy would run outside its
 *  sandbox) is dropped at the next start, and one it changed is put back. `baseline` null records
 *  today's entries, without the app's own, as the owner's (#782 review). */
export function ownerEntriesOnly(current: Record<string, unknown>, baseline: Record<string, unknown> | null, appKeys: string[]): { kept: Record<string, unknown>; baseline: Record<string, unknown> } {
  const owner = baseline ?? Object.fromEntries(Object.entries(current).filter(([k]) => !appKeys.includes(k)));
  // An owner entry still there comes back as the owner recorded it, so a
  // member's change to it is undone without losing the owner's entry.
  const kept: Record<string, unknown> = {};
  for (const k of Object.keys(current)) {
    if (appKeys.includes(k) || !Object.prototype.hasOwnProperty.call(owner, k)) continue;
    kept[k] = owner[k];
  }
  return { kept, baseline: owner };
}

/** Same for the workspace MCP file: the app's servers set or removed by name. */
export function mergedMcpFile(existing: string | null, servers: Record<string, unknown>, remove: string[] = []): Record<string, unknown> {
  let base: Record<string, unknown> = {};
  if (existing) {
    try {
      const parsed: unknown = JSON.parse(existing);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) base = parsed as Record<string, unknown>;
    } catch { /* unreadable: start over */ }
  }
  const current = base.mcpServers && typeof base.mcpServers === 'object' && !Array.isArray(base.mcpServers)
    ? { ...(base.mcpServers as Record<string, unknown>) } : {};
  for (const name of remove) delete current[name];
  Object.assign(current, servers);
  return { ...base, mcpServers: current };
}

const insideOf = (child: string, parent: string, ci: boolean): boolean => {
  const norm = (p: string) => { const r = resolve(p).replace(/\\/g, '/').replace(/\/+$/, ''); return ci ? r.toLowerCase() : r; };
  const c = norm(child);
  const p = norm(parent);
  return c === p || c.startsWith(`${p}/`);
};

export interface AgySettingsInput {
  /** The member's folder policy, as Claude's `--settings` gets it. */
  folders?: AgentFolderPolicy;
  /** The app's private token folder and other folders no member opens. */
  privatePaths?: string[];
  /** The app's MCP servers this member may call (`md-mail`). */
  mcpServers?: string[];
  caseInsensitive?: boolean;
}

/** The per member settings passed with `--settings`, never saved to the owner's
 *  own agy settings. Deny rules hold under always-proceed (docs: settings,
 *  "except ask or deny matches"), and Deny beats Allow, so a denied folder
 *  that holds a folder the member may read is left to the hook, which knows
 *  the exception. No URL for anyone (Research stays on Claude Code). */
export function agySettings(input: AgySettingsInput): Record<string, unknown> {
  const ci = !!input.caseInsensitive;
  const f = input.folders;
  const reopened = f?.sandbox.allowRead ?? [];
  const deny = new Set<string>();
  const abs = (p: string) => (isAbsolute(p) ? resolve(p) : '');
  for (const p of [...(f?.sandbox.denyRead ?? []), ...(input.privatePaths ?? [])]) {
    const a = abs(p);
    if (!a || reopened.some((r) => insideOf(r, a, ci))) continue;
    deny.add(`read_file(${a})`);
    deny.add(`write_file(${a})`);
  }
  for (const p of f?.sandbox.denyWrite ?? []) {
    const a = abs(p);
    if (a) deny.add(`write_file(${a})`);
  }
  for (const action of ['read_url', 'execute_url', 'download_url']) deny.add(`${action}(*)`);
  return {
    toolPermission: 'always-proceed',
    enableTerminalSandbox: true,
    allowNonWorkspaceAccess: false,
    permissions: {
      allow: (input.mcpServers ?? []).map((s) => `mcp(${s}/*)`),
      deny: [...deny]
    }
  };
}

/** Whether agy's shell sandbox runs on this machine (docs: sandbox). Without
 *  it agy runs every command unsandboxed and says nothing, so the app does not
 *  offer the engine there (owner, 2026-12-18, D4). Windows needs 11 24H2
 *  (build 26100) with the August 2026 update; the build is what can be read,
 *  so a 24H2 machine that missed the update is caught by agy's own warning. */
export function agySandboxSupport(platform: string, release: string): { ok: boolean; reason?: string } {
  if (platform === 'darwin' || platform === 'linux') return { ok: true };
  if (platform === 'win32') {
    const build = Number(release.split('.')[2]);
    if (Number.isFinite(build) && build >= 26100) return { ok: true };
    return { ok: false, reason: 'Antigravity needs Windows 11 24H2 with the August 2026 update to keep a team member inside its sandbox.' };
  }
  return { ok: false, reason: 'Antigravity cannot keep a team member inside its sandbox on this computer.' };
}
