import { describe, expect, it } from 'vitest';
import { heroes, maxBuildingLevel, quests, talentNodes, zones, enemies } from '../src/sim/data';
import { levelCap, build, claim, demolish, heroStats, isAvailable, learn, moveBuilding, newGame, openQuests, resetTalents, startHunt, step, tick, unlockTile } from '../src/sim/game';

const rich = (seed = 1) => {
  const s = newGame(seed);
  Object.assign(s.resources, { cristaux: 1e7, ecailles: 1e7, seve: 1e7 });
  s.unlocked = ['berceuse', 'observatoire', 'mine', 'atelier', 'verger', 'fontaine', 'lanterne'];
  return s;
};

describe('village de gestion', () => {
  it('on déplace et on échange les bâtiments, pas vers une case fermée', () => {
    const s = rich();
    build(s, 0, 'forge');
    build(s, 1, 'mine');
    expect(moveBuilding(s, 0, 9)).toBe(false);
    expect(moveBuilding(s, 0, 1)).toBe(true);
    expect([s.tiles[0].building?.type, s.tiles[1].building?.type]).toEqual(['mine', 'forge']);
    unlockTile(s, 9);
    expect(moveBuilding(s, 1, 9)).toBe(true);
    expect(s.tiles[1].building).toBeNull();
  });

  it('la démolition rend la moitié, et le niveau est plafonné', () => {
    const s = rich();
    build(s, 0, 'forge');
    const before = s.resources.cristaux;
    expect(demolish(s, 0)).toBe(true);
    expect(s.resources.cristaux).toBe(before + 25);
    for (let i = 0; i < 40; i++) { Object.assign(s.resources, rich().resources); build(s, 0, 'forge'); }
    expect(s.tiles[0].building?.level).toBe(levelCap(s));
    expect(build(s, 1, 'forge')).toBe(false);
    s.counters.bestZone = 200;
    expect(levelCap(s)).toBe(maxBuildingLevel);
  });

  it('les bâtiments de production produisent avec le temps', () => {
    const s = rich();
    build(s, 0, 'mine');
    const before = s.resources.cristaux;
    for (let i = 0; i < 600; i++) step(s, 0.1);
    expect(s.resources.cristaux - before).toBeGreaterThanOrEqual(9);
    expect(s.resources.cristaux - before).toBeLessThanOrEqual(10);
  });
});

describe('talents et objectifs', () => {
  it('un talent demande un point et le talent précédent', () => {
    const s = newGame();
    expect(learn(s, 'lames')).toBe(false);
    s.talentPoints = 2;
    expect(learn(s, 'ailes')).toBe(false);
    const atk = heroStats(s, 'pixel').atk;
    expect(learn(s, 'lames')).toBe(true);
    expect(heroStats(s, 'pixel').atk).toBeCloseTo(atk * 1.05);
    expect(learn(s, 'ailes')).toBe(true);
    resetTalents(s);
    expect(s.talentPoints).toBe(2);
  });

  it('un objectif atteint se réclame une seule fois', () => {
    const s = newGame();
    expect(claim(s, 'chasse1')).toBe(false);
    startHunt(s);
    while (s.hunt) step(s, 0.1);
    expect(openQuests(s).map((q) => q.id)).toContain('chasse1');
    expect(claim(s, 'chasse1')).toBe(true);
    expect(claim(s, 'chasse1')).toBe(false);
  });
});

describe('contenu', () => {
  it('24 fées, 5 zones et des identifiants cohérents', () => {
    expect(new Set(heroes.map((h) => h.id)).size).toBe(24);
    expect(zones).toHaveLength(5);
    for (const z of zones) for (const m of z.mix) expect(enemies[m]).toBeDefined();
    for (const n of talentNodes) if (n.requires) expect(talentNodes.map((o) => o.id)).toContain(n.requires);
    expect(new Set(quests.map((q) => q.id)).size).toBe(quests.length);
  });
});

describe('vitesse ×2', () => {
  it('ne double le combat qu’après le premier réveil, sans doubler le village', () => {
    const run = (awakenings: number) => {
      const s = newGame(1);
      s.awakenings = awakenings;
      s.fast = true;
      startHunt(s);
      for (let i = 0; i < 100; i++) tick(s, 0.1);
      return s;
    };
    expect(run(0).hunt!.time).toBeCloseTo(10);
    const fast = run(1);
    expect(fast.hunt!.time).toBeCloseTo(20);
    expect(fast.clock).toBeCloseTo(10);
  });
});

describe('déblocage des bâtiments', () => {
  it('s’ouvre avec la progression et ne se reperd pas', () => {
    const s = newGame(1);
    Object.assign(s.resources, { cristaux: 1e6, ecailles: 1e6, seve: 1e6 });
    for (const t of ['forge', 'caserne', 'infirmerie'] as const) expect(isAvailable(s, t)).toBe(true);
    expect(build(s, 0, 'mine')).toBe(false);
    s.counters.hunts = 3;
    expect(build(s, 0, 'mine')).toBe(true);
    s.gauge = 50;
    step(s, 0.1);
    s.gauge = 0;
    expect(isAvailable(s, 'berceuse')).toBe(true);
    expect(isAvailable(s, 'observatoire')).toBe(false);
  });

  it('une partie en cours garde ses bâtiments déjà posés', () => {
    const s = newGame(1);
    Object.assign(s.resources, { cristaux: 1e6, ecailles: 1e6, seve: 1e6 });
    s.tiles[0].building = { type: 'fontaine', level: 2 };
    expect(build(s, 0, 'fontaine')).toBe(true);
    demolish(s, 0);
    expect(isAvailable(s, 'fontaine')).toBe(true);
  });
});
