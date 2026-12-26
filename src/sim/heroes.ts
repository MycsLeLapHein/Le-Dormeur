// Capsules météorites (monnaie du jeu uniquement) et greffes.
import { gacha, heroes, traits, RARITY_IDS } from './data';
import { talent, ownedHero, pick, random, teamSize } from './state';
import { teamCount } from './village';
import type { GameState, GraftType, Rarity } from './types';

export interface Pull {
  id: string;
  rarity: Rarity;
  result: 'nouveau' | 'étoile' | 'poussière';
}

function rollRarity(state: GameState): Rarity {
  state.pity.rare++;
  state.pity.epique++;
  let roll = random(state);
  let rarity: Rarity = 'commun';
  for (const id of RARITY_IDS) {
    rarity = id;
    roll -= gacha.rarities[id].rate;
    if (roll < 0) break;
  }
  if (state.pity.epique >= gacha.pity.epique && (rarity === 'commun' || rarity === 'rare')) rarity = 'epique';
  else if (state.pity.rare >= gacha.pity.rare && rarity === 'commun') rarity = 'rare';
  if (rarity !== 'commun') state.pity.rare = 0;
  if (rarity === 'epique' || rarity === 'legendaire') state.pity.epique = 0;
  return rarity;
}

export const summonCost = (state: GameState, count: 1 | 10): number => Math.round((count === 10 ? gacha.costTen : gacha.costOne) * (1 - talent(state, 'summon')));

export function summon(state: GameState, count: 1 | 10): Pull[] {
  const cost = summonCost(state, count);
  if (state.stardust < cost) return [];
  state.stardust -= cost;
  state.counters.pulls += count;
  return Array.from({ length: count }, () => {
    const rarity = rollRarity(state);
    const def = pick(state, heroes.filter((h) => h.gacha && h.rarity === rarity));
    const owned = state.heroes.find((h) => h.id === def.id);
    if (!owned) {
      const born = ownedHero(def.id, !state.hunt && teamCount(state) < teamSize(state));
      born.stars = Math.min(gacha.maxStars, 1 + talent(state, 'birthstar'));
      state.heroes.push(born);
      return { id: def.id, rarity, result: 'nouveau' };
    }
    if (owned.stars < gacha.maxStars) {
      owned.stars++;
      return { id: def.id, rarity, result: 'étoile' };
    }
    state.stardust += Math.round(gacha.refund * (1 + talent(state, 'refund')));
    return { id: def.id, rarity, result: 'poussière' };
  });
}

export function addGraft(state: GameState, id: string, type: GraftType): boolean {
  const hero = state.heroes.find((h) => h.id === id);
  if (!hero || state.hunt || state.grafts[type] < 1 || hero.grafts.length >= traits.overload.max) return false;
  state.grafts[type]--;
  hero.grafts.push(type);
  return true;
}
/** La greffe retirée retourne dans la réserve. */
export function removeGraft(state: GameState, id: string, index: number): boolean {
  const hero = state.heroes.find((h) => h.id === id);
  if (!hero || state.hunt || !hero.grafts[index]) return false;
  state.grafts[hero.grafts.splice(index, 1)[0]]++;
  return true;
}
export function craftGraft(state: GameState, type: GraftType): boolean {
  if (state.pearls < traits.graftPearls) return false;
  state.pearls -= traits.graftPearls;
  state.grafts[type]++;
  return true;
}
