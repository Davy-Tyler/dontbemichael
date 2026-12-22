/**
 * Why a team member stopped: the request their session stopped on, put in
 * plain words for the owner (eng review 2026-12-16, D1). The owner reads
 * what the member was trying to do, never the session's own text, and never
 * terminals, prompts or sessions. `tool` is a closed value, so the automatic
 * failure report can carry it too (D3).
 */

import { ownValue } from './ownValue';

export const STUCK_TOOLS = ['bash', 'file-write', 'file-read', 'web', 'mcp', 'question', 'other'] as const;
export type StuckTool = (typeof STUCK_TOOLS)[number];

/** What the member was trying to do, after "trying to". */
const WORDS: Readonly<Record<StuckTool, string>> = {
  bash: 'run a command on this computer',
  'file-write': 'save a file',
  'file-read': 'read a file',
  web: 'look something up on the web',
  mcp: 'use a connected service',
  question: 'answer a question from a connected service, such as a sign in',
  other: 'do something the app does not let it do on its own'
};

const TOOL_OF: Readonly<Record<string, StuckTool>> = {
  bash: 'bash', powershell: 'bash',
  write: 'file-write', edit: 'file-write', multiedit: 'file-write', notebookedit: 'file-write',
  read: 'file-read', glob: 'file-read', grep: 'file-read',
  webfetch: 'web', websearch: 'web'
};

/** The stop, from a Notification hook's type and message. An elicitation is a
 *  connected service asking a question; a permission names its tool in
 *  Claude Code's own words ("Claude needs your permission to use Bash"). */
export function stuckCause(p: { notification_type?: string; notificationType?: string; message?: string } | null | undefined): { tool: StuckTool; words: string } {
  const type = String(p?.notificationType ?? p?.notification_type ?? '').toLowerCase();
  const tool = type === 'elicitation_dialog' ? 'question' : toolOf(String(p?.message ?? ''));
  return { tool, words: WORDS[tool] };
}

/** The tool a permission prompt names, as Claude Code wrote it, or null.
 *  Stays in the app: the report carries only a fixed word made from it. */
export function promptToolName(message: string): string | null {
  const m = /(?:permission|approval) to use ([A-Za-z0-9_:.-]+)/i.exec(message);
  return m ? m[1].replace(/[.:]+$/, '') : null;
}

/** A tool's kind, from its own name (Bash, Write, mcp__...), for counts. */
export function toolKind(name: string): StuckTool {
  if (/^mcp__/i.test(name)) return 'mcp';
  return ownValue(TOOL_OF, name.toLowerCase()) ?? 'other';
}

function toolOf(message: string): StuckTool {
  const name = promptToolName(message);
  if (!name) return 'other';
  if (/^mcp__/i.test(name)) return 'mcp';
  // The name comes from the hook's message: "constructor" must not find Object.
  return ownValue(TOOL_OF, name.toLowerCase()) ?? 'other';
}
