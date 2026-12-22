/** Split a command string into argv, respecting double/single quotes so a model
 *  value with spaces (agy's `--model "Gemini 3.1 Pro (High)"`) stays one token.
 *  Quotes are stripped from the result. A quote may also sit inside a token, the
 *  way a shell reads it, so a typed `--model="Gemini 3.1 Pro (High)"` is one
 *  token too. A quote with no closing partner stays a literal character.
 *
 *  Shared because both sides split command lines: the renderer's spawn flows
 *  (AddAgentModal, restore, command center) and main (hiddenClaude, hiddenModel),
 *  so the two never drift. */
export function tokenizeCommand(command: string): string[] {
  const out: string[] = [];
  // A token is a run of non-space characters and quoted spans, so a span may
  // hold spaces and may start mid-token (`--model="a b"`).
  const re = /(?:"[^"]*"|'[^']*'|\S)+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(command)) !== null) out.push(m[0].replace(/"([^"]*)"|'([^']*)'/g, (_, d, s) => d ?? s));
  return out;
}

/** `command` with its model flag set to `model`, or taken out when `model` is
 *  absent. Every other option stays exactly as it was typed, quotes included, so
 *  a member started with custom options keeps them (EditAgentModal rebuilds the
 *  command instead). `--model x` and `--model=x` are both read, a repeated flag
 *  goes, and a missing one is added at the end. An empty command stays empty:
 *  the start then builds one from the saved model. */
export function withModelInCommand(command: string, flag: string, model: string | undefined): string {
  if (!command.trim()) return command;
  const value = model && /\s/.test(model) ? `"${model}"` : model;
  const raw = command.match(/(?:"[^"]*"|'[^']*'|\S)+/g) ?? [];
  const out: string[] = [];
  let placed = false;
  const place = (): void => {
    if (value && !placed) out.push(flag, value);
    placed = true;
  };
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === flag) {
      // Its value goes with it, unless the next word is another option.
      if (i + 1 < raw.length && !raw[i + 1].startsWith('-')) i++;
      place();
    } else if (raw[i].startsWith(`${flag}=`)) place();
    else out.push(raw[i]);
  }
  place();
  return out.join(' ');
}
