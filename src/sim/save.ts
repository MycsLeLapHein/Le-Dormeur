import { balance, heroes, BUILDING_IDS, GRAFT_IDS, RESOURCE_IDS, zones } from './data';
import { newGame } from './state';
import type { GameState } from './types';

export const serialize = (state: GameState): string => JSON.stringify(state);

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Met à niveau les sauvegardes des phases précédentes, sans rien faire perdre. */
function migrate(old: any): any {
  if ((old?.version !== 1 && old?.version !== 2) || !Array.isArray(old.heroes) || !Array.isArray(old.tiles)) return old;
  const fresh = newGame(old.seed);
  const s = {
    ...fresh,
    ...old,
    version: 3,
    tiles: fresh.tiles.map((t, i) => old.tiles[i] ?? t),
    counters: { ...fresh.counters, bestZone: (old.zoneMax ?? 0) + 1, hunts: old.bossKills ?? 0 },
  };
  if (old.version === 1) {
    s.heroes = old.heroes.map((h: any) => ({ id: h.id, hp: h.hp, stars: 1, grafts: [], inTeam: true }));
    s.creaturesSeen = fresh.creaturesSeen;
    s.hunt = null;
    s.report = null;
  }
  return s;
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
    s?.version === 3 &&
    [s.seed, s.gauge, s.awakenings, s.zone, s.zoneMax, s.stardust, s.pearls, s.clock, s.huntsSinceDream, s.lullabyCooldown, s.bossKills, s.lastSeen].every(isNumber) &&
    s.zoneMax < zones.length &&
    s.zone <= s.zoneMax &&
    s.greed in balance.greed &&
    RESOURCE_IDS.every((r) => isNumber(s.resources?.[r])) &&
    GRAFT_IDS.every((g) => isNumber(s.grafts?.[g])) &&
    isNumber(s.pity?.rare) &&
    isNumber(s.pity?.epique) &&
    isNumber(s.talentPoints) &&
    typeof s.talents === 'object' &&
    Array.isArray(s.claimed) &&
    Array.isArray(s.counters?.bossZones) &&
    [...RESOURCE_IDS, 'stardust' as const].every((r) => isNumber(s.produced?.[r])) &&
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
