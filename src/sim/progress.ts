// Arbre des talents et objectifs.
import { quests, talentNodes, talents, RESOURCE_IDS, type QuestDef, type TalentNode } from './data';
import type { GameState } from './types';

export function canLearn(state: GameState, node: TalentNode): boolean {
  return (
    (!state.hunt || state.auto === true) &&
    state.talentPoints > 0 &&
    (state.talents[node.id] ?? 0) < (node.maxRank ?? talents.maxRank) &&
    !(node.excludes && state.talents[node.excludes]) &&
    (!node.requires || (state.talents[node.requires] ?? 0) > 0)
  );
}
export function learn(state: GameState, id: string): boolean {
  const node = talentNodes.find((n) => n.id === id);
  if (!node || !canLearn(state, node)) return false;
  state.talentPoints--;
  state.talents[id] = (state.talents[id] ?? 0) + 1;
  return true;
}
/** Rend tous les points, gratuitement. */
export function resetTalents(state: GameState): boolean {
  if (state.hunt) return false;
  state.talentPoints += Object.values(state.talents).reduce((a, b) => a + b, 0);
  state.talents = {};
  return true;
}

export function questProgress(state: GameState, quest: QuestDef): number {
  const built = state.tiles.flatMap((t) => (t.building ? [t.building.level] : []));
  const values: Record<string, number> = {
    ...state.counters,
    bossZones: state.counters.bossZones.length,
    buildings: built.length,
    maxLevel: Math.max(0, ...built),
    bossKills: state.bossKills,
    heroes: state.heroes.length,
    awakenings: state.awakenings,
  };
  return Math.min(quest.goal, values[quest.stat] ?? 0);
}
/** Les trois prochains objectifs, ceux à réclamer en premier. */
export function openQuests(state: GameState): QuestDef[] {
  const done = (q: QuestDef) => Number(questProgress(state, q) >= q.goal);
  return quests
    .filter((q) => !state.claimed.includes(q.id))
    .sort((a, b) => done(b) - done(a))
    .slice(0, 3);
}
export function claim(state: GameState, id: string): boolean {
  const quest = quests.find((q) => q.id === id);
  if (!quest || state.claimed.includes(id) || questProgress(state, quest) < quest.goal) return false;
  state.claimed.push(id);
  for (const r of RESOURCE_IDS) state.resources[r] += quest.reward[r] ?? 0;
  state.stardust += quest.reward.stardust ?? 0;
  state.talentPoints += quest.reward.talent ?? 0;
  return true;
}
