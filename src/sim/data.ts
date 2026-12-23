import balanceJson from '../data/balance.json';
import heroesJson from '../data/heroes.json';
import enemiesJson from '../data/enemies.json';
import buildingsJson from '../data/buildings.json';
import resourcesJson from '../data/resources.json';
import gachaJson from '../data/gacha.json';
import traitsJson from '../data/traits.json';
import worldJson from '../data/world.json';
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
  desc?: string;
}
export interface BuildingDef {
  name: string;
  effect: string;
  cost: Partial<Resources>;
  attackBonus?: number;
  heroLevels?: number;
  healBonus?: number;
}

export const balance = balanceJson;
export const gacha = gachaJson;
export const traits = traitsJson;
export const world = worldJson;
export const greeds = balanceJson.greed as Record<Greed, { name: string; harvest: number; gauge: number; enemyPower: number }>;
export const heroes = heroesJson as HeroDef[];
export const enemies = enemiesJson.types as Record<string, EnemyDef>;
export const enemyAttackEvery = enemiesJson.attackEvery;
export const zones = enemiesJson.zones;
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
