import { describe, expect, it } from 'vitest';
import * as g from '../src/sim/game';
import { talentNodes, talents } from '../src/sim/data';

describe('arbre des talents', () => {
  it('compte 40 talents, 8 par branche, aux noms distincts', () => {
    expect(talents.branches.map((b) => b.nodes.length)).toEqual([8, 8, 8, 8, 8]);
    expect(new Set(talentNodes.map((n) => n.id)).size).toBe(40);
  });

  it('les deux talents d’un choix s’excluent', () => {
    const s = g.newGame(1);
    s.talentPoints = 200;
    for (let i = 0; i < 3; i++) for (const n of talentNodes) g.learn(s, n.id);
    expect(s.talents.rage).toBe(1);
    expect(s.talents.carapace).toBeUndefined();
  });

  it('les remises s’appliquent aux prix', () => {
    const s = g.newGame(1);
    const before = g.priceOf(s, 'forge', 3).cristaux;
    s.talents = { maconnes: 3, semeuses: 3 };
    expect(g.priceOf(s, 'forge', 3).cristaux).toBeLessThan(before);
    expect(g.summonCost(s, 1)).toBe(85);
  });
});

describe('pas de poussière sans fin', () => {
  it('un doublon rend toujours moins qu’une invocation ne coûte, talents au maximum', () => {
    const s = g.newGame(1);
    s.talents = { doublons: 3, semeuses: 3 };
    s.stardust = 100000;
    for (let i = 0; i < 400; i++) g.summon(s, 10);
    const before = s.stardust;
    g.summon(s, 10);
    expect(s.stardust).toBeLessThan(before);
    expect(g.summonCost(s, 10) / 10).toBeGreaterThan(65);
  });
});
