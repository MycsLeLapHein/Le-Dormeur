import { balance, heroes, BUILDING_IDS, GRAFT_IDS, RESOURCE_IDS, zones } from './data';
import { newGame } from './state';
import type { GameState } from './types';

export const serialize = (state: GameState): string => JSON.stringify(state);

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Ajoute à une sauvegarde de la phase 1 tout ce que la phase 2 a apporté. */
function migrate(old: any): any {
  if (old?.version !== 1 || !Array.isArray(old.heroes)) return old;
  const fresh = newGame(old.seed);
  return {
    ...fresh,
    ...old,
    version: 2,
    heroes: old.heroes.map((h: any) => ({ id: h.id, hp: h.hp, stars: 1, grafts: [], inTeam: true })),
    creaturesSeen: fresh.creaturesSeen,
    hunt: null,
    report: null,
  };
}

/** Relit une sauvegarde ; lève une erreur si elle est abîmée. */
export function parseSave(text: string): GameState {
  const fail = () => new Error('Sauvegarde illisible ou incomplète.');
  let s: GameState;
  try {
    s = migrate(JSON.parse(text));
  } catch {
    throw fail();
  }
  const ok =
    s?.version === 2 &&
    [s.seed, s.gauge, s.awakenings, s.zone, s.zoneMax, s.stardust, s.pearls, s.clock, s.huntsSinceDream, s.lullabyCooldown, s.bossKills, s.lastSeen].every(isNumber) &&
    s.zoneMax < zones.length &&
    s.zone <= s.zoneMax &&
    s.greed in balance.greed &&
    RESOURCE_IDS.every((r) => isNumber(s.resources?.[r])) &&
    GRAFT_IDS.every((g) => isNumber(s.grafts?.[g])) &&
    isNumber(s.pity?.rare) &&
    isNumber(s.pity?.epique) &&
    typeof s.kills === 'object' &&
    typeof s.bonds === 'object' &&
    Array.isArray(s.creaturesSeen) &&
    Array.isArray(s.tiles) &&
    s.tiles.length === balance.tiles.total &&
    s.tiles.every((t) => !t.building || (BUILDING_IDS.includes(t.building.type) && isNumber(t.building.level))) &&
    Array.isArray(s.heroes) &&
    s.heroes.length > 0 &&
    s.heroes.every((h) => isNumber(h.hp) && isNumber(h.stars) && Array.isArray(h.grafts) && h.grafts.every((g) => GRAFT_IDS.includes(g)) && heroes.some((d) => d.id === h.id));
  if (!ok) throw fail();
  return s;
}
