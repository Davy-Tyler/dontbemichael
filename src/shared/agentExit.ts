/**
 * What a member's terminal said on its way out (owner, 2026-10-30): a first
 * time owner's Michael exited at once on an option his Claude Code did not
 * know, and nothing outside his Work tab said so. The line is shown on the
 * owner's own screen only; the failure report carries the closed cause alone.
 *
 * Plain TypeScript with no main or renderer imports, so the tests can run it.
 */

import { clipUnits } from './cutText';

/** Why an engine exited, as far as its last output tells. */
/** `not-found` is only read from older office logs: new exits say which
 *  thing was missing (#815), a command or a file. */
export const EXIT_CAUSES = ['unknown-option', 'signed-out', 'command-not-found', 'file-not-found', 'not-found', 'engine-crash', 'stopped', 'other'] as const;
export type ExitCause = (typeof EXIT_CAUSES)[number];

/** How a terminal's program was started (issue 836): its own `.exe` on Windows,
 *  an npm shim decoded to its interpreter, the cmd.exe fallback, a direct start
 *  elsewhere, a command that could not be found at all (so the bare name went
 *  to the shell), or an install script. Fixed words only, never a path. */
export const PTY_LAUNCHES = ['exe', 'shim', 'cmd', 'direct', 'unresolved', 'script'] as const;
export type PtyLaunch = (typeof PTY_LAUNCHES)[number];

/** A member whose terminal ended by itself, until it starts again. */
export interface StoppedMember {
  agentId: string;
  isMichael: boolean;
  exitCode: number | null;
  signal: number | null;
  /** The line that says why, from its output; null when it printed nothing useful. */
  line: string | null;
  /** The closed cause (exitCause). An engine crash is said in the app's own
   *  words: its last line is a crash report link the owner cannot act on (#814). */
  cause?: ExitCause;
  at: number;
}

/** Only the end of the tail: after a long session the rest is the member's
 *  own conversation, where any "error" or "can't" is business text. */
const LAST_LINES = 12;

/** Terminal output as plain lines: colour and cursor codes out. */
export function plainLines(tail: string | undefined): string[] {
  if (!tail) return [];
  return tail
    // eslint-disable-next-line no-control-regex
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/\x1b[@-_]/g, '')
    .split(/\r?\n|\r/)
    // eslint-disable-next-line no-control-regex
    .map((l) => l.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trim())
    .filter(Boolean);
}

const SAYS_WHY = /\b(error|unknown|not found|no such|failed|invalid|denied|cannot|can't|not logged in)\b/i;
/** Lines the app itself writes into a terminal, never the engine's reason. */
const OWN_LINE = /process exited/i;

/** The line that says why it stopped: the last one that reads like an error,
 *  else the last line it printed; at most 200 characters. */
export function exitLine(tail: string | undefined): string | null {
  const lines = plainLines(tail).filter((l) => !OWN_LINE.test(l)).slice(-LAST_LINES);
  const why = [...lines].reverse().find((l) => SAYS_WHY.test(l)) ?? lines[lines.length - 1];
  if (!why) return null;
  return why.length > 200 ? `${clipUnits(why, 199)}…` : why;
}

/** Claude's own goodbye when it shuts down cleanly. Claude Code may draw the
 *  words with cursor moves, so the spaces between them are not relied on. */
const GOODBYE = new RegExp([...'resumethissessionwith'].join('\\s*'), 'g');

/** The cause the words themselves name, else null. */
function namedCause(text: string): Exclude<ExitCause, 'stopped' | 'other' | 'not-found'> | null {
  if (/unknown option|unknown argument|unrecognized option|unexpected argument/.test(text)) return 'unknown-option';
  // Claude's full screen draws these words with cursor moves, not spaces, so
  // the gaps are optional, as in its goodbye (#869).
  if (/not\s*logged\s*in|please\s*run\s*\/login|invalid\s*api\s*key|authentication_error|oauth\s*token\s*has\s*expired/.test(text)) return 'signed-out';
  // A missing command and a missing file need different fixes (#815: one
  // "not found" from Windows could not tell them apart). A shell or cmd.exe
  // naming a command it cannot find is the command: Claude itself, or the
  // node that npm's claude.cmd calls. Anything else not found is a file.
  if (/command not found|is not recognized as an internal or external command/.test(text)) return 'command-not-found';
  if (/no such file or directory|enoent/.test(text)) return 'file-not-found';
  // The engine itself crashed (#791): Bun, which builds the native Claude
  // binary, prints its panic banner and then ends with code 3 on Windows, so
  // the bare code could not tell a crash from a plain exit. Node's out of
  // memory death is the same kind. Only the banners' own words, never a
  // loose "crashed", which a member's last lines may say about anything.
  if (/bun has crashed|panic\((main thread|thread \d+)\)|bun\.report\/|javascript heap out of memory/.test(text)) return 'engine-crash';
  return null;
}

/** The closed cause a failure report may carry. */
export function exitCause(tail: string | undefined): ExitCause {
  const text = plainLines(tail).slice(-LAST_LINES).join('\n').toLowerCase();
  // Claude's goodbye: it was asked to stop (code 143 is SIGTERM) and shut down
  // cleanly, which is no crash (#771: a whole team stopped this way at once,
  // from outside the app). Where it sits decides: anything above the last
  // goodbye came from inside a session that then ended cleanly (a member's
  // build running out of memory, a missing file in its own tool), so only
  // what follows it can name another cause, such as a crash while shutting
  // down or a relaunch that failed.
  const goodbyes = [...text.matchAll(GOODBYE)];
  const last = goodbyes[goodbyes.length - 1];
  if (last?.index !== undefined) return namedCause(text.slice(last.index + last[0].length)) ?? 'stopped';
  return namedCause(text) ?? 'other';
}

/** Whether Claude itself said it is signed out as it ended (#869): the exit's
 *  cause, and Claude's own sentence with its /login or key hint. A member's
 *  last lines may speak of some other program that is "not logged in", which
 *  is no reason to ask the owner to sign in to Claude. */
export function claudeSaidSignedOut(tail: string | undefined): boolean {
  if (exitCause(tail) !== 'signed-out') return false;
  const text = plainLines(tail).slice(-LAST_LINES).join('\n').toLowerCase();
  return /not\s*logged\s*in\W{0,6}(please\s*)?run\s*\/login|please\s*run\s*\/login|invalid\s*api\s*key\W{0,6}(please|fix)/.test(text);
}

/** Whether Claude had its full screen open when it ended, or only printed a
 *  line and quit (#869): the first was ended by something, the second never
 *  ran as a session. Fixed words only. */
export const EXIT_SCREENS = ['full', 'line'] as const;
export type ExitScreen = (typeof EXIT_SCREENS)[number];
export function exitScreen(tail: string | undefined): ExitScreen {
  return /─{10}|❯|shift\+tab/.test(plainLines(tail).join('\n')) ? 'full' : 'line';
}

/** Which command a shell or cmd.exe could not find (issue 836): Claude
 *  itself, the `node` npm's `claude.cmd` calls, or something else. Fixed
 *  words only: the name is read here and never leaves this function. */
export const MISSING_COMMANDS = ['claude', 'node', 'other'] as const;
export type MissingCommand = (typeof MISSING_COMMANDS)[number];

/** The command named in a "command not found" line, as a fixed word; null
 *  when the output names none (or the cause is something else). */
export function missingCommand(tail: string | undefined): MissingCommand | null {
  const lines = plainLines(tail).slice(-LAST_LINES);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    // cmd.exe: 'node' is not recognized as an internal or external command
    // (the name quoted, or bare when it has no spaces). cmd echoes the name as
    // it was typed, so npm's launcher, which runs "%_prog%", gives '"node"'.
    const cmd = l.match(/(?:'([^']+)'|"([^"]+)"|(\S+)) is not recognized as an internal or external command/i);
    // sh and bash: "claude: command not found" (after any "bash: " or "line 1: "); zsh: "command not found: claude".
    const sh = l.match(/command not found:\s*(\S+)/i) ?? l.match(/(?:^|:\s)([^\s:]+): command not found/i);
    const name = cmd ? (cmd[1] ?? cmd[2] ?? cmd[3]) : sh?.[1];
    if (!name) continue;
    const base = name.replace(/^["']+|["']+$/g, '').split(/[\\/]/).pop()!.toLowerCase().replace(/\.(exe|cmd|bat|com|ps1)$/, '');
    return base === 'claude' ? 'claude' : base === 'node' ? 'node' : 'other';
  }
  return null;
}
