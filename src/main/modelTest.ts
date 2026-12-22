/**
 * One short question to a model before anyone is moved to it
 * (docs/designs/opus-5-6.md, item 10). A model the owner's Claude account can't
 * use is refused with an error on every message, so a member moved to it could
 * not answer at all. Claude Code writes that refusal where the answer goes, so
 * the word alone proves nothing: the model that answered has to match too.
 */
import type { HiddenClaudeOptions, HiddenClaudeResult } from './hiddenClaude';
import { normalizeModel } from './pricing';

/** ok: it answered. refused: this account can't use it. unchecked: the test
 *  could not run (offline, signed out, a busy service). */
export type ModelTestResult = 'ok' | 'refused' | 'unchecked';

const PROMPT = 'Reply with only the word ready.';
const TIMEOUT_MS = 60_000;
/** How Claude Code words it when an organization or a plan leaves a model out. */
const LEFT_OUT = /may not have access|restricts model|restricted by your organization|is not available/i;

export function readModelTest(model: string, r: HiddenClaudeResult): ModelTestResult {
  if (!r.ok || !r.answeredBy) return 'unchecked';
  const { apiError, model: by } = r.answeredBy;
  if (apiError) return apiError === 'model_not_found' || LEFT_OUT.test(r.text ?? '') ? 'refused' : 'unchecked';
  if (!by) return 'unchecked';
  // Another model answered: this one is not what a member would get.
  if (normalizeModel(by) !== normalizeModel(model)) return 'refused';
  return /^\W*ready\W*$/i.test(r.text ?? '') ? 'ok' : 'unchecked';
}

const running = new Map<string, Promise<ModelTestResult>>();

/** Test `model` once; a second ask while one runs gets the same answer. */
export function testModel(
  model: string,
  run: (prompt: string, opts: HiddenClaudeOptions) => Promise<HiddenClaudeResult>,
  opts: Pick<HiddenClaudeOptions, 'cwd' | 'command' | 'env'>
): Promise<ModelTestResult> {
  const now = running.get(model);
  if (now) return now;
  const test = run(PROMPT, {
    ...opts,
    model,
    noTools: true,
    settingSources: 'user',
    settingsJson: JSON.stringify({ disableAllHooks: true }),
    dropTranscript: true,
    timeoutMs: TIMEOUT_MS
  }).then((r) => readModelTest(model, r), (): ModelTestResult => 'unchecked')
    .finally(() => running.delete(model));
  running.set(model, test);
  return test;
}
