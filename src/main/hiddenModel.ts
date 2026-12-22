/** Background text checks use Michael's engine, never infer it from a command.
 * Claude keeps its existing runner and models. Codex and Antigravity use the
 * owner's selected Michael model (or the CLI default), not a model chosen by
 * the app. Other engines fail at once so the callers keep their existing
 * fallbacks. */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, win32 } from 'node:path';
import { runHiddenClaude, type HiddenClaudeOptions, type HiddenClaudeResult } from './hiddenClaude';
import { hardKillTree } from './procKill';
import { parseNpmCmdShim, type ProcessLaunch } from './pty';
import { resolveCommand, userShellPath } from './shellEnv';
import { tokenizeCommand } from '../shared/commandLine';
import { DEFAULT_OFFICE_ENGINE, modelIdForProvider, providerPreset, type AgentProvider } from '../shared/agentProvider';

function spawnBinary(command: string | undefined): string {
  const first = tokenizeCommand(command ?? '')[0] ?? '';
  const leaf = first.split(/[\\/]/).pop() ?? first;
  return leaf.replace(/\.(exe|cmd|bat|ps1)$/i, '').toLowerCase();
}

/** Codex exec rejects Claude model ids; omit them so the CLI uses its default. */
export function codexBackgroundModel(engineModel?: string): string | undefined {
  return modelIdForProvider('codex', engineModel);
}

/** Background checks must spawn the engine named in `engine`, not a stale command. */
export function hiddenCheckCommand(engine: AgentProvider, command?: string): string {
  const preset = providerPreset(engine);
  const bin = spawnBinary(command);
  if (bin && bin !== engine) return preset.defaultCommand;
  return command?.trim() ? command : preset.defaultCommand;
}

export interface HiddenModelEngine {
  /** Missing on old configs means Claude, regardless of the command's name. */
  engine?: AgentProvider;
  /** The owner's Michael model, used by Codex. Never a Claude fallback model. */
  engineModel?: string;
}

export type HiddenModelOptions = HiddenClaudeOptions & HiddenModelEngine;

export async function runHiddenModel(prompt: string, opts: HiddenModelOptions): Promise<HiddenClaudeResult> {
  if (opts.signal?.aborted) return { ok: false, error: 'cancelled' };
  const engine = opts.engine ?? DEFAULT_OFFICE_ENGINE;
  const { engine: _ignoredEngine, engineModel, ...claudeOpts } = opts;
  if (engine === 'claude') return runHiddenClaude(prompt, claudeOpts);
  // Only Claude is shown pictures (its session attaches a pasted path).
  if (!opts.noTools || opts.images?.length) return { ok: false, error: 'engine unavailable' };
  if (engine === 'codex') {
    return runHiddenCodex(prompt, {
      ...opts,
      command: hiddenCheckCommand('codex', opts.command),
      engineModel: codexBackgroundModel(engineModel)
    });
  }
  if (engine === 'antigravity') return runHiddenAgy(prompt, opts);
  return { ok: false, error: 'engine unavailable' };
}

/** Settings for an Antigravity background check: every action it could take
 *  is denied (docs: permissions; Deny beats everything, auto mode included),
 *  the shell sandbox is on, and nothing outside its empty folder is reachable. */
export const AGY_CHECK_SETTINGS = {
  toolPermission: 'strict',
  enableTerminalSandbox: true,
  allowNonWorkspaceAccess: false,
  permissions: {
    deny: ['read_file(*)', 'write_file(*)', 'command(*)', 'read_url(*)', 'execute_url(*)', 'download_url(*)', 'mcp(*)']
  }
} as const;

/** The longest prompt an Antigravity check takes on Windows, where it rides
 *  the command line (32,767 characters there). Longer ones are unavailable
 *  and the caller keeps its fallback. */
export const AGY_WINDOWS_PROMPT_MAX = 24_000;

/** `agy -p` for one check: headless, one JSON answer, the walls above. The
 *  prompt is one argument, never through a shell (spawn with shell off). */
export function agyCheckArgs(prompt: string, settingsFile: string, model?: string): string[] {
  return [
    '-p', prompt,
    '--output-format', 'json',
    '--settings', settingsFile,
    ...(model?.trim() ? ['--model', model.trim()] : [])
  ];
}

/** The answer in agy's headless JSON envelope (docs: cli/headless), or null. */
export function agyAnswer(stdout: string): string | null {
  try {
    const env = JSON.parse(stdout.trim()) as { response?: unknown; error?: unknown; status?: unknown };
    if (env.error || (typeof env.status === 'string' && /error|fail/i.test(env.status))) return null;
    return typeof env.response === 'string' && env.response.trim() ? env.response.trim() : null;
  } catch { return null; }
}

function runHiddenAgy(prompt: string, opts: HiddenModelOptions): Promise<HiddenClaudeResult> {
  if (!prompt.trim()) return Promise.resolve({ ok: false, error: 'empty prompt' });
  if (process.platform === 'win32' && prompt.length > AGY_WINDOWS_PROMPT_MAX) return Promise.resolve({ ok: false, error: 'engine unavailable' });
  return new Promise((resolve) => {
    let root: string | undefined;
    let cwd: string;
    let file: string;
    const cleanup = () => { if (root) { try { rmSync(root, { recursive: true, force: true }); } catch { /* best-effort */ } } };
    try {
      // An empty workspace with no hooks or rules of its own; the settings sit
      // beside it, outside what the check could reach.
      root = mkdtempSync(join(tmpdir(), 'dbm-model-'));
      cwd = join(root, 'workspace');
      mkdirSync(cwd);
      const settings = join(root, 'settings.json');
      writeFileSync(settings, JSON.stringify(AGY_CHECK_SETTINGS), { mode: 0o600 });
      // The team's default command, when it is agy (a path to it included);
      // anything else would be another engine's program.
      const given = tokenizeCommand(opts.command || '')[0] ?? '';
      const binary = /^agy(\.exe)?$/i.test(given.split(/[\\/]/).pop() ?? '') ? given : 'agy';
      file = resolveCommand(binary);
      // A native binary only: never a batch file run through cmd.exe.
      if (process.platform === 'win32' && !/\.(exe|com)$/i.test(file)) { cleanup(); resolve({ ok: false, error: 'engine unavailable' }); return; }
      if (opts.signal?.aborted) { cleanup(); resolve({ ok: false, error: 'cancelled' }); return; }
      const child = spawn(file, agyCheckArgs(prompt, settings, opts.engineModel), {
        cwd, env: { ...process.env, PATH: userShellPath(), ...opts.env },
        shell: false, windowsHide: true, detached: process.platform !== 'win32',
        stdio: ['ignore', 'pipe', 'ignore']
      });
      let out = '';
      let settled = false;
      const finish = (result: HiddenClaudeResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        opts.signal?.removeEventListener('abort', onAbort);
        if (child.pid && child.exitCode === null && child.signalCode === null) hardKillTree(child.pid);
        cleanup();
        resolve(result);
      };
      const onAbort = () => finish({ ok: false, error: 'cancelled' });
      const timer = setTimeout(() => finish({ ok: false, error: 'hidden session timed out' }), opts.timeoutMs ?? 180_000);
      opts.signal?.addEventListener('abort', onAbort, { once: true });
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (d: string) => {
        out += d;
        if (out.length > 1_048_576) finish({ ok: false, error: 'background answer too large' });
      });
      child.on('error', () => finish({ ok: false, error: 'engine unavailable' }));
      child.on('close', (code) => {
        if (settled) return;
        if (code !== 0) { finish({ ok: false, error: 'background check failed' }); return; }
        const text = agyAnswer(out);
        if (!text) { finish({ ok: false, error: 'no assistant response' }); return; }
        try { opts.onScreenText?.(text); } catch { /* a preview never breaks the call */ }
        finish({ ok: true, text });
      });
      try { opts.onPromptSent?.(); } catch { /* a step never breaks the call */ }
    } catch { cleanup(); resolve({ ok: false, error: 'engine unavailable' }); }
  });
}

/** Use stdin for the prompt: outside text never reaches a shell or the OS
 * command line, and long memory notes do not hit Windows' argv limit. */
export function codexCheckArgs(cwd: string, answer: string, model?: string): string[] {
  return [
    'exec', '--ephemeral', '--ignore-user-config', '--strict-config', '--skip-git-repo-check',
    '-s', 'read-only', '-C', cwd,
    '--disable', 'shell_tool', '--disable', 'unified_exec',
    '--disable', 'apps', '--disable', 'browser_use', '--disable', 'computer_use',
    '--disable', 'multi_agent', '--disable', 'hooks', '--disable', 'remote_plugin',
    '--disable', 'skill_mcp_dependency_install', '--disable', 'view_image',
    '-c', 'agents.enabled=false',
    '-c', 'web_search="disabled"',
    ...(model?.trim() ? ['--model', model.trim()] : []),
    '-o', answer, '-'
  ];
}

/** npm installs Codex as a .cmd shim on Windows. Decode only known npm shims
 * using the terminal's existing parser, then launch the interpreter directly.
 * Unknown batch files are unavailable, never run through cmd.exe. */
export function codexCheckLaunch(
  binary: string, args: string[], platform: string = process.platform,
  resolve: (name: string) => string = resolveCommand
): ProcessLaunch | null {
  const file = resolve(binary);
  if (platform !== 'win32' || /\.(exe|com)$/i.test(file)) return { file, args };
  try {
    const shim = /\.(cmd|bat)$/i.test(file) ? file : `${file}.cmd`;
    if (statSync(shim).size > 8192) return null;
    const target = parseNpmCmdShim(shim, readFileSync(shim, 'utf8'));
    if (!target || !existsSync(target.scriptPath)) return null;
    if (target.interpreter === null) return { file: target.scriptPath, args };
    const adjacent = win32.join(win32.dirname(shim), `${target.interpreter}.exe`);
    const interpreter = existsSync(adjacent) ? adjacent : resolve(target.interpreter);
    if (!/\.(exe|com)$/i.test(interpreter)) return null;
    return { file: interpreter, args: [target.scriptPath, ...args] };
  } catch { return null; }
}

function runHiddenCodex(prompt: string, opts: HiddenModelOptions): Promise<HiddenClaudeResult> {
  if (!prompt.trim()) return Promise.resolve({ ok: false, error: 'empty prompt' });
  return new Promise((resolve) => {
    let root: string | undefined;
    let cwd: string;
    let answer: string;
    let launch: ProcessLaunch | null;
    const cleanup = () => { if (root) { try { rmSync(root, { recursive: true, force: true }); } catch { /* best-effort */ } } };
    try {
      // The workspace is empty. The output is outside it and unique per call;
      // neither company files nor a neighbouring check's answer are visible.
      root = mkdtempSync(join(tmpdir(), 'dbm-model-'));
      cwd = join(root, 'workspace');
      answer = join(root, 'answer.txt');
      mkdirSync(cwd);
    } catch { cleanup(); resolve({ ok: false, error: 'could not prepare background check' }); return; }
    try {
      const binary = tokenizeCommand(opts.command || 'codex')[0];
      launch = binary ? codexCheckLaunch(binary, codexCheckArgs(cwd, answer, opts.engineModel)) : null;
    } catch { cleanup(); resolve({ ok: false, error: 'engine unavailable' }); return; }
    if (!launch) { cleanup(); resolve({ ok: false, error: 'engine unavailable' }); return; }
    if (opts.signal?.aborted) { cleanup(); resolve({ ok: false, error: 'cancelled' }); return; }

    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(launch.file, launch.args, {
        cwd, env: { ...process.env, PATH: userShellPath(), ...opts.env },
        shell: false, windowsHide: true, detached: process.platform !== 'win32',
        stdio: ['pipe', 'ignore', 'ignore']
      });
    } catch { cleanup(); resolve({ ok: false, error: 'engine unavailable' }); return; }

    let settled = false;
    const finish = (result: HiddenClaudeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      // Hidden checks must not leave a CLI or its descendants behind on cancel,
      // timeout or error. POSIX spawn above owns its process group.
      if (child.pid && child.exitCode === null && child.signalCode === null) hardKillTree(child.pid);
      cleanup();
      resolve(result);
    };
    const onAbort = () => finish({ ok: false, error: 'cancelled' });
    const timer = setTimeout(() => finish({ ok: false, error: 'hidden session timed out' }), opts.timeoutMs ?? 180_000);
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', () => finish({ ok: false, error: 'engine unavailable' }));
    child.stdin?.on('error', () => finish({ ok: false, error: 'could not submit background check' }));
    child.on('close', (code) => {
      if (settled) return;
      if (code !== 0) { finish({ ok: false, error: 'background check failed' }); return; }
      try {
        if (statSync(answer).size > 1_048_576) { finish({ ok: false, error: 'background answer too large' }); return; }
        const text = readFileSync(answer, 'utf8').trim();
        if (!text) { finish({ ok: false, error: 'no assistant response' }); return; }
        // Claude retains its streaming preview. Codex publishes only its final
        // answer, never CLI diagnostics as a work-style draft.
        try { opts.onScreenText?.(text); } catch { /* a preview never breaks the call */ }
        finish({ ok: true, text });
      } catch { finish({ ok: false, error: 'no assistant response' }); }
    });
    if (opts.signal?.aborted) { onAbort(); return; }
    child.stdin?.end(prompt);
    try { opts.onPromptSent?.(); } catch { /* a step never breaks the call */ }
  });
}
