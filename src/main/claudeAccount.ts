/**
 * Which Claude plan the owner's account is on, from Claude Code's own account
 * record (`.claude.json` in its config folder). Only the plan fields are read
 * (its type, rate tier, Team seat, the name Claude shows and whether extra
 * usage is on); the file holds no secret the app looks at, and nothing is written.
 */
import { readFileSync } from 'node:fs';
import { planFromAccount, planLabelFromAccount, seatFromAccount, type ClaudeAccountPlan, type ClaudePlanId } from '../shared/claudePlan';
import { claudeJsonFile } from './claudeHome';

const KEEP_MS = 10 * 60_000;
const NONE: ClaudeAccountPlan = { plan: null, seat: null, label: null, extraUsage: false };
let cached: { at: number; account: ClaudeAccountPlan } | null = null;

/** The account record's path: Claude Code keeps it beside its config folder's
 *  contents when CLAUDE_CONFIG_DIR is set, else in the home folder. */
export function claudeAccountFile(): string {
  return claudeJsonFile();
}

/** The detected plan, its Team seat, the name Claude shows for it and whether
 *  extra usage is on, read at most every ten minutes. */
export function readClaudeAccount(now = Date.now(), file = claudeAccountFile()): ClaudeAccountPlan {
  if (cached && now - cached.at < KEEP_MS) return cached.account;
  let account: ClaudeAccountPlan = NONE;
  try {
    const acct = (JSON.parse(readFileSync(file, 'utf8')) as { oauthAccount?: Record<string, unknown> }).oauthAccount;
    if (acct && typeof acct === 'object') {
      account = {
        plan: planFromAccount({ organizationType: acct.organizationType, organizationRateLimitTier: acct.organizationRateLimitTier, userRateLimitTier: acct.userRateLimitTier }),
        seat: seatFromAccount(acct.seatTier),
        label: planLabelFromAccount(acct.planDisplayName),
        extraUsage: acct.hasExtraUsageEnabled === true
      };
    }
  } catch { account = NONE; }
  cached = { at: now, account };
  return account;
}

/** The detected plan alone. */
export function readClaudePlan(now = Date.now(), file = claudeAccountFile()): ClaudePlanId | null {
  return readClaudeAccount(now, file).plan;
}

/** Forget the cached reading (tests, and after the owner signs in again). */
export function forgetClaudePlan(): void { cached = null; }
