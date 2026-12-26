import balanceJson from '../data/balance.json';
import heroesJson from '../data/heroes.json';
import enemiesJson from '../data/enemies.json';
import buildingsJson from '../data/buildings.json';
import resourcesJson from '../data/resources.json';
import gachaJson from '../data/gacha.json';
import traitsJson from '../data/traits.json';
import worldJson from '../data/world.json';
import talentsJson from '../data/talents.json';
import questsJson from '../data/quests.json';
import curveJson from '../data/curve.json';
import type { BuildingType, GraftType, Greed, Rarity, Resource, Resources, Temperament } from './types';

export interface HeroDef {
  id: string;
  name: string;
  role: 'tank' | 'attaquant' | 'soigneur' | 'recolteur';
  rarity: Rarity;
  temperament: Temperament;
  hp: number;
  atk: number;
  heal?: number;
  harvestBonus?: number;
  unlockBarracks: number;
  gacha: boolean;
  starter: boolean;
  spell: { name: string; kind: string; cooldown: number; power: number; duration?: number };
}
export interface EnemyDef {
  name: string;
  hp: number;
  dmg: number;
  loot: Partial<Resources>;
  ability?: string;
  speed?: number;
  desc?: string;
}
export interface BuildingDef {
  name: string;
  effect: string;
  cost: Partial<Resources>;
  attackBonus?: number;
  heroLevels?: number;
  harvestBonus?: number;
  stardustPerHour?: number;
  /** Condition de déblocage ; absente, le bâtiment est disponible dès le départ. */
  unlock?: { stat: string; goal: number; text: string };
  stardustBonus?: number;
  healMax?: number;
  healHalf?: number;
  produces?: Partial<Resources>;
}
export interface TalentNode {
  maxRank?: number;
  /** L'autre talent d'un choix : on ne peut prendre que l'un des deux. */
  excludes?: string;
  id: string;
  name: string;
  effect: string;
  requires: string | null;
  bonus: Partial<Record<string, number>>;
}
export interface QuestDef {
  id: string;
  text: string;
  stat: string;
  goal: number;
  reward: Partial<Resources> & { stardust?: number; talent?: number };
}

export const balance = balanceJson;
export const gacha = gachaJson;
export const traits = traitsJson;
export const world = worldJson;
export const talents = talentsJson as unknown as {
  maxRank: number;
  huntsPerPoint: number;
  awakeningPoints: number;
  firstBossPoints: number;
  branches: { id: string; name: string; nodes: TalentNode[] }[];
};
export const talentNodes = talents.branches.flatMap((b) => b.nodes);
export const quests = questsJson as QuestDef[];
export const maxBuildingLevel = buildingsJson.maxLevel;
export const buildingLevelCap = buildingsJson.levelCap;
export const milestone = buildingsJson.milestone;
export const demolishRefund = buildingsJson.demolishRefund;
export const greeds = balanceJson.greed as Record<Greed, { name: string; harvest: number; gauge: number; enemyPower: number }>;
export const heroes = heroesJson as HeroDef[];
export const enemies = enemiesJson.types as Record<string, EnemyDef>;
export const enemyAttackEvery = enemiesJson.attackEvery;
export const zones = enemiesJson.zones;
export const curve = curveJson;

const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X'];
/** Les zones ne s'arrêtent jamais : les cinq paysages reviennent, de plus en plus forts. */
export function zoneInfo(index: number) {
  const base = zones[index % zones.length];
  const cycle = Math.floor(index / zones.length);
  const mark = ROMAN[cycle] ?? ` ${cycle + 1}`;
  const { enemy, loot } = curve;
  return {
    name: base.name + mark,
    boss: base.boss + mark,
    mix: base.mix,
    /** Vie des parasites ; les dégâts montent un peu moins vite. */
    power: 1 + enemy.linear * index + enemy.square * index * index,
    loot: 1 + loot.linear * index + loot.square * index * index,
  };
}
export const buildings = buildingsJson.types as Record<BuildingType, BuildingDef>;
export const buildingGrowth = buildingsJson.costGrowth;
export const resources = resourcesJson as Record<Resource, { name: string; icon: string }>;
export const RESOURCE_IDS = Object.keys(resourcesJson) as Resource[];
export const BUILDING_IDS = Object.keys(buildingsJson.types) as BuildingType[];
export const GRAFT_IDS = Object.keys(traitsJson.grafts) as GraftType[];
export const RARITY_IDS = Object.keys(gachaJson.rarities) as Rarity[];

export function heroDef(id: string): HeroDef {
  const def = heroes.find((h) => h.id === id);
  if (!def) throw new Error(`Héros inconnu : ${id}`);
  return def;
}
