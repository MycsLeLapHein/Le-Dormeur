// Un seul endroit pour la difficulté : puissance de l'équipe, des zones, et ajustement automatique.
import { curve, greeds, heroDef, traits, zoneInfo } from './data';
import { creature, heroStats, talent } from './state';
import type { GameState, Greed, OwnedHero } from './types';

/** 1 = réglage normal ; en dessous, le jeu aide ; au-dessus, il corse et récompense. */
export const assist = (state: GameState): number => state.assist ?? 1;

/** Un groupe sur cinq est plus coriace, et rapporte davantage. */
export const toughGroup = (state: GameState): boolean => state.counters.hunts % curve.tough.every === curve.tough.every - 1;

/**
 * Les ennemis suivent la force totale de l'équipe (niveaux, forge, étoiles, greffes, talents, réveils) :
 * au-dessus de la puissance de la zone, ils rattrapent une partie de l'écart ; en dessous, ils s'adoucissent.
 */
export function catchUp(state: GameState, zone: number): number {
  // Mesuré sur la zone seule : Normal et Goinfre restent bien plus durs que Prudent.
  const ratio = teamPower(state) / advisedPower(state, zone, 'prudent');
  if (ratio >= 1) return ratio ** curve.match.follow;
  // Des fées pas encore montées : les ennemis baissent aussi, pour que ça reste passable.
  return Math.max(curve.match.floor, ratio ** curve.match.mercy);
}

export function enemyScale(state: GameState, zone: number, greed: Greed, dream = false): { hp: number; dmg: number } {
  const power = zoneInfo(zone).power;
  // Un rêve est un gros boss seul : ses chiffres de base sont réduits pour rester gagnable.
  const tough = dream ? curve.dream.strength : toughGroup(state) ? curve.tough.strength : 1;
  const common = greeds[greed].enemyPower * assist(state) * catchUp(state, zone) * tough;
  // Les réveils renforcent les ennemis du même multiplicateur que les fées : on ne roule pas sur le jeu.
  const veteran = awakeningScale(state);
  return {
    hp: power * common * veteran,
    dmg: power ** curve.enemy.damageExponent * common * veteran,
  };
}

/** Le bonus permanent gagné à chaque réveil, partagé par les fées et les ennemis. */
export const awakeningScale = (state: GameState): number => 1 + state.awakenings * curve.awakeningHeroBonus;

function rawPower(state: GameState, team: OwnedHero[]): number {
  let health = 0;
  let output = 0;
  // Des sorts plus fréquents et des duos plus forts ajoutent à l'attaque.
  const spells = 1 + (0.3 * talent(state, 'spell')) / (1 - talent(state, 'spell'));
  const duos = 1 + 0.1 * talent(state, 'duo');
  for (const h of team) {
    const { maxHp, atk } = heroStats(state, h.id);
    const def = heroDef(h.id);
    const quick = 1 + talent(state, 'speed') + h.grafts.filter((g) => g === 'nerf').length * traits.grafts.nerf.speed;
    const care = 1 + talent(state, 'heal') + (def.role === 'soigneur' ? talent(state, 'healerheal') : 0);
    // La réduction des dégâts vaut de la vie ; un soin compte comme de la force.
    health += maxHp / (1 - talent(state, 'guard'));
    output += atk * quick * spells * duos + (((def.heal ?? 0) * maxHp) / def.hp / 2) * care;
  }
  return Math.sqrt(health * output);
}

/** Puissance affichée : environ 100 pour l'équipe de départ. */
export function teamPower(state: GameState): number {
  return Math.round(rawPower(state, state.heroes.filter((h) => h.inTeam)) / 1.05);
}
export function advisedPower(state: GameState, zone: number, greed: Greed): number {
  // La créature n'ajoute que de la vie aux ennemis : son effet compte à moitié (racine).
  const toughness = Math.sqrt(creature(state).enemyHp) * awakeningScale(state);
  return Math.round(curve.power.advised * zoneInfo(zone).power * greeds[greed].enemyPower * toughness);
}

/** La force des ennemis, sur la même échelle que la puissance de l'équipe. */
export const enemyPowerOf = (state: GameState, zone: number, greed: Greed): number =>
  Math.round(advisedPower(state, zone, greed) * assist(state) * catchUp(state, zone) * (toughGroup(state) ? curve.tough.strength : 1));

export function challenge(state: GameState, zone: number, greed: Greed): 'facile' | 'équilibré' | 'difficile' {
  const ratio = teamPower(state) / enemyPowerOf(state, zone, greed);
  return ratio < curve.power.hard ? 'difficile' : ratio > curve.power.easy ? 'facile' : 'équilibré';
}

/** Après chaque chasse : on soutient après des défaites, on corse après des victoires trop aisées. */
export function adjustDifficulty(state: GameState, defeated: boolean, health: number): void {
  const rules = curve.assist;
  const streak = state.streak ?? 0;
  // `streak` compte les défaites en négatif et les victoires faciles en positif.
  state.streak = defeated ? Math.min(0, streak) - 1 : health >= rules.easyHealth ? Math.max(0, streak) + 1 : 0;
  let value = assist(state);
  if (state.streak <= -rules.defeatsBeforeHelp) value -= rules.helpStep;
  else if (state.streak >= rules.easyWinsBeforeRaise) value += rules.raiseStep;
  else return;
  state.streak = 0;
  state.assist = Math.round(Math.max(rules.min, Math.min(rules.max, value)) * 100) / 100;
}
