/** When the office Codex default model changes, align live agents that still
 *  carry an old per-agent model or a baked-in `--model` on their command. */
import {
  commandCarriesModelOtherThan,
  inferAgentProvider,
  modelIdForProvider
} from '@shared/agentProvider';
import type { HarnessConfig } from '@/store/config';
import { useStore } from '@/store/store';

export function syncCodexAgentsToOfficeModel(cfg: Pick<HarnessConfig, 'providerDefaultModels' | 'godProvider' | 'godModel'>): void {
  const office = cfg.providerDefaultModels?.codex?.trim();
  if (!office) return;
  const state = useStore.getState();
  const now = Date.now();
  for (const agent of state.agents) {
    if (agent.archived) continue;
    const provider = inferAgentProvider(agent.command, agent.provider);
    if (provider !== 'codex') continue;
    const target = agent.isGod
      ? modelIdForProvider('codex', cfg.godModel, office) ?? office
      : office;
    const effective = modelIdForProvider('codex', agent.model, office);
    const staleCmd = agent.command?.trim()
      ? commandCarriesModelOtherThan(agent.command, target)
      : false;
    if (effective === target && !staleCmd && agent.model === target) continue;
    state.updateAgent(agent.id, { model: target, command: '', provider: 'codex' });
    if (agent.ptyId) state.setPendingRestart(agent.id, { at: now, reason: 'engine', now: true });
  }
}