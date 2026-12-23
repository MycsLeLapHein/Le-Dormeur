export type Resource = 'cristaux' | 'ecailles' | 'seve';
export type Resources = Record<Resource, number>;
export type Greed = 'prudent' | 'normal' | 'goinfre';
export type BuildingType = 'forge' | 'caserne' | 'infirmerie';

export interface Tile {
  unlocked: boolean;
  building: { type: BuildingType; level: number } | null;
}
/** Héros possédé. `hp` est une part de la vie maximale (0 à 1). */
export interface OwnedHero {
  id: string;
  hp: number;
}
export interface Fighter {
  id: string;
  hp: number;
  maxHp: number;
  atk: number;
  cooldown: number;
  spellCooldown: number;
  shield: number;
}
export interface Enemy {
  uid: number;
  type: string;
  hp: number;
  maxHp: number;
  dmg: number;
  cooldown: number;
}
export interface Hunt {
  time: number;
  greed: Greed;
  zone: number;
  fighters: Fighter[];
  enemies: Enemy[];
  loot: Resources;
  spawnIn: number;
  bossSpawned: boolean;
  bossKilled: boolean;
  nextUid: number;
}
export interface Report {
  outcome: 'victoire' | 'retour' | 'defaite';
  loot: Resources;
  newZone: boolean;
}
export interface AwakeningReport {
  lostLevels: number;
  lostBuildings: number;
  lostResources: Resources;
}
export interface GameState {
  version: 1;
  seed: number;
  resources: Resources;
  gauge: number;
  awakenings: number;
  greed: Greed;
  zone: number;
  zoneMax: number;
  tiles: Tile[];
  heroes: OwnedHero[];
  hunt: Hunt | null;
  report: Report | null;
  awakening: AwakeningReport | null;
}
export type GameEvent =
  | { kind: 'attack'; from: string; to: number; damage: number }
  | { kind: 'hurt'; to: string; from: number; damage: number }
  | { kind: 'heal'; to: string; amount: number }
  | { kind: 'spell'; from: string; name: string }
  | { kind: 'death'; uid: number }
  | { kind: 'huntEnd' }
  | { kind: 'awakening' };
