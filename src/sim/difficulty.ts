// Un seul endroit pour la difficulté : puissance de l'équipe, des zones, et ajustement automatique.
import { balance, curve, greeds, heroDef, zoneInfo } from './data';
import { creature, heroStats } from './state';
import type { GameState, Greed, OwnedHero } from './types';

/** 1 = réglage normal ; en dessous, le jeu aide ; au-dessus, il corse et récompense. */
export const assist = (state: GameState): number => state.assist ?? 1;

export function enemyScale(state: GameState, zone: number, greed: Greed): { hp: number; dmg: number } {
  const power = zoneInfo(zone).power;
  const common = greeds[greed].enemyPower * assist(state);
  return {
    hp: power * common * (1 + state.awakenings * balance.awakening.enemyHpBonus),
    dmg: power ** curve.enemy.damageExponent * common,
  };
}

function rawPower(state: GameState, team: OwnedHero[]): number {
  let health = 0;
  let output = 0;
  for (const h of team) {
    const { maxHp, atk } = heroStats(state, h.id);
    const def = heroDef(h.id);
    health += maxHp;
    // Un soin compte comme de la force : il prolonge le combat.
    output += atk + ((def.heal ?? 0) * maxHp) / def.hp / 2;
  }
  return Math.sqrt(health * output);
}

/** Puissance affichée : environ 100 pour l'équipe de départ. */
export function teamPower(state: GameState): number {
  return Math.round(rawPower(state, state.heroes.filter((h) => h.inTeam)) / 1.05);
}
export function advisedPower(state: GameState, zone: number, greed: Greed): number {
  // Réveils et créature n'ajoutent que de la vie aux ennemis : leur effet compte à moitié (racine).
  const toughness = Math.sqrt(creature(state).enemyHp * (1 + state.awakenings * balance.awakening.enemyHpBonus));
  return Math.round(curve.power.advised * zoneInfo(zone).power * greeds[greed].enemyPower * toughness);
}

export function challenge(state: GameState, zone: number, greed: Greed): 'facile' | 'équilibré' | 'difficile' {
  const ratio = teamPower(state) / (advisedPower(state, zone, greed) * assist(state));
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
