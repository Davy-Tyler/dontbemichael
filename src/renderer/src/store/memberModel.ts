/**
 * The one step that changes a member's model everywhere it is saved: the model
 * and the start command, and Michael's own setting for Michael. A member starts
 * from its saved command, so a change of `model` alone said "Applied" and never
 * took effect (Pulse's Apply and Undo, found 2026-12-21).
 */
import { withModelInCommand } from '@shared/commandLine';
import { inferAgentProvider, providerPreset } from '@shared/agentProvider';
import { useStore } from './store';

/** Save `model` for a member (absent: its engine's default). With `from`, only
 *  while the member is still on that model. Takes effect at the next start.
 *  Returns whether it was saved. */
export function setMemberModel(agentId: string, model: string | undefined, from?: string): boolean {
  const { agents, updateAgent } = useStore.getState();
  const a = agents.find((x) => x.id === agentId);
  if (!a || (from !== undefined && a.model !== from)) return false;
  const flag = providerPreset(inferAgentProvider(a.command, a.provider)).modelFlag;
  updateAgent(agentId, { model, ...(a.command && flag ? { command: withModelInCommand(a.command, flag, model) } : {}) });
  // Michael starts from his own setting, not from the roster.
  if (a.isGod) void window.cth.updateConfig({ godModel: model }).catch((e) => console.error('[model] Michael\'s model was not saved:', e));
  return true;
}
