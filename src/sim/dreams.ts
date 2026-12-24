import { enemies, greeds, world, BUILDING_IDS } from './data';
import { buildingLevels, creature, talent } from './state';
import type { BuildingType, GameState, Greed } from './types';

/** Le bâtiment qui domine le village décide du rêve. */
export function dominantBuilding(state: GameState): BuildingType | null {
  let best: BuildingType | null = null;
  let levels = 0;
  // Seuls les bâtiments qui ont un boss de rêve comptent.
  for (const type of BUILDING_IDS.filter((t) => enemies[`reve-${t}`])) {
    const n = buildingLevels(state, type);
    if (n > levels) [best, levels] = [type, n];
  }
  return best;
}
export const huntsBeforeDream = (state: GameState): number => Math.max(0, world.dreams.everyHunts - state.huntsSinceDream);
export const dreamReady = (state: GameState): boolean => huntsBeforeDream(state) === 0 && dominantBuilding(state) !== null;

export const isNight = (state: GameState): boolean => state.clock % world.night.every >= world.night.every - world.night.duration;
/** Secondes avant le prochain début ou la fin de la nuit de rêve. */
export const nightChangeIn = (state: GameState): number => {
  const t = state.clock % world.night.every;
  const start = world.night.every - world.night.duration;
  return t < start ? start - t : world.night.every - t;
};

export const huntsBeforeWake = (state: GameState, greed: Greed): number =>
  Math.ceil((100 - state.gauge) / (greeds[greed].gauge * creature(state).gauge * (1 - talent(state, 'calm'))));
