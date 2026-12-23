import balanceJson from '../data/balance.json';
import heroesJson from '../data/heroes.json';
import enemiesJson from '../data/enemies.json';
import buildingsJson from '../data/buildings.json';
import resourcesJson from '../data/resources.json';
import type { BuildingType, Greed, Resource, Resources } from './types';

export interface HeroDef {
  id: string;
  name: string;
  role: 'tank' | 'attaquant' | 'soigneur' | 'recolteur';
  hp: number;
  atk: number;
  heal?: number;
  harvestBonus?: number;
  unlockBarracks: number;
  spell: { name: string; kind: string; cooldown: number; power: number; duration?: number };
}
export interface EnemyDef {
  name: string;
  hp: number;
  dmg: number;
  loot: Partial<Resources>;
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
export const greeds = balanceJson.greed as Record<Greed, { name: string; harvest: number; gauge: number; enemyPower: number }>;
export const heroes = heroesJson as HeroDef[];
export const enemies = enemiesJson.types as Record<string, EnemyDef>;
export const enemyAttackEvery = enemiesJson.attackEvery;
export const zones = enemiesJson.zones;
export const buildings = buildingsJson.types as Record<BuildingType, BuildingDef>;
export const buildingGrowth = buildingsJson.costGrowth;
export const resources = resourcesJson as Record<Resource, { name: string; icon: string }>;
export const RESOURCE_IDS = Object.keys(resourcesJson) as Resource[];

export function heroDef(id: string): HeroDef {
  const def = heroes.find((h) => h.id === id);
  if (!def) throw new Error(`Héros inconnu : ${id}`);
  return def;
}
