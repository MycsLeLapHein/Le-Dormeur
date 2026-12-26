import { describe, expect, it } from 'vitest';
import * as g from '../src/sim/game';
import { curve, zoneInfo } from '../src/sim/data';

describe('difficulté', () => {
  it('les zones continuent sans fin et montent toujours', () => {
    for (let z = 1; z < 80; z++) expect(zoneInfo(z).power).toBeGreaterThan(zoneInfo(z - 1).power);
    expect(zoneInfo(5).name).toBe(`${zoneInfo(0).name} II`);
  });

  it('aide après deux défaites, corse après trois victoires faciles, dans des bornes', () => {
    const s = g.newGame(1);
    g.adjustDifficulty(s, true, 0);
    expect(g.assist(s)).toBe(1);
    g.adjustDifficulty(s, true, 0);
    expect(g.assist(s)).toBeLessThan(1);
    for (let i = 0; i < 30; i++) g.adjustDifficulty(s, true, 0);
    expect(g.assist(s)).toBe(curve.assist.min);
    for (let i = 0; i < 60; i++) g.adjustDifficulty(s, false, 1);
    expect(g.assist(s)).toBe(curve.assist.max);
  });

  it('un réveil renforce les fées et garde une partie des zones', () => {
    const s = g.newGame(1);
    const id = s.heroes[0].id;
    const before = g.heroStats(s, id).atk;
    s.zoneMax = 10;
    g.awaken(s);
    expect(g.heroStats(s, id).atk).toBeGreaterThan(before);
    expect(s.zoneMax).toBe(8);
    expect(s.zone).toBe(8);
  });
});

describe('bonus de bâtiments bornés', () => {
  it('berceuse et infirmerie restent raisonnables au niveau 100', () => {
    const s = g.newGame(1);
    s.tiles[0].building = { type: 'berceuse', level: 100 };
    s.tiles[1].building = { type: 'infirmerie', level: 100 };
    expect(g.lullabyCalm(s)).toBeLessThanOrEqual(30);
    expect(g.healRate(s)).toBeLessThan(5 * g.healRate(g.newGame(1)));
  });

  it('les réveils relèvent la puissance conseillée', () => {
    const s = g.newGame(1);
    const before = g.advisedPower(s, 5, 'normal');
    s.awakenings = 5;
    expect(g.advisedPower(s, 5, 'normal')).toBeGreaterThan(before);
  });
});

describe('les ennemis suivent l’équipe', () => {
  it('forge, talents et étoiles rendent aussi les ennemis plus forts, sans rattraper tout à fait', () => {
    const s = g.newGame(1);
    const power = g.teamPower(s);
    const enemy = g.enemyPowerOf(s, 0, 'prudent');
    s.tiles[0].building = { type: 'forge', level: 20 };
    s.talents = { lames: 3, elan: 3 };
    for (const h of s.heroes) h.stars = 5;
    const ratio = g.teamPower(s) / power;
    const follow = g.enemyPowerOf(s, 0, 'prudent') / enemy;
    expect(follow).toBeGreaterThan(ratio * 0.5);
    expect(follow).toBeLessThan(ratio);
  });
});

describe('réveils à la chaîne', () => {
  it('les ennemis prennent le même multiplicateur que les fées', () => {
    const s = g.newGame(1);
    const ratio = () => g.teamPower(s) / g.enemyPowerOf(s, 0, 'prudent');
    const first = ratio();
    s.awakenings = 10;
    expect(ratio()).toBeCloseTo(first, 1);
  });

  it('la bête s’habitue à la berceuse, et oublie au réveil', () => {
    const s = g.newGame(1);
    s.tiles[0].building = { type: 'berceuse', level: 5 };
    const full = g.lullabyCalm(s);
    s.songs = 20;
    expect(g.lullabyCalm(s)).toBeLessThan(full / 2);
    g.awaken(s);
    expect(s.songs).toBe(0);
  });
});

describe('paliers de récompense', () => {
  it('au niveau 25, la production double et les autres effets gagnent 20 %', () => {
    const s = g.newGame(1);
    s.tiles[0].building = { type: 'mine', level: 24 };
    s.tiles[1].building = { type: 'forge', level: 25 };
    expect(g.effectiveLevels(s, 'mine')).toBe(24);
    expect(g.effectiveLevels(s, 'forge')).toBe(30);
    s.tiles[0].building.level = 25;
    expect(g.effectiveLevels(s, 'mine')).toBe(50);
  });
});

describe('fées pas encore montées', () => {
  it('les ennemis s’adoucissent quand l’équipe est en retard sur la zone', () => {
    const s = g.newGame(1);
    const zone = 9;
    expect(g.catchUp(s, zone)).toBeLessThan(0.75);
    expect(g.teamPower(s) / g.enemyPowerOf(s, 0, 'prudent')).toBeGreaterThan(0.95);
  });
});
