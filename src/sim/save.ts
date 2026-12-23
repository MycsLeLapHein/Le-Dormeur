import { balance, heroes, RESOURCE_IDS, zones } from './data';
import type { GameState } from './types';

export const serialize = (state: GameState): string => JSON.stringify(state);

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** Relit une sauvegarde ; lève une erreur si elle est abîmée. */
export function parseSave(text: string): GameState {
  const fail = () => new Error('Sauvegarde illisible ou incomplète.');
  let s: GameState;
  try {
    s = JSON.parse(text);
  } catch {
    throw fail();
  }
  const ok =
    s?.version === 1 &&
    [s.seed, s.gauge, s.awakenings, s.zone, s.zoneMax].every(isNumber) &&
    s.zoneMax < zones.length &&
    s.zone <= s.zoneMax &&
    s.greed in balance.greed &&
    RESOURCE_IDS.every((r) => isNumber(s.resources?.[r])) &&
    Array.isArray(s.tiles) &&
    s.tiles.length === balance.tiles.total &&
    s.tiles.every((t) => !t.building || (['forge', 'caserne', 'infirmerie'].includes(t.building.type) && isNumber(t.building.level))) &&
    Array.isArray(s.heroes) &&
    s.heroes.length > 0 &&
    s.heroes.every((h) => isNumber(h.hp) && heroes.some((d) => d.id === h.id));
  if (!ok) throw fail();
  return s;
}
