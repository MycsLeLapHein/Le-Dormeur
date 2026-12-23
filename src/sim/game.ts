// Simulation pure : aucune dépendance à l'affichage, hasard reproductible.
import { balance, buildingGrowth, buildings, enemies, enemyAttackEvery, greeds, heroDef, heroes, RESOURCE_IDS, zones } from './data';
import type { BuildingType, Enemy, Fighter, GameEvent, GameState, Greed, Report, Resources } from './types';

export const noResources = (): Resources => ({ cristaux: 0, ecailles: 0, seve: 0 });

export function newGame(seed = 1): GameState {
  return {
    version: 1,
    seed: seed >>> 0 || 1,
    resources: noResources(),
    gauge: 0,
    awakenings: 0,
    greed: 'prudent',
    zone: 0,
    zoneMax: 0,
    tiles: Array.from({ length: balance.tiles.total }, (_, i) => ({ unlocked: i < balance.tiles.start, building: null })),
    heroes: heroes.filter((h) => h.unlockBarracks === 0).map((h) => ({ id: h.id, hp: 1 })),
    hunt: null,
    report: null,
    awakening: null,
  };
}

/** mulberry32 : le hasard avance avec la sauvegarde. */
function random(state: GameState): number {
  state.seed = (state.seed + 0x6d2b79f5) >>> 0;
  let t = state.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- Village ----------

export function buildingLevels(state: GameState, type: BuildingType): number {
  return state.tiles.reduce((sum, t) => sum + (t.building?.type === type ? t.building.level : 0), 0);
}
export const heroLevel = (state: GameState): number => 1 + buildingLevels(state, 'caserne') * (buildings.caserne.heroLevels ?? 0);

export function heroStats(state: GameState, id: string): { maxHp: number; atk: number } {
  const def = heroDef(id);
  const level = 1 + (heroLevel(state) - 1) * balance.levels.statPerLevel;
  const forge = 1 + buildingLevels(state, 'forge') * (buildings.forge.attackBonus ?? 0);
  return { maxHp: Math.round(def.hp * level), atk: def.atk * level * forge };
}

function scaled(cost: Partial<Resources>, factor: number): Resources {
  const out = noResources();
  for (const r of RESOURCE_IDS) out[r] = Math.round((cost[r] ?? 0) * factor);
  return out;
}
export const buildingCost = (type: BuildingType, currentLevel: number): Resources =>
  scaled(buildings[type].cost, buildingGrowth ** currentLevel);
export function tileCost(state: GameState): Resources {
  const bought = state.tiles.filter((t) => t.unlocked).length - balance.tiles.start;
  return scaled(balance.tiles.cost, balance.tiles.costGrowth ** bought);
}
export const canPay = (state: GameState, cost: Resources): boolean => RESOURCE_IDS.every((r) => state.resources[r] >= cost[r]);
function pay(state: GameState, cost: Resources): boolean {
  if (!canPay(state, cost)) return false;
  for (const r of RESOURCE_IDS) state.resources[r] -= cost[r];
  return true;
}

export function unlockTile(state: GameState, index: number): boolean {
  const tile = state.tiles[index];
  if (!tile || tile.unlocked || !pay(state, tileCost(state))) return false;
  tile.unlocked = true;
  return true;
}

/** Construit sur une case vide, ou améliore le bâtiment déjà présent. */
export function build(state: GameState, index: number, type: BuildingType): boolean {
  const tile = state.tiles[index];
  if (!tile?.unlocked || (tile.building && tile.building.type !== type)) return false;
  const level = tile.building?.level ?? 0;
  if (!pay(state, buildingCost(type, level))) return false;
  tile.building = { type, level: level + 1 };
  recruit(state);
  return true;
}

function recruit(state: GameState): void {
  const barracks = buildingLevels(state, 'caserne');
  for (const def of heroes) {
    if (def.unlockBarracks <= barracks && !state.heroes.some((h) => h.id === def.id)) {
      state.heroes.push({ id: def.id, hp: 1 });
    }
  }
}

// ---------- Soins ----------

export const healRate = (state: GameState): number =>
  balance.healing.ratePerSecond * (1 + buildingLevels(state, 'infirmerie') * (buildings.infirmerie.healBonus ?? 0));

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

// ---------- Chasse ----------

export const readyHeroes = (state: GameState) => state.heroes.filter((h) => h.hp >= balance.hunt.minHpToJoin);

export function startHunt(state: GameState): boolean {
  const team = readyHeroes(state);
  if (state.hunt || team.length === 0) return false;
  const fighters: Fighter[] = team.map((h) => {
    const { maxHp, atk } = heroStats(state, h.id);
    return { id: h.id, hp: h.hp * maxHp, maxHp, atk, cooldown: random(state), spellCooldown: heroDef(h.id).spell.cooldown / 2, shield: 0 };
  });
  state.hunt = {
    time: 0,
    greed: state.greed,
    zone: state.zone,
    fighters,
    enemies: [],
    loot: noResources(),
    spawnIn: 0.5,
    bossSpawned: false,
    bossKilled: false,
    nextUid: 1,
  };
  state.report = null;
  return true;
}

function spawn(state: GameState, type: string): void {
  const hunt = state.hunt!;
  const def = enemies[type];
  const power = zones[hunt.zone].power * greeds[hunt.greed].enemyPower;
  const maxHp = Math.round(def.hp * power * (1 + state.awakenings * balance.awakening.enemyHpBonus));
  hunt.enemies.push({ uid: hunt.nextUid++, type, hp: maxHp, maxHp, dmg: def.dmg * power, cooldown: enemyAttackEvery });
}

export function lootMultiplier(state: GameState, greed: Greed, zone: number, harvester: boolean): number {
  const bonus = harvester ? heroes.find((h) => h.role === 'recolteur')!.harvestBonus! : 0;
  return greeds[greed].harvest * zones[zone].loot * (1 + bonus) * (1 + state.awakenings * balance.awakening.harvestBonus);
}

function strike(state: GameState, from: Fighter, target: Enemy, damage: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  if (target.hp <= 0) return;
  target.hp -= damage;
  events.push({ kind: 'attack', from: from.id, to: target.uid, damage });
  if (target.hp > 0) return;
  const harvester = hunt.fighters.some((f) => f.hp > 0 && heroDef(f.id).role === 'recolteur');
  const mult = lootMultiplier(state, hunt.greed, hunt.zone, harvester);
  const loot = enemies[target.type].loot;
  for (const r of RESOURCE_IDS) hunt.loot[r] += (loot[r] ?? 0) * mult;
  if (target.type === 'boss') hunt.bossKilled = true;
  events.push({ kind: 'death', uid: target.uid });
}

function heal(target: Fighter, amount: number, events: GameEvent[]): void {
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0) return;
  target.hp += healed;
  events.push({ kind: 'heal', to: target.id, amount: healed });
}

function weakest(fighters: Fighter[]): Fighter | undefined {
  return fighters.filter((f) => f.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
}

function heroTurn(state: GameState, f: Fighter, dt: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  const def = heroDef(f.id);
  f.cooldown -= dt;
  f.spellCooldown -= dt;
  f.shield = Math.max(0, f.shield - dt);
  const alive = () => hunt.enemies.filter((e) => e.hp > 0);
  const target = alive()[0];

  if (f.spellCooldown <= 0 && target) {
    const { kind, power, cooldown, duration, name } = def.spell;
    f.spellCooldown = cooldown;
    events.push({ kind: 'spell', from: f.id, name });
    if (kind === 'shield') f.shield = duration ?? 0;
    if (kind === 'strike') strike(state, f, target, f.atk * power, events);
    if (kind === 'net') for (const e of alive()) strike(state, f, e, f.atk * power, events);
    if (kind === 'rain') {
      const amount = (def.heal ?? 0) * power * (1 + (heroLevel(state) - 1) * balance.levels.statPerLevel);
      for (const ally of hunt.fighters) if (ally.hp > 0) heal(ally, amount, events);
    }
  }

  if (f.cooldown > 0) return;
  if (def.heal) {
    const ally = weakest(hunt.fighters);
    if (ally && ally.hp < ally.maxHp * 0.85) {
      f.cooldown = 2;
      heal(ally, def.heal * (1 + (heroLevel(state) - 1) * balance.levels.statPerLevel), events);
      return;
    }
  }
  const next = alive()[0];
  if (!next) return;
  f.cooldown = 1;
  strike(state, f, next, f.atk, events);
}

function enemyTurn(state: GameState, e: Enemy, dt: number, events: GameEvent[]): void {
  e.cooldown -= dt;
  if (e.cooldown > 0) return;
  const hunt = state.hunt!;
  const alive = hunt.fighters.filter((f) => f.hp > 0);
  if (alive.length === 0) return;
  e.cooldown = enemyAttackEvery;
  // Les tanks attirent la plupart des coups.
  const tanks = alive.filter((f) => heroDef(f.id).role === 'tank');
  const pool = tanks.length > 0 && random(state) < 0.7 ? tanks : alive;
  const target = pool[Math.floor(random(state) * pool.length)];
  const shield = target.shield > 0 ? heroDef(target.id).spell.power : 0;
  const damage = e.dmg * (1 - shield);
  target.hp = Math.max(0, target.hp - damage);
  events.push({ kind: 'hurt', to: target.id, from: e.uid, damage });
}

function endHunt(state: GameState, defeated: boolean, events: GameEvent[]): void {
  const hunt = state.hunt!;
  const loot = noResources();
  for (const r of RESOURCE_IDS) {
    loot[r] = Math.round(hunt.loot[r] * (defeated ? balance.hunt.defeatLootKept : 1));
    state.resources[r] += loot[r];
  }
  for (const f of hunt.fighters) {
    const owned = state.heroes.find((h) => h.id === f.id)!;
    owned.hp = Math.max(0, Math.min(1, f.hp / f.maxHp));
  }
  let newZone = false;
  if (hunt.bossKilled && hunt.zone === state.zoneMax && state.zoneMax < zones.length - 1) {
    state.zoneMax++;
    newZone = true;
  }
  const outcome: Report['outcome'] = defeated ? 'defaite' : hunt.bossKilled ? 'victoire' : 'retour';
  state.report = { outcome, loot, newZone };
  state.hunt = null;
  events.push({ kind: 'huntEnd' });
}

// ---------- Réveil ----------

/** Détruit une partie du village, garde les héros et passe à une créature plus grosse. */
export function awaken(state: GameState): void {
  const kept = balance.awakening.keptShare;
  let lostLevels = 0;
  let lostBuildings = 0;
  for (const tile of state.tiles) {
    if (!tile.building) continue;
    const level = Math.floor(tile.building.level * kept);
    lostLevels += tile.building.level - level;
    if (level === 0) {
      tile.building = null;
      lostBuildings++;
    } else tile.building.level = level;
  }
  const lostResources = noResources();
  for (const r of RESOURCE_IDS) {
    lostResources[r] = state.resources[r] - Math.floor(state.resources[r] * kept);
    state.resources[r] -= lostResources[r];
  }
  for (const h of state.heroes) h.hp = 1;
  state.awakenings++;
  state.gauge = 0;
  state.zone = 0;
  state.zoneMax = 0;
  state.greed = 'prudent';
  state.hunt = null;
  state.report = null;
  state.awakening = { lostLevels, lostBuildings, lostResources };
}

// ---------- Temps ----------

export function step(state: GameState, dt: number): GameEvent[] {
  const events: GameEvent[] = [];
  const hunt = state.hunt;
  // Les héros restés au village se soignent.
  const away = new Set(hunt?.fighters.map((f) => f.id));
  for (const h of state.heroes) if (!away.has(h.id)) h.hp = Math.min(1, h.hp + healRate(state) * dt);

  if (!hunt) {
    state.gauge = Math.max(0, state.gauge - balance.gauge.decayPerSecond * dt);
    return events;
  }

  hunt.time += dt;
  state.gauge += (greeds[hunt.greed].gauge / balance.hunt.duration) * dt;
  if (state.gauge >= balance.gauge.max - 1e-6) {
    awaken(state);
    events.push({ kind: 'awakening' });
    return events;
  }

  hunt.spawnIn -= dt;
  if (!hunt.bossSpawned && hunt.time >= balance.hunt.bossAt) {
    hunt.bossSpawned = true;
    spawn(state, 'boss');
  } else if (!hunt.bossSpawned && hunt.spawnIn <= 0 && hunt.enemies.length < balance.hunt.maxEnemies) {
    const mix = zones[hunt.zone].mix;
    spawn(state, mix[Math.floor(random(state) * mix.length)]);
    hunt.spawnIn = balance.hunt.spawnEvery;
  }

  for (const f of hunt.fighters) if (f.hp > 0) heroTurn(state, f, dt, events);
  hunt.enemies = hunt.enemies.filter((e) => e.hp > 0);
  for (const e of hunt.enemies) enemyTurn(state, e, dt, events);

  if (hunt.fighters.every((f) => f.hp <= 0)) endHunt(state, true, events);
  else if (hunt.time >= balance.hunt.duration - 1e-6) endHunt(state, false, events);
  return events;
}
