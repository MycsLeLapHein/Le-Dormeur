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
    expect(s.zoneMax).toBe(6);
    expect(s.zone).toBe(6);
  });
});
