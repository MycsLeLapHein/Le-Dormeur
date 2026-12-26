// Le temps qui passe : jeu actif, grand réveil et absence.
import { balance, buildings, curve, greeds, talents, world, zoneInfo, GRAFT_IDS, RESOURCE_IDS } from './data';
import { stepHunt } from './combat';
import { afterHunt, autoStep, stopAuto } from './auto';
import { rememberUnlocks } from './village';
import { creature, healRate, noResources, pick, random, harvestBonus, buildingTotal, talent } from './state';
import type { GameEvent, GameState, OfflineReport } from './types';

/** Détruit une partie du village, garde les héros et passe à la créature suivante. */
export function awaken(state: GameState): void {
  rememberUnlocks(state);
  const kept = balance.awakening.keptShare + talent(state, 'kept');
  state.talentPoints += talents.awakeningPoints;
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
  const wakeDust = Math.round(world.rewards.awakeningStardust * (1 + talent(state, 'wakedust')));
  state.stardust += wakeDust;
  const id = creature(state).id;
  if (!state.creaturesSeen.includes(id)) state.creaturesSeen.push(id);
  state.gauge = 0;
  // On ne repart pas de rien : une partie du chemin déjà ouvert reste acquise.
  state.zoneMax = Math.floor(state.zoneMax * curve.awakeningKeptZones);
  state.zone = state.zoneMax;
  state.zoneWins = 0;
  state.songs = 0;
  state.assist = 1;
  state.streak = 0;
  state.greed = 'prudent';
  state.hunt = null;
  state.report = null;
  stopAuto(state);
  state.awakening = { lostLevels, lostBuildings, lostResources, stardust: wakeDust };
}

/** Les bâtiments de production travaillent tout seuls. */
function produce(state: GameState, seconds: number): void {
  // La production suit la plus haute zone ouverte, comme le butin des chasses.
  const bonus = harvestBonus(state) * Math.sqrt(zoneInfo(state.zoneMax).loot) * (1 + talent(state, 'prod'));
  for (const r of RESOURCE_IDS) {
    state.produced[r] += (buildingTotal(state, (t) => buildings[t].produces?.[r] ?? 0) * bonus * seconds) / 60;
    const whole = Math.floor(state.produced[r] + 1e-9);
    state.resources[r] += whole;
    state.produced[r] -= whole;
  }
  state.produced.stardust += (buildingTotal(state, (t) => buildings[t].stardustPerHour ?? 0) * (1 + talent(state, 'dust')) * seconds) / 3600;
  const dust = Math.floor(state.produced.stardust + 1e-9);
  state.stardust += dust;
  state.produced.stardust -= dust;
}

/** Héros restés au village : ils se soignent. */
function rest(state: GameState, seconds: number): void {
  const away = new Set(state.hunt?.fighters.map((f) => f.id));
  for (const h of state.heroes) if (!away.has(h.id)) h.hp = Math.min(1, h.hp + healRate(state) * seconds);
  state.lullabyCooldown = Math.max(0, state.lullabyCooldown - seconds);
  produce(state, seconds);
}

/** `safe` : en l'absence du joueur, la jauge ne dépasse pas le plafond et la bête ne se réveille pas. */
export function step(state: GameState, dt: number, safe = false, combatOnly = false): GameEvent[] {
  const events: GameEvent[] = [];
  // Le pas supplémentaire du ×2 n'avance que le combat, pas le village.
  if (!combatOnly) {
    rememberUnlocks(state);
    rest(state, dt);
    if (!safe) state.clock += dt;
  }
  const hunt = state.hunt;
  if (!hunt) {
    if (combatOnly) return events;
    state.gauge = Math.max(0, state.gauge - balance.gauge.decayPerSecond * creature(state).decay * (1 + talent(state, 'decay')) * dt);
    return events;
  }
  const points = hunt.dream ? world.dreams.gauge : greeds[hunt.greed].gauge;
  const rate = (points * creature(state).gauge * (1 - talent(state, 'calm'))) / balance.hunt.duration;
  rise(state, rate * dt, safe, events);
  if (!state.hunt) return events;
  stepHunt(state, dt, events);
  if (!state.hunt) {
    // Une chasse gagnée en avance compte quand même son réveil entier, comme annoncé sur les boutons.
    const before = state.awakenings;
    if (hunt.bossKilled && !hunt.dream) rise(state, rate * Math.max(0, balance.hunt.duration - hunt.time), safe, events);
    if (state.awakenings === before) afterHunt(state);
  }
  return events;
}

/** `safe` : en l'absence du joueur, la jauge ne dépasse pas le plafond et la bête ne se réveille pas. */
function rise(state: GameState, amount: number, safe: boolean, events: GameEvent[]): void {
  const next = state.gauge + amount;
  state.gauge = safe ? Math.max(state.gauge, Math.min(world.offline.gaugeCap, next)) : next;
  if (!safe && state.gauge >= balance.gauge.max - 1e-6) {
    awaken(state);
    events.push({ kind: 'awakening' });
  }
}

export const fastUnlocked = (state: GameState): boolean => state.awakenings > 0;

/** Un pas de jeu actif, avec le combat doublé si le ×2 est enclenché. */
export function tick(state: GameState, dt: number): GameEvent[] {
  autoStep(state, dt);
  const events = step(state, dt);
  if (state.fast && fastUnlocked(state) && state.hunt) events.push(...step(state, dt, false, true));
  return events;
}

/** Calcule au retour ce qui s'est passé pendant l'absence (plafonnée). */
export function applyOffline(state: GameState, seconds: number): OfflineReport | null {
  const { offline } = world;
  if (seconds < offline.minSeconds) return null;
  const counted = Math.min(seconds, offline.capHours * 3600);
  const gaugeBefore = state.gauge;
  const resourcesBefore = { ...state.resources };
  const stardustBefore = state.stardust;
  const events: string[] = [];

  // Une chasse commencée avant de partir se termine.
  if (state.hunt) {
    while (state.hunt) step(state, balance.tick, true);
    events.push('La chasse en cours s’est terminée.');
    state.report = null;
  }
  const hours = counted / 3600;
  const mult = zoneInfo(state.zone).loot * harvestBonus(state) * (1 + talent(state, 'offline')) * hours;
  for (const r of RESOURCE_IDS) state.resources[r] += Math.round(offline.perHour[r] * mult);
  state.stardust += Math.floor(offline.stardustPerHour * hours);

  const change = offline.gaugePerHour[state.greed] * creature(state).gauge * hours;
  state.gauge = change > 0 ? Math.max(state.gauge, Math.min(offline.gaugeCap, state.gauge + change)) : Math.max(0, state.gauge + change);

  const hurt = state.heroes.some((h) => h.hp < 1);
  rest(state, counted);
  if (hurt) events.push('Les blessés se sont reposés.');
  for (let i = 0; i < Math.floor(hours / offline.graftEveryHours); i++) {
    const graft = pick(state, GRAFT_IDS);
    state.grafts[graft]++;
    events.push(`Vos héros ont trouvé une greffe (${graft === 'oeil' ? 'œil' : graft === 'ecaille' ? 'écaille' : 'nerf'}).`);
  }
  const stories = ['Un parasite a volé une chaussette, puis l’a rendue.', 'La bête s’est retournée dans son sommeil.', 'Une étoile filante a frôlé le village.', 'Liane a arrosé une écaille. Elle a poussé.'];
  if (hours >= 0.5) events.push(stories[Math.floor(random(state) * stories.length)]);
  if (state.gauge >= offline.gaugeCap - 0.01) events.push('La bête a failli se réveiller, mais elle vous a attendu.');

  const loot = noResources();
  for (const r of RESOURCE_IDS) loot[r] = state.resources[r] - resourcesBefore[r];
  return (state.offline = { seconds: counted, loot, stardust: state.stardust - stardustBefore, gaugeBefore, gaugeAfter: state.gauge, events });
}
