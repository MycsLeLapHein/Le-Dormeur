import { balance, buildingGrowth, buildingLevelCap, buildings, curve, demolishRefund, heroes, maxBuildingLevel, world, BUILDING_IDS, RESOURCE_IDS } from './data';
import { buildingLevels, effectiveLevels, canPay, heroStats, noResources, ownedHero, pay, saturate, talent, teamSize } from './state';
import type { BuildingType, GameState, Resources } from './types';

function scaled(cost: Partial<Resources>, factor: number): Resources {
  const out = noResources();
  for (const r of RESOURCE_IDS) out[r] = Math.round((cost[r] ?? 0) * factor);
  return out;
}
export function buildingCost(type: BuildingType, currentLevel: number): Resources {
  // Passé le niveau 10, les prix montent moins vite pour que la progression continue.
  const { fromLevel, factor } = curve.buildingLateGrowth;
  const early = Math.min(currentLevel, fromLevel - 1);
  return scaled(buildings[type].cost, buildingGrowth ** early * factor ** (currentLevel - early));
}
/** Les zones atteintes permettent de monter les bâtiments plus haut. */
export function levelCap(state: GameState): number {
  const { start, step, everyZones } = buildingLevelCap;
  return Math.min(maxBuildingLevel, start + step * Math.floor(Math.max(0, state.counters.bestZone - 1) / everyZones));
}

/** Prix réellement payé, talents compris. */
export function priceOf(state: GameState, type: BuildingType, level: number): Resources {
  return scaled(buildingCost(type, level), 1 - talent(state, 'cost'));
}

export function tileCost(state: GameState): Resources {
  const bought = state.tiles.filter((t) => t.unlocked).length - balance.tiles.start;
  return scaled(balance.tiles.cost, balance.tiles.costGrowth ** bought * (1 - talent(state, 'tile')));
}

export function unlockTile(state: GameState, index: number): boolean {
  const tile = state.tiles[index];
  if (!tile || tile.unlocked || !pay(state, tileCost(state))) return false;
  tile.unlocked = true;
  return true;
}

export function isAvailable(state: GameState, type: BuildingType): boolean {
  const rule = buildings[type].unlock;
  if (!rule || state.unlocked?.includes(type) || state.tiles.some((t) => t.building?.type === type)) return true;
  // Une partie qui a déjà connu un réveil a forcément vu la jauge au maximum.
  if (rule.stat === 'gauge') return state.gauge >= rule.goal || state.awakenings > 0;
  const values: Record<string, number> = { hunts: state.counters.hunts, bestZone: state.counters.bestZone, awakenings: state.awakenings };
  return values[rule.stat] >= rule.goal;
}

/** Retient les bâtiments débloqués. */
export function rememberUnlocks(state: GameState): void {
  const known = state.unlocked ?? [];
  const fresh = BUILDING_IDS.filter((type) => buildings[type].unlock && !known.includes(type) && isAvailable(state, type));
  // Ajoutés à la fin : l'interface annonce les derniers arrivés.
  if (fresh.length > 0 || !state.unlocked) state.unlocked = [...known, ...fresh];
}

/** Construit sur une case vide, ou améliore le bâtiment déjà présent. */
export function build(state: GameState, index: number, type: BuildingType): boolean {
  const tile = state.tiles[index];
  if (!tile?.unlocked || (tile.building && tile.building.type !== type)) return false;
  const level = tile.building?.level ?? 0;
  // Un seul bâtiment de chaque sorte : on l'améliore au lieu d'en construire un autre.
  if (!tile.building && state.tiles.some((t) => t.building?.type === type)) return false;
  if (!isAvailable(state, type) || level >= levelCap(state) || !pay(state, priceOf(state, type, level))) return false;
  tile.building = { type, level: level + 1 };
  // Agrandir le village berce un peu la bête.
  state.gauge = Math.max(0, state.gauge - balance.gauge.buildRelief);
  recruit(state);
  return true;
}

/** Déplace un bâtiment ; deux bâtiments échangent leurs places. */
export function moveBuilding(state: GameState, from: number, to: number): boolean {
  const a = state.tiles[from];
  const b = state.tiles[to];
  if (from === to || !a?.building || !b?.unlocked) return false;
  [a.building, b.building] = [b.building, a.building];
  state.counters.moves++;
  return true;
}

/** Part des ressources dépensées qui revient à la démolition. */
export function demolishGain(state: GameState, index: number): Resources {
  const building = state.tiles[index]?.building;
  const out = noResources();
  if (!building) return out;
  for (let level = 0; level < building.level; level++) {
    const cost = priceOf(state, building.type, level);
    for (const r of RESOURCE_IDS) out[r] += Math.floor(cost[r] * demolishRefund);
  }
  return out;
}
export function demolish(state: GameState, index: number): boolean {
  const tile = state.tiles[index];
  if (!tile?.building) return false;
  rememberUnlocks(state);
  const gain = demolishGain(state, index);
  for (const r of RESOURCE_IDS) state.resources[r] += gain[r];
  tile.building = null;
  return true;
}

export const teamCount = (state: GameState): number => state.heroes.filter((h) => h.inTeam).length;

/** La caserne fait venir des héros supplémentaires. */
function recruit(state: GameState): void {
  const barracks = buildingLevels(state, 'caserne');
  for (const def of heroes) {
    if (def.unlockBarracks > 0 && def.unlockBarracks <= barracks && !state.heroes.some((h) => h.id === def.id)) {
      state.heroes.push(ownedHero(def.id, teamCount(state) < teamSize(state)));
    }
  }
}

export function toggleTeam(state: GameState, id: string): boolean {
  const hero = state.heroes.find((h) => h.id === id);
  if (!hero || state.hunt) return false;
  if (hero.inTeam ? teamCount(state) <= 1 : teamCount(state) >= teamSize(state)) return false;
  hero.inTeam = !hero.inTeam;
  return true;
}

export function instantHealCost(state: GameState): number {
  const missing = state.heroes.reduce((sum, h) => sum + (1 - h.hp) * heroStats(state, h.id).maxHp, 0);
  return Math.ceil(missing / balance.healing.hpPerSeve);
}
export function instantHeal(state: GameState): boolean {
  const cost = { ...noResources(), seve: instantHealCost(state) };
  if (state.hunt || cost.seve === 0 || !pay(state, cost)) return false;
  for (const h of state.heroes) h.hp = 1;
  return true;
}

export const lullabyCalm = (state: GameState): number => {
  const level = effectiveLevels(state, 'berceuse');
  const { calm, calmMax, calmHalf } = world.lullaby;
  if (!level) return 0;
  const full = calm + (calmMax - calm) * saturate(level - 1, calmHalf) + talent(state, 'lullaby');
  const { wear, minShare } = world.lullaby;
  return Math.round(full * Math.max(minShare, wear ** (state.songs ?? 0)));
};
/** Une berceuse mieux construite se rechante plus vite. */
export const lullabyCooldown = (state: GameState): number => {
  const { cooldown, cooldownGain, calmHalf } = world.lullaby;
  return Math.round(cooldown - cooldownGain * saturate(Math.max(0, effectiveLevels(state, 'berceuse') - 1), calmHalf));
};
export const canSing = (state: GameState): boolean =>
  lullabyCalm(state) > 0 && state.lullabyCooldown <= 0 && state.gauge > 0 && canPay(state, { ...noResources(), seve: world.lullaby.seve });
export function sing(state: GameState): boolean {
  if (!canSing(state)) return false;
  pay(state, { ...noResources(), seve: world.lullaby.seve });
  state.gauge = Math.max(0, state.gauge - lullabyCalm(state));
  state.lullabyCooldown = lullabyCooldown(state);
  state.songs = (state.songs ?? 0) + 1;
  return true;
}
