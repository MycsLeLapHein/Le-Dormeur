// Déroulé d'une chasse ou d'un combat de rêve : tout est automatique.
import { balance, buildings, curve, enemies, enemyAttackEvery, greeds, heroDef, heroes, talents, traits, world, zoneInfo, GRAFT_IDS, RESOURCE_IDS } from './data';
import { adjustDifficulty, assist, catchUp, enemyScale, toughGroup } from './difficulty';
import { dominantBuilding, dreamReady, isNight } from './dreams';
import { buildingTotal, creature, harvestBonus, heroScale, heroStats, noResources, overloaded, pick, random, talent } from './state';
import type { BuildingType, Enemy, Fighter, GameEvent, GameState, Greed, Report } from './types';

export const readyHeroes = (state: GameState) => state.heroes.filter((h) => h.inTeam && h.hp >= balance.hunt.minHpToJoin);
export const bondKey = (a: string, b: string): string => [a, b].sort().join('|');

function begin(state: GameState, dream: BuildingType | null): boolean {
  const team = readyHeroes(state);
  if (state.hunt || team.length === 0) return false;
  const fighters: Fighter[] = team.map((h) => {
    const { maxHp, atk } = heroStats(state, h.id);
    return { id: h.id, hp: h.hp * maxHp, maxHp, atk, grafts: [...h.grafts], cooldown: random(state), spellCooldown: (heroDef(h.id).spell.cooldown * (1 - talent(state, 'spell'))) / 2, shield: 0, asleep: 0 };
  });
  state.hunt = {
    time: 0,
    greed: dream ? 'prudent' : state.greed,
    zone: state.zone,
    dream,
    fighters,
    enemies: [],
    loot: noResources(),
    spawnIn: 0.5,
    duoIn: traits.bond.every / 2,
    bossSpawned: false,
    bossKilled: false,
    nextUid: 1,
  };
  state.report = null;
  return true;
}
export const startHunt = (state: GameState): boolean => begin(state, null);
export const startDream = (state: GameState): boolean => dreamReady(state) && begin(state, dominantBuilding(state));

function spawn(state: GameState, type: string): void {
  const hunt = state.hunt!;
  const def = enemies[type];
  const scale = enemyScale(state, hunt.zone, hunt.greed, Boolean(hunt.dream));
  const maxHp = Math.round(def.hp * scale.hp * creature(state).enemyHp);
  hunt.enemies.push({ uid: hunt.nextUid++, type, hp: maxHp, maxHp, dmg: def.dmg * scale.dmg, cooldown: enemyAttackEvery, abilityCooldown: 5, arriving: balance.hunt.enemyArrival });
}

export function lootMultiplier(state: GameState, greed: Greed, zone: number, harvester: number): number {
  // Des ennemis corsés par l'ajustement rapportent davantage (jamais moins quand il aide).
  return greeds[greed].harvest * zoneInfo(zone).loot * Math.max(1, assist(state)) * Math.max(1, catchUp(state, zone)) * (toughGroup(state) ? curve.tough.loot : 1) * (1 + harvester) * harvestBonus(state);
}
/** Meilleur bonus de récolteur parmi les héros donnés. */
export const harvesterBonus = (ids: string[]): number => Math.max(0, ...ids.map((id) => heroes.find((h) => h.id === id)?.harvestBonus ?? 0));

const present = (e: Enemy) => e.hp > 0 && !e.arriving;

const isBoss = (type: string) => type === 'boss' || type.startsWith('reve-');

function strike(state: GameState, from: Fighter, target: Enemy, damage: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  if (target.hp <= 0) return;
  target.hp -= damage;
  events.push({ kind: 'attack', from: from.id, to: target.uid, damage });
  if (target.hp > 0) return;
  const harvester = harvesterBonus(hunt.fighters.filter((f) => f.hp > 0).map((f) => f.id));
  const greedy = heroDef(from.id).temperament === 'avare' ? traits.temperaments.avare.loot : 0;
  const mult = lootMultiplier(state, hunt.greed, hunt.zone, harvester) * (1 + greedy) * (isBoss(target.type) ? 1 + talent(state, 'bossloot') : 1);
  const loot = enemies[target.type].loot;
  for (const r of RESOURCE_IDS) hunt.loot[r] += (loot[r] ?? 0) * mult;
  state.kills[target.type] = (state.kills[target.type] ?? 0) + 1;
  if (isBoss(target.type)) hunt.bossKilled = true;
  events.push({ kind: 'death', uid: target.uid });
}

function heal(target: Fighter, amount: number, events: GameEvent[]): void {
  const healed = Math.min(amount, target.maxHp - target.hp);
  if (healed <= 0) return;
  target.hp += healed;
  events.push({ kind: 'heal', to: target.id, amount: healed });
}

const ratio = (f: Fighter) => f.hp / f.maxHp;
export const retreating = (f: Fighter): boolean =>
  heroDef(f.id).temperament === 'peureux' && f.hp > 0 && ratio(f) < traits.temperaments.peureux.retreatAt;
const weakest = (fighters: Fighter[]) => fighters.filter((f) => f.hp > 0).sort((a, b) => ratio(a) - ratio(b))[0];

/** Les greffes passent avant le caractère pour le choix de la cible. */
function chooseTarget(state: GameState, f: Fighter): Enemy | undefined {
  const alive = state.hunt!.enemies.filter(present);
  if (alive.length === 0) return undefined;
  if (f.grafts.includes('nerf')) return pick(state, alive);
  const byHp = () => [...alive].sort((a, b) => a.hp - b.hp);
  const temper = heroDef(f.id).temperament;
  if (f.grafts.includes('oeil') || temper === 'avare') return byHp()[0];
  if (temper === 'courageux') return alive.find((e) => isBoss(e.type)) ?? byHp()[alive.length - 1];
  return alive[0];
}

function heroTurn(state: GameState, f: Fighter, dt: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  const def = heroDef(f.id);
  f.shield = Math.max(0, f.shield - dt);
  if (f.asleep > 0) {
    f.asleep = Math.max(0, f.asleep - dt);
    return;
  }
  f.cooldown -= dt;
  f.spellCooldown -= dt;
  const hiding = retreating(f);
  if (hiding) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * traits.temperaments.peureux.recover * dt);
  const berserk = overloaded(f.grafts);
  const amountOf = (base: number) => base * heroScale(state, f.id) * (1 + talent(state, 'heal') + (def.role === 'soigneur' ? talent(state, 'healerheal') : 0));

  if (f.spellCooldown <= 0 && !berserk && hunt.enemies.some(present) && (!hiding || def.spell.kind === 'rain')) {
    const { kind, power, cooldown, duration, name } = def.spell;
    f.spellCooldown = cooldown * (1 - talent(state, 'spell'));
    events.push({ kind: 'spell', from: f.id, name });
    if (kind === 'shield') f.shield = duration ?? 0;
    if (kind === 'strike') strike(state, f, chooseTarget(state, f)!, f.atk * power, events);
    if (kind === 'net') for (const e of hunt.enemies.filter(present)) strike(state, f, e, f.atk * power, events);
    if (kind === 'rain') for (const ally of hunt.fighters) if (ally.hp > 0) heal(ally, amountOf(def.heal ?? 0) * power, events);
  }

  if (f.cooldown > 0) return;
  const speed = 1 + talent(state, 'speed') + f.grafts.filter((g) => g === 'nerf').length * traits.grafts.nerf.speed;
  if (def.heal && !berserk) {
    const ally = weakest(hunt.fighters);
    if (ally && ratio(ally) < 0.85) {
      f.cooldown = 2 / speed;
      heal(ally, amountOf(def.heal), events);
      return;
    }
  }
  if (hiding) return;
  const target = chooseTarget(state, f);
  if (!target) return;
  f.cooldown = 1 / speed;
  if (berserk && random(state) < traits.overload.mistake) {
    const allies = hunt.fighters.filter((a) => a !== f && a.hp > 0);
    if (allies.length > 0) {
      const ally = pick(state, allies);
      ally.hp = Math.max(0, ally.hp - f.atk * 0.5);
      events.push({ kind: 'status', to: f.id, name: 'Incontrôlable !' });
      events.push({ kind: 'hurt', to: ally.id, from: 0, damage: f.atk * 0.5 });
      return;
    }
  }
  strike(state, f, target, f.atk, events);
  if (enemies[target.type].ability === 'thorns') {
    const back = f.atk * 0.15;
    f.hp = Math.max(0, f.hp - back);
    events.push({ kind: 'hurt', to: f.id, from: target.uid, damage: back });
  }
}

/** Deux amis attaquent ensemble la même cible. */
function duo(state: GameState, dt: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  hunt.duoIn -= dt;
  if (hunt.duoIn > 0) return;
  const free = hunt.fighters.filter((f) => f.hp > 0 && f.asleep <= 0 && !retreating(f));
  const target = hunt.enemies.find(present);
  if (!target) return;
  for (const a of free) {
    const b = free.find((o) => o !== a && (state.bonds[bondKey(a.id, o.id)] ?? 0) >= traits.bond.hunts);
    if (!b) continue;
    events.push({ kind: 'spell', from: a.id, name: `Duo avec ${heroDef(b.id).name}` });
    strike(state, a, target, a.atk * (traits.bond.power + talent(state, 'duo')), events);
    strike(state, b, target, b.atk * (traits.bond.power + talent(state, 'duo')), events);
    hunt.duoIn = traits.bond.every;
    return;
  }
}

function hit(state: GameState, e: Enemy, target: Fighter, raw: number, events: GameEvent[]): void {
  const guard = 1 - talent(state, 'guard');
  const shield = target.shield > 0 ? heroDef(target.id).spell.power : 0;
  const damage = raw * (1 - shield) * guard;
  target.hp = Math.max(0, target.hp - damage);
  events.push({ kind: 'hurt', to: target.id, from: e.uid, damage });
}

function ability(state: GameState, e: Enemy, dt: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  const kind = enemies[e.type].ability;
  if (!kind) return;
  if (kind === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * curve.dream.regen * dt);
  e.abilityCooldown -= dt;
  if (e.abilityCooldown > 0) return;
  e.abilityCooldown = 6;
  const alive = hunt.fighters.filter((f) => f.hp > 0);
  if (kind === 'mend') for (const o of hunt.enemies) if (o !== e && o.hp > 0) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15);
  if (kind === 'summon' && hunt.enemies.length < balance.hunt.maxEnemies) spawn(state, 'tique');
  if (kind === 'crush') for (const f of alive) hit(state, e, f, e.dmg * 0.7, events);
  if (kind === 'sleep' && alive.length > 0) {
    const victim = pick(state, alive);
    victim.asleep = 3;
    events.push({ kind: 'status', to: victim.id, name: 'Zzz' });
  }
}

function enemyTurn(state: GameState, e: Enemy, dt: number, events: GameEvent[]): void {
  if (e.arriving) {
    e.arriving = Math.max(0, e.arriving - dt);
    return;
  }
  ability(state, e, dt, events);
  e.cooldown -= dt;
  if (e.cooldown > 0) return;
  const hunt = state.hunt!;
  const alive = hunt.fighters.filter((f) => f.hp > 0);
  if (alive.length === 0) return;
  e.cooldown = enemyAttackEvery / (enemies[e.type].speed ?? 1);
  const visible = alive.filter((f) => !retreating(f));
  const candidates = visible.length > 0 ? visible : alive;
  // Les tanks et les porteurs d'écaille attirent la plupart des coups.
  const tanks = candidates.filter((f) => heroDef(f.id).role === 'tank' || f.grafts.includes('ecaille'));
  const anvil = enemies[e.type].ability === 'anvil';
  const pool = tanks.length > 0 && (anvil || random(state) < 0.7) ? tanks : candidates;
  let target = pick(state, pool);
  let damage = e.dmg;
  const { guardBelow, reduction } = traits.temperaments.protecteur;
  if (ratio(target) < guardBelow) {
    const guard = alive.find((f) => f !== target && f.asleep <= 0 && heroDef(f.id).temperament === 'protecteur' && ratio(f) >= guardBelow);
    if (guard) {
      events.push({ kind: 'status', to: guard.id, name: 'Je protège !' });
      target = guard;
      damage *= 1 - reduction;
    }
  }
  hit(state, e, target, damage, events);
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
  for (let i = 0; i < hunt.fighters.length; i++) {
    for (let j = i + 1; j < hunt.fighters.length; j++) {
      const key = bondKey(hunt.fighters[i].id, hunt.fighters[j].id);
      state.bonds[key] = (state.bonds[key] ?? 0) + 1;
    }
  }

  const report: Report = { outcome: 'retour', loot, newZone: false, stardust: 0, pearls: 0, graft: null };
  const { rewards } = world;
  if (!hunt.dream) {
    const health = hunt.fighters.reduce((sum, f) => sum + f.hp / f.maxHp, 0) / hunt.fighters.length;
    adjustDifficulty(state, defeated, health);
  }
  const night = isNight(state);
  if (hunt.dream) {
    report.outcome = hunt.bossKilled ? 'reve' : 'reve-rate';
    if (hunt.bossKilled) {
      report.stardust = Math.round(rewards.dreamStardust * (1 + talent(state, 'dreamdust')));
      report.pearls = rewards.dreamPearls;
      report.graft = pick(state, GRAFT_IDS);
      state.huntsSinceDream = 0;
      state.counters.dreams++;
    }
  } else {
    state.huntsSinceDream++;
    state.counters.hunts++;
    if (state.counters.hunts % talents.huntsPerPoint === 0) state.talentPoints++;
    if (defeated) report.outcome = 'defaite';
    if (hunt.bossKilled) {
      report.outcome = 'victoire';
      report.stardust = Math.round(rewards.bossStardust * creature(state).stardust * (night ? rewards.nightStardust * (1 + talent(state, 'night')) : 1) * (1 + talent(state, 'stardust')) * (1 + buildingTotal(state, (t) => buildings[t].stardustBonus ?? 0)));
      report.pearls = (night ? rewards.nightPearls : 0) + talent(state, 'bosspearl');
      // La première victoire donne toujours une greffe, pour les découvrir.
      if (state.bossKills === 0 || random(state) < traits.graftDrop + talent(state, 'graft')) report.graft = pick(state, GRAFT_IDS);
      state.bossKills++;
      if (!state.counters.bossZones.includes(hunt.zone)) {
        state.counters.bossZones.push(hunt.zone);
        state.talentPoints += talents.firstBossPoints;
      }
      const frontier = hunt.zone === state.zoneMax;
      if (frontier) state.zoneWins = (state.zoneWins ?? 0) + 1;
      if (frontier && state.zoneWins! >= balance.hunt.bossWinsPerZone) {
        state.zoneWins = 0;
        state.zoneMax++;
        state.counters.bestZone = Math.max(state.counters.bestZone, state.zoneMax + 1);
        report.newZone = true;
      }
    }
  }
  state.stardust += report.stardust;
  state.pearls += report.pearls;
  if (report.graft) state.grafts[report.graft]++;
  state.report = report;
  state.hunt = null;
  events.push({ kind: 'huntEnd' });
}

/** Avance la chasse en cours d'un pas (la jauge est gérée par `step`). */
export function stepHunt(state: GameState, dt: number, events: GameEvent[]): void {
  const hunt = state.hunt!;
  hunt.time += dt;
  if (hunt.dream) {
    if (!hunt.bossSpawned) {
      hunt.bossSpawned = true;
      spawn(state, `reve-${hunt.dream}`);
    }
  } else {
    hunt.spawnIn -= dt;
    const cleared = (hunt.spawned ?? 0) >= balance.hunt.wave && hunt.enemies.length === 0;
    if (!hunt.bossSpawned && (cleared || hunt.time >= balance.hunt.bossAt)) {
      hunt.bossSpawned = true;
      spawn(state, 'boss');
    }
    const waiting = balance.hunt.wave - (hunt.spawned ?? 0);
    // Écran vide : la suite arrive tout de suite, on n'attend jamais devant rien.
    if (!hunt.bossSpawned && waiting > 0 && (hunt.spawnIn <= 0 || hunt.enemies.length === 0) && hunt.enemies.length < balance.hunt.maxEnemies) {
      spawn(state, pick(state, zoneInfo(hunt.zone).mix));
      hunt.spawnIn = balance.hunt.spawnEvery;
      hunt.spawned = (hunt.spawned ?? 0) + 1;
    }
  }

  for (const f of hunt.fighters) if (f.hp > 0) heroTurn(state, f, dt, events);
  duo(state, dt, events);
  hunt.enemies = hunt.enemies.filter((e) => e.hp > 0);
  for (const e of [...hunt.enemies]) enemyTurn(state, e, dt, events);

  if (hunt.fighters.every((f) => f.hp <= 0)) endHunt(state, true, events);
  // Tout le monde est vaincu : le combat s'arrête aussitôt. La limite de temps n'est qu'un garde-fou.
  else if ((hunt.bossKilled && hunt.enemies.every((e) => e.hp <= 0)) || hunt.time >= balance.hunt.timeLimit - 1e-6) endHunt(state, false, events);
}
