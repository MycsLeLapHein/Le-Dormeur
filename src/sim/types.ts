export type Resource = 'cristaux' | 'ecailles' | 'seve';
export type Resources = Record<Resource, number>;
export type Greed = 'prudent' | 'normal' | 'goinfre';
export type BuildingType = 'forge' | 'caserne' | 'infirmerie' | 'berceuse' | 'observatoire' | 'mine' | 'atelier' | 'verger' | 'fontaine' | 'lanterne';
export type Rarity = 'commun' | 'rare' | 'epique' | 'legendaire';
export type Temperament = 'courageux' | 'peureux' | 'avare' | 'protecteur';
export type GraftType = 'ecaille' | 'nerf' | 'oeil';

export interface Tile {
  unlocked: boolean;
  building: { type: BuildingType; level: number } | null;
}
/** Héros possédé. `hp` est une part de la vie maximale (0 à 1). */
export interface OwnedHero {
  id: string;
  hp: number;
  stars: number;
  grafts: GraftType[];
  inTeam: boolean;
}
export interface Fighter {
  id: string;
  hp: number;
  maxHp: number;
  atk: number;
  grafts: GraftType[];
  cooldown: number;
  spellCooldown: number;
  shield: number;
  asleep: number;
}
export interface Enemy {
  uid: number;
  type: string;
  hp: number;
  maxHp: number;
  dmg: number;
  cooldown: number;
  abilityCooldown: number;
  /** Secondes avant d'être en place : ni cible ni attaquant tant que le joueur ne l'a pas vu entrer. */
  arriving?: number;
}
export interface Hunt {
  time: number;
  greed: Greed;
  zone: number;
  /** Type de bâtiment dont on affronte le rêve, ou null pour une chasse normale. */
  dream: BuildingType | null;
  fighters: Fighter[];
  enemies: Enemy[];
  loot: Resources;
  spawnIn: number;
  duoIn: number;
  bossSpawned: boolean;
  /** Monstres ordinaires déjà entrés. */
  spawned?: number;
  bossKilled: boolean;
  nextUid: number;
}
export interface Report {
  outcome: 'victoire' | 'retour' | 'defaite' | 'reve' | 'reve-rate';
  loot: Resources;
  newZone: boolean;
  stardust: number;
  pearls: number;
  graft: GraftType | null;
}
export interface AwakeningReport {
  lostLevels: number;
  lostBuildings: number;
  lostResources: Resources;
  stardust: number;
}
export interface OfflineReport {
  seconds: number;
  loot: Resources;
  stardust: number;
  gaugeBefore: number;
  gaugeAfter: number;
  events: string[];
}
export interface GameState {
  version: 3;
  talents: Record<string, number>;
  talentPoints: number;
  /** Compteurs utilisés par les objectifs. */
  counters: { hunts: number; pulls: number; dreams: number; moves: number; bestZone: number; bossZones: number[] };
  claimed: string[];
  /** Fractions de production pas encore versées. */
  produced: Resources & { stardust: number };
  seed: number;
  resources: Resources;
  stardust: number;
  pearls: number;
  gauge: number;
  awakenings: number;
  greed: Greed;
  zone: number;
  zoneMax: number;
  tiles: Tile[];
  heroes: OwnedHero[];
  grafts: Record<GraftType, number>;
  pity: { rare: number; epique: number };
  /** Secondes de jeu actif : rythme la nuit de rêve. */
  clock: number;
  huntsSinceDream: number;
  lullabyCooldown: number;
  bossKills: number;
  kills: Record<string, number>;
  creaturesSeen: string[];
  bonds: Record<string, number>;
  /** Heure (ms) de la dernière présence, tenue par l'interface. */
  lastSeen: number;
  hunt: Hunt | null;
  /** Combats en vitesse ×2 (débloqué au premier réveil). */
  fast?: boolean;
  /** Victoires contre le boss de la dernière zone ouverte. */
  zoneWins?: number;
  /** Berceuses chantées depuis le dernier réveil : la bête s'y habitue. */
  songs?: number;
  /** Chasse en continu : pause restante, rêve demandé, séries de défaites et de victoires. */
  auto?: boolean;
  wait?: number;
  dreamQueued?: boolean;
  lostRow?: number;
  retreatWins?: number;
  /** Ajustement automatique de la difficulté (1 par défaut) et série en cours. */
  assist?: number;
  streak?: number;
  /** Bâtiments déjà débloqués : un déblocage ne se reperd pas. */
  unlocked?: BuildingType[];
  report: Report | null;
  awakening: AwakeningReport | null;
  offline: OfflineReport | null;
}
export type GameEvent =
  | { kind: 'attack'; from: string; to: number; damage: number }
  | { kind: 'hurt'; to: string; from: number; damage: number }
  | { kind: 'heal'; to: string; amount: number }
  | { kind: 'spell'; from: string; name: string }
  | { kind: 'status'; to: string; name: string }
  | { kind: 'death'; uid: number }
  | { kind: 'huntEnd' }
  | { kind: 'awakening' };
