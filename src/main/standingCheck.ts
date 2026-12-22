/**
 * The separate check that an email fits a standing approval (owner,
 * 2026-10-05; shared/mailProposals.ts). A quick model with no tools reads the
 * approval and the email and answers FITS or NO; the agent that wrote the
 * email has no say. Anything else, or a check that can't run, counts as no,
 * so the email goes to the owner instead.
 */
import { randomBytes } from 'node:crypto';
import { runHiddenModel, type HiddenModelEngine } from './hiddenModel';
import { parseStandingFit, standingFitPrompt } from '../shared/mailProposals';
import type { StandingFitCheck } from './mail';
import { hiddenFailLog, hiddenFailReason } from '../shared/failureReport';

const MODEL = 'claude-haiku-4-5';
const TIMEOUT_MS = 60_000;

/** What every quick check passes to the hidden model: the owner's engine,
 *  no tools, only the owner's own user settings (no project settings, hooks
 *  or files from the folder it runs in, which is the app's own), no thinking,
 *  and a minute at most. Shared by the standing fit check and the reply parts
 *  check (eng review C1). */
export interface QuickCheckDeps { cwd: () => string; command: () => string; modelEngine?: () => HiddenModelEngine; env?: () => Record<string, string> | undefined; log?: (e: Record<string, unknown>) => void }

export function quickCheckOptions(deps: QuickCheckDeps) {
  return {
    ...deps.modelEngine?.(),
    model: MODEL,
    cwd: deps.cwd(),
    command: deps.command(),
    noTools: true,
    settingSources: 'user' as const,
    thinking: false,
    env: deps.env?.(),
    timeoutMs: TIMEOUT_MS
  };
}

export function standingFitCheck(deps: QuickCheckDeps): StandingFitCheck {
  return async (kind, email) => {
    try {
      const result = await runHiddenModel(standingFitPrompt(kind, email, randomBytes(6).toString('hex')), {
        ...quickCheckOptions(deps),
        // Taken early only once it reads as the answer: Claude can write a
        // sentence as its own block first, and the first block was read as the
        // whole answer (issue 863). Otherwise the quiet screen after the turn
        // takes the last text.
        answerReady: (text) => parseStandingFit(text) !== null
      });
      const verdict = result.ok && result.text ? parseStandingFit(result.text) : null;
      if (!verdict) deps.log?.({ kind: 'standing-check-unread', reason: result.ok ? 'unreadable' : hiddenFailReason(result), ...hiddenFailLog(result) });
      return verdict;
    } catch (e) {
      deps.log?.({ kind: 'standing-check-unread', reason: String(e).slice(0, 200) });
      return null;
    }
  };
}
