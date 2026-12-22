/**
 * The Antigravity (`agy`) hook bridge program, written to `<harnessHome>/agent-settings/agy-hook.cjs`
 * and run by agy for each hook event under the app's own node (issue #782,
 * docs/designs/antigravity-engine.md).
 *
 * agy sends camelCase payloads (`conversationId`, `toolCall{name,args}`,
 * `workspacePaths`) and names its tools its own way. The bridge turns each
 * event into the Claude shaped frame the HookServer already checks (event,
 * tool name, `file_path`, `command`), so every wall applies unchanged, then
 * turns the answer back into agy's contract (docs: hooks).
 *
 * agy lets a step through when a hook crashes, times out or prints nothing
 * usable. So the bridge itself fails closed: on PreToolUse, any error, no
 * answer, an unknown tool or a frame too big to check prints a deny. Every
 * other event prints nothing unless the app has something to say.
 *
 * It does nothing outside a team member (no AGENT_ID): the owner's own agy in
 * the same folder is never touched.
 */
import { AGY_EAGER_MCP_PREFIX, AGY_EVENTS, AGY_MCP_CALL, AGY_OFFICE_SILENT, AGY_REFUSED_TOOLS, AGY_TOOLS, AGY_TOOL_UNKNOWN } from '../shared/agyBridge';
import { HOOK_PATH_UNCHECKED, MAX_HOOK_FRAME_BYTES } from '../shared/hookEvents';

/** How long the bridge waits for the app before it decides on its own. agy's
 *  own limit for each hook is 30 seconds (hooks.json), so this always answers
 *  first. */
export const AGY_BRIDGE_WAIT_MS = 10_000;

export const AGY_HOOK_SHIM = `#!/usr/bin/env node
'use strict';
const net = require('net');
const pathMod = require('path');
const TOOLS = ${JSON.stringify(AGY_TOOLS)};
const REFUSED = ${JSON.stringify([...AGY_REFUSED_TOOLS])};
const EVENTS = ${JSON.stringify(AGY_EVENTS)};
const MCP_CALL = ${JSON.stringify(AGY_MCP_CALL)};
const MCP_PREFIX = ${JSON.stringify(AGY_EAGER_MCP_PREFIX)};
const MAX = ${MAX_HOOK_FRAME_BYTES};
const WAIT = ${AGY_BRIDGE_WAIT_MS};
const UNKNOWN = ${JSON.stringify(AGY_TOOL_UNKNOWN)};
const SILENT = ${JSON.stringify(AGY_OFFICE_SILENT)};
const UNCHECKED = ${JSON.stringify(HOOK_PATH_UNCHECKED)};

let answered = false;
const say = (obj) => {
  if (answered) return;
  answered = true;
  // Exit only once the answer is written: on a pipe the write finishes later,
  // and exiting at once cut a long answer (a member's whole protocol at
  // session start) at 8 KB, which agy reads as no answer.
  let text = '';
  try { if (obj) text = JSON.stringify(obj); } catch (_) { text = ''; }
  if (!text) process.exit(0);
  // If agy stops reading, the write never finishes: leave anyway after 30 s.
  setTimeout(() => process.exit(0), 30000).unref();
  try { process.stdout.write(text, () => process.exit(0)); } catch (_) { process.exit(0); }
};

let data = '';
// A payload past this is never read whole: a tool step is refused at once,
// before agy's own timeout could pass it unchecked (#782 review).
const INPUT_CAP = 8 * 1024 * 1024;
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => {
  data += d;
  if (data.length > INPUT_CAP) {
    process.stdin.pause();
    if (String(process.argv[2] || '') === 'PreToolUse') say({ decision: 'deny', reason: UNCHECKED });
    else say(null);
  }
});
process.stdin.on('end', () => {
  let agy = {};
  try { agy = JSON.parse(data || '{}') || {}; } catch (_) { agy = {}; }
  // The event the app wrote on the hook's command line is the authority: a
  // payload that names another event can never turn a tool step into one the
  // bridge lets through unchecked (#782 review).
  const named = String(process.argv[2] || '');
  const raw = named || String(agy.hookEventName || '');
  const pre = named === 'PreToolUse' || agy.hookEventName === 'PreToolUse';
  const deny = (reason) => say({ decision: 'deny', reason });
  try { run(agy, raw, pre, deny); } catch (_) { if (pre) deny(SILENT); else say(null); }
});

function translate(name, args) {
  const a = args && typeof args === 'object' ? args : {};
  if (name === MCP_CALL) {
    const server = typeof a.ServerName === 'string' ? a.ServerName : '';
    const tool = typeof a.ToolName === 'string' ? a.ToolName : '';
    if (!server || !tool) return null;
    const input = a.Arguments && typeof a.Arguments === 'object' ? a.Arguments : {};
    return { tool_name: 'mcp__' + server + '__' + tool, tool_input: input };
  }
  if (name.indexOf(MCP_PREFIX) === 0) {
    // mcp_<server>_<tool>: the app's own servers have no underscore in their names.
    const rest = name.slice(MCP_PREFIX.length);
    const cut = rest.indexOf('_');
    if (cut <= 0 || cut === rest.length - 1) return null;
    return { tool_name: 'mcp__' + rest.slice(0, cut) + '__' + rest.slice(cut + 1), tool_input: a };
  }
  if (REFUSED.indexOf(name) >= 0) return null;
  const m = Object.prototype.hasOwnProperty.call(TOOLS, name) ? TOOLS[name] : null;
  if (!m) return null;
  const input = Object.assign({}, a);
  // A file or shell step without its path or command cannot be judged by the
  // walls, so it is not sent on as if it were harmless.
  if (m.path && !(typeof a[m.path] === 'string' && a[m.path])) return { unjudged: true };
  if (m.command && !(typeof a[m.command] === 'string' && a[m.command].trim())) return { unjudged: true };
  if (m.path) input.file_path = a[m.path];
  if (m.command) input.command = a[m.command];
  if (m.claude === 'Bash' && a.BypassSandbox === true) input.dangerouslyDisableSandbox = true;
  return { tool_name: m.claude, tool_input: input };
}

function run(agy, raw, pre, deny) {
  const me = process.env.AGENT_ID || null;
  const sock = process.env.HIVE_SOCK || null;
  if (!me) { say(null); return; }
  const event = Object.prototype.hasOwnProperty.call(EVENTS, raw) ? EVENTS[raw] : (pre ? 'PreToolUse' : null);
  if (!event) { say(null); return; }
  if (!sock) { if (pre) deny(SILENT); else say(null); return; }

  const workspaces = Array.isArray(agy.workspacePaths) ? agy.workspacePaths : [];
  const cwd = typeof agy.cwd === 'string' && agy.cwd ? agy.cwd : (typeof workspaces[0] === 'string' ? workspaces[0] : undefined);
  const payload = {
    hook_event_name: event,
    agent_id: me,
    hook_token: process.env.HIVE_HOOK_SEAL || null,
    session_id: typeof agy.conversationId === 'string' ? agy.conversationId : undefined,
    transcript_path: typeof agy.transcriptPath === 'string' ? agy.transcriptPath : undefined,
    cwd
  };
  // agy is already continuing because an earlier Stop said so: the app never
  // turns that into another continuation.
  if (event === 'Stop' && agy.continuationActive === true) payload.stop_hook_active = true;

  if (event === 'PreToolUse' || event === 'PostToolUse') {
    const call = agy.toolCall && typeof agy.toolCall === 'object' ? agy.toolCall : {};
    const name = String(call.name || '');
    const mapped = translate(name, call.args);
    if (mapped && mapped.unjudged) {
      if (pre) { deny(UNCHECKED); return; }
      payload.tool_name = name;
    } else if (!mapped) {
      if (pre) { deny(UNKNOWN); return; }
      payload.tool_name = name;
    } else {
      payload.tool_name = mapped.tool_name;
      payload.tool_input = mapped.tool_input;
    }
    if (typeof call.id === 'string') payload.tool_use_id = call.id;
    // A relative path is judged as the file it names.
    const input = payload.tool_input;
    if (input && typeof input.file_path === 'string' && input.file_path) {
      const p = input.file_path.trim();
      input.file_path = pathMod.isAbsolute(p) ? pathMod.normalize(p) : pathMod.resolve(String(cwd || '/'), p);
    }
  }

  let line = JSON.stringify(payload);
  if (Buffer.byteLength(line) > MAX && payload.tool_input) {
    // A long save or command is checked on its short fields (the path and the
    // command's own words when they fit); past that it is refused unchecked.
    const small = {};
    for (const k of Object.keys(payload.tool_input)) {
      const v = payload.tool_input[k];
      if ((typeof v === 'string' && v.length <= 1024) || typeof v === 'number' || typeof v === 'boolean') small[k] = v;
    }
    payload.tool_input = small;
    payload.tool_input_trimmed = true;
    line = JSON.stringify(payload);
    if (Buffer.byteLength(line) > MAX) {
      if (pre) { deny(UNCHECKED); return; }
      delete payload.tool_input;
      line = JSON.stringify(payload);
    }
  }
  if (pre && payload.tool_name === 'Bash' && payload.tool_input && payload.tool_input_trimmed && typeof payload.tool_input.command !== 'string') {
    deny(UNCHECKED);
    return;
  }

  let resp = '';
  const finish = () => {
    let r = null;
    try { r = resp ? JSON.parse(resp) : null; } catch (_) { r = null; }
    if (!r || typeof r !== 'object') { if (pre) deny(SILENT); else say(null); return; }
    say(reply(event, r));
  };
  const c = net.createConnection(sock, () => c.write(line + '\\n'));
  c.setEncoding('utf8');
  c.on('data', (d) => { resp += d; });
  c.on('end', finish);
  c.on('error', () => { if (pre) deny(SILENT); else say(null); });
  setTimeout(() => { if (pre) deny(SILENT); else say(null); }, WAIT).unref();
}

// The app's Claude shaped answer in agy's contract. Nothing printed means go on.
function reply(event, r) {
  const hso = r.hookSpecificOutput && typeof r.hookSpecificOutput === 'object' ? r.hookSpecificOutput : {};
  const context = typeof hso.additionalContext === 'string' && hso.additionalContext ? hso.additionalContext : null;
  if (event === 'PreToolUse') {
    if (hso.permissionDecision === 'deny') return { decision: 'deny', reason: String(hso.permissionDecisionReason || SILENT) };
    if (r.continue === false) return { decision: 'deny', reason: String(r.stopReason || SILENT) };
    if (r.decision === 'block') return { decision: 'deny', reason: String(r.reason || SILENT) };
    return null;
  }
  if (event === 'SessionStart' || event === 'UserPromptSubmit') {
    if (event === 'UserPromptSubmit' && r.continue === false) return { terminationBehavior: 'terminate' };
    return context ? { injectSteps: [{ systemMessage: context }] } : null;
  }
  if (event === 'Stop') {
    if (r.decision === 'block' && r.reason) return { decision: 'continue', reason: String(r.reason) };
    return null;
  }
  return null;
}
`;
