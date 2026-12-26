import { describe, expect, it } from 'vitest';
import * as g from '../src/sim/game';
import { balance } from '../src/sim/data';

const run = (s: ReturnType<typeof g.newGame>, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) g.tick(s, 0.1);
};

describe('chasse en continu', () => {
  it('enchaîne les groupes avec une pause, jusqu’à l’arrêt', () => {
    const s = g.newGame(1);
    s.tiles[0].building = { type: 'caserne', level: 10 };
    g.startAuto(s);
    while (s.hunt) g.tick(s, 0.1);
    run(s, balance.auto.pause - 1);
    expect(s.hunt).toBeNull();
    run(s, 2);
    expect(s.hunt).not.toBeNull();
    run(s, 200);
    expect(s.counters.hunts).toBeGreaterThan(3);
    expect(s.zone).toBe(s.zoneMax);
    g.stopAuto(s);
    run(s, 80);
    expect(s.hunt).toBeNull();
  });

  it('s’arrête avant un groupe qui réveillerait la bête, sans la réveiller', () => {
    const s = g.newGame(1);
    s.gauge = 96;
    g.startAuto(s);
    for (let i = 0; i < 3000 && s.auto; i++) g.tick(s, 0.1);
    expect(s.auto).toBe(false);
    expect(s.awakenings).toBe(0);
    expect(g.wakesSoon(s)).toBe(true);
  });
});
