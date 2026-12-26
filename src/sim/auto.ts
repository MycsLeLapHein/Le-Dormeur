// La chasse en continu : elle enchaîne seule les groupes et monte les zones.
import { balance, greeds } from './data';
import { creature, talent } from './state';
import { challenge } from './difficulty';
import { readyHeroes, startDream, startHunt } from './combat';
import { dreamReady } from './dreams';
import type { GameState } from './types';

export function startAuto(state: GameState): void {
  state.auto = true;
  state.lostRow = 0;
  state.wait = 0;
  startHunt(state);
}

export function stopAuto(state: GameState): void {
  state.auto = false;
  state.dreamQueued = false;
}

/** Le rêve reste au choix du joueur : touché pendant une chasse, il passe après le groupe en cours. */
export function askDream(state: GameState): boolean {
  if (!dreamReady(state)) return false;
  if (!state.hunt) return startDream(state);
  state.dreamQueued = !state.dreamQueued;
  return true;
}

/** Les fées soufflent-elles encore ? */
export function resting(state: GameState): boolean {
  const team = state.heroes.filter((h) => h.inTeam);
  const health = team.reduce((sum, h) => sum + h.hp, 0) / Math.max(1, team.length);
  return health < balance.auto.restHealth || readyHeroes(state).length === 0;
}

/** Le prochain groupe remplirait-il la jauge ? */
export const groupsBeforeWake = (state: GameState): number =>
  Math.ceil((balance.gauge.max - 1e-6 - state.gauge) / (greeds[state.greed].gauge * creature(state).gauge * (1 - talent(state, 'calm'))));
export const wakesSoon = (state: GameState): boolean => groupsBeforeWake(state) <= 1;

/** Après un groupe : on avance si ça passe, on recule d'une zone après des défaites répétées. */
export function afterHunt(state: GameState): void {
  const report = state.report;
  state.wait = balance.auto.pause;
  if (!state.auto || !report) return;
  const rules = balance.auto;
  if (report.outcome === 'defaite') {
    state.lostRow = (state.lostRow ?? 0) + 1;
    if (state.lostRow >= rules.retreatAfterDefeats && state.zone > 0) {
      state.zone--;
      state.retreatWins = rules.returnAfterWins;
      state.lostRow = 0;
    }
    return;
  }
  state.lostRow = 0;
  // On ne monte que si l'équipe est à la hauteur de la zone suivante.
  const ready = challenge(state, state.zoneMax, state.greed) !== 'difficile';
  if (report.newZone && ready) state.zone = state.zoneMax;
  else if (state.retreatWins) state.retreatWins--;
  else if (state.zone < state.zoneMax && ready && state.zone === state.zoneMax - 1) state.zone = state.zoneMax;
}

/** Pendant la pause : lance le groupe suivant quand il est temps. */
export function autoStep(state: GameState, dt: number): void {
  if (!state.auto || state.hunt) return;
  state.wait = Math.max(0, (state.wait ?? 0) - dt);
  if (state.wait > 0) return;
  // Jamais de réveil sans le joueur : la chasse en continu s'arrête juste avant, à lui de la relancer.
  if (wakesSoon(state)) return stopAuto(state);
  if (state.dreamQueued && startDream(state)) state.dreamQueued = false;
  else if (!resting(state)) startHunt(state);
}
