// Création d'une partie et calculs partagés par toute la simulation.
import { balance, buildings, curve, milestone, gacha, heroDef, heroes, talentNodes, traits, world, BUILDING_IDS, RESOURCE_IDS } from './data';
import type { BuildingType, GameState, GraftType, OwnedHero, Resources } from './types';

export const noResources = (): Resources => ({ cristaux: 0, ecailles: 0, seve: 0 });
export const ownedHero = (id: string, inTeam: boolean): OwnedHero => ({ id, hp: 1, stars: 1, grafts: [], inTeam });

export function newGame(seed = 1): GameState {
  return {
    version: 3,
    talents: {},
    talentPoints: 0,
    counters: { hunts: 0, pulls: 0, dreams: 0, moves: 0, bestZone: 1, bossZones: [] },
    claimed: [],
    produced: { ...noResources(), stardust: 0 },
    seed: seed >>> 0 || 1,
    resources: noResources(),
    stardust: gacha.startStardust,
    pearls: 0,
    gauge: 0,
    awakenings: 0,
    greed: 'prudent',
    zone: 0,
    zoneMax: 0,
    tiles: Array.from({ length: balance.tiles.total }, (_, i) => ({ unlocked: i < balance.tiles.start, building: null })),
    heroes: heroes.filter((h) => h.starter).map((h) => ownedHero(h.id, true)),
    grafts: { ecaille: 0, nerf: 0, oeil: 0 },
    pity: { rare: 0, epique: 0 },
    clock: 0,
    huntsSinceDream: 0,
    lullabyCooldown: 0,
    bossKills: 0,
    kills: {},
    creaturesSeen: [world.creatures[0].id],
    bonds: {},
    lastSeen: 0,
    hunt: null,
    report: null,
    awakening: null,
    offline: null,
  };
}

/** mulberry32 : le hasard avance avec la sauvegarde. */
export function random(state: GameState): number {
  state.seed = (state.seed + 0x6d2b79f5) >>> 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T>(state: GameState, list: T[]): T => list[Math.floor(random(state) * list.length)];

export const creature = (state: GameState) => world.creatures[state.awakenings % world.creatures.length];

export function buildingLevels(state: GameState, type: BuildingType): number {
  return state.tiles.reduce((sum, t) => sum + (t.building?.type === type ? t.building.level : 0), 0);
}
/** Total d'un bonus donné par l'arbre des talents. */
export const talent = (state: GameState, key: string): number =>
  talentNodes.reduce((sum, n) => sum + (n.bonus[key] ?? 0) * (state.talents[n.id] ?? 0), 0);

/** Paliers atteints : un tous les 25 niveaux. */
export const milestones = (level: number): number => Math.floor(level / milestone.every);
/** Ce qu'un bâtiment vaut vraiment : la production double à chaque palier, les autres effets gagnent 20 %. */
export function effectiveLevels(state: GameState, type: BuildingType): number {
  const level = buildingLevels(state, type);
  const def = buildings[type];
  const producer = Boolean(def.produces || def.stardustPerHour);
  return level * (producer ? milestone.production ** milestones(level) : 1 + milestone.effect * milestones(level));
}

export const heroLevel = (state: GameState): number => 1 + Math.floor(effectiveLevels(state, 'caserne') * (buildings.caserne.heroLevels ?? 0));
export const levelFactor = (state: GameState): number => 1 + (heroLevel(state) - 1) * balance.levels.statPerLevel;
export const teamSize = (state: GameState): number => {
  const barracks = buildingLevels(state, 'caserne');
  return 4 + heroes.filter((h) => h.unlockBarracks > 0 && h.unlockBarracks <= barracks).length;
};

const graftCount = (grafts: GraftType[], type: GraftType) => grafts.filter((g) => g === type).length;
export const overloaded = (grafts: GraftType[]): boolean => grafts.length > traits.overload.stable;

/** Ce qui renforce une fée, attaques, vie et sorts : niveau, étoiles et réveils traversés. */
export function heroScale(state: GameState, id: string): number {
  const stars = state.heroes.find((h) => h.id === id)?.stars ?? 1;
  return levelFactor(state) * (1 + (stars - 1) * gacha.statPerStar) * (1 + state.awakenings * curve.awakeningHeroBonus);
}

export function heroStats(state: GameState, id: string): { maxHp: number; atk: number } {
  const def = heroDef(id);
  const owned = state.heroes.find((h) => h.id === id);
  const grafts = owned?.grafts ?? [];
  const forge = 1 + effectiveLevels(state, 'forge') * (buildings.forge.attackBonus ?? 0);
  const temper = def.temperament === 'courageux' ? traits.temperaments.courageux.atk : def.temperament === 'avare' ? traits.temperaments.avare.atk : 1;
  const level = heroScale(state, id);
  return {
    maxHp: Math.round(def.hp * level * (1 + talent(state, 'hp') + (def.role === 'tank' ? talent(state, 'tankhp') : 0)) * (1 + graftCount(grafts, 'ecaille') * traits.grafts.ecaille.hp)),
    atk: def.atk * level * forge * temper * (1 + talent(state, 'atk') + (def.role === 'attaquant' ? talent(state, 'strikeatk') : def.role === 'recolteur' ? talent(state, 'gatheratk') : 0)) * (1 + graftCount(grafts, 'oeil') * traits.grafts.oeil.atk),
  };
}

export const canPay = (state: GameState, cost: Resources): boolean => RESOURCE_IDS.every((r) => state.resources[r] >= cost[r]);
export function pay(state: GameState, cost: Resources): boolean {
  if (!canPay(state, cost)) return false;
  for (const r of RESOURCE_IDS) state.resources[r] -= cost[r];
  return true;
}

/** Bonus qui monte vite au début puis de moins en moins : il approche 1 sans jamais l'atteindre. */
export const saturate = (level: number, half: number): number => level / (level + half);
export const healRate = (state: GameState): number => {
  const { healMax = 0, healHalf = 1 } = buildings.infirmerie;
  return balance.healing.ratePerSecond * (1 + healMax * saturate(effectiveLevels(state, 'infirmerie'), healHalf)) * (1 + talent(state, 'rest'));
};

/** Somme d'un effet chiffré sur tous les bâtiments. */
export const buildingTotal = (state: GameState, value: (type: (typeof BUILDING_IDS)[number]) => number): number =>
  BUILDING_IDS.reduce((sum, type) => sum + effectiveLevels(state, type) * value(type), 0);

export const bestiaryStars = (state: GameState): number =>
  Object.values(state.kills).reduce((sum, n) => sum + world.bestiary.milestones.filter((m) => n >= m).length, 0);
/** Bonus de récolte permanent : réveils, créature portée et bestiaire. */
export const harvestBonus = (state: GameState): number =>
  (1 + state.awakenings * balance.awakening.harvestBonus) * creature(state).harvest * (1 + bestiaryStars(state) * world.bestiary.harvestPerStar) *
  (1 + talent(state, 'loot')) *
  (1 + buildingTotal(state, (t) => buildings[t].harvestBonus ?? 0));
