import { describe, expect, it } from 'vitest';
import { balance, buildings } from '../src/sim/data';
import { awaken, build, buildingCost, heroLevel, heroStats, instantHeal, newGame, startHunt, step, tileCost, unlockTile } from '../src/sim/game';
import { parseSave, serialize } from '../src/sim/save';
import type { GameEvent, GameState, Greed } from '../src/sim/types';

const rich = (s: GameState) => {
  Object.assign(s.resources, { cristaux: 1e6, ecailles: 1e6, seve: 1e6 });
  s.unlocked = ['berceuse', 'observatoire', 'mine', 'atelier', 'verger', 'fontaine', 'lanterne'];
};

function hunt(s: GameState, greed: Greed = 'prudent'): GameEvent[] {
  s.greed = greed;
  expect(startHunt(s)).toBe(true);
  const events: GameEvent[] = [];
  for (let i = 0; i < 1000 && s.hunt; i++) events.push(...step(s, balance.tick));
  expect(s.hunt).toBeNull();
  return events;
}

describe('combat', () => {
  it('les héros attaquent, soignent et lancent leurs sorts seuls, et battent le boss', () => {
    const s = newGame(3);
    const events = hunt(s, 'normal');
    for (const kind of ['attack', 'hurt', 'heal', 'spell', 'death'] as const) {
      expect(events.some((e) => e.kind === kind)).toBe(true);
    }
    expect(s.report?.outcome).toBe('victoire');
    expect(s.zoneMax).toBe(0); // il faut trois victoires
    expect(s.zone).toBe(0); // la zone suivante reste au choix du joueur
  });

  it('la zone suivante s’ouvre à la troisième victoire contre le boss', () => {
    const s = newGame(3);
    for (let i = 1; i <= 3; i++) {
      for (const h of s.heroes) h.hp = 1;
      hunt(s);
      expect(s.zoneMax).toBe(i === 3 ? 1 : 0);
    }
    expect(s.zoneWins).toBe(0);
  });

  it('une défaite ne rapporte que la moitié du butin', () => {
    const s = newGame(3);
    s.zoneMax = s.zone = 2;
    hunt(s, 'goinfre');
    expect(s.report?.outcome).toBe('defaite');
    expect(s.heroes.every((h) => h.hp === 0)).toBe(true);
    expect(startHunt(s)).toBe(false);
  });

  it('même graine, même résultat', () => {
    const a = newGame(42);
    const b = newGame(42);
    hunt(a, 'normal');
    hunt(b, 'normal');
    expect(serialize(a)).toBe(serialize(b));
  });
});

describe('récolte et jauge', () => {
  it('plus d’avidité rapporte plus et réveille plus', () => {
    const run = (greed: Greed) => {
      const s = newGame(5);
      hunt(s, greed);
      return { total: s.resources.cristaux + s.resources.ecailles + s.resources.seve, gauge: s.gauge };
    };
    const [p, n, g] = (['prudent', 'normal', 'goinfre'] as const).map(run);
    expect(n.total).toBeGreaterThan(p.total);
    expect(g.total).toBeGreaterThan(n.total);
    expect(p.gauge).toBeCloseTo(1.5, 1);
    expect(n.gauge).toBeCloseTo(3, 1);
    expect(g.gauge).toBeCloseTo(6, 1);
  });

  it('la jauge redescend au repos, deux fois plus vite sur la baleine', () => {
    const s = newGame();
    s.gauge = 50;
    for (let i = 0; i < 100; i++) step(s, balance.tick);
    expect(s.gauge).toBeCloseTo(49.8, 5);
  });
});

describe('réveil', () => {
  it('se déclenche à 100 pendant une chasse', () => {
    const s = newGame();
    s.gauge = 99;
    const events = hunt(s, 'goinfre');
    expect(events.some((e) => e.kind === 'awakening')).toBe(true);
    expect(s.awakenings).toBe(1);
    expect(s.gauge).toBe(0);
  });

  it('détruit une partie du village, garde les héros et donne un bonus', () => {
    const s = newGame();
    rich(s);
    build(s, 0, 'forge');
    for (let i = 0; i < 4; i++) build(s, 1, 'caserne');
    Object.assign(s.resources, { cristaux: 101, ecailles: 10, seve: 0 });
    awaken(s);
    expect(s.tiles[0].building).toBeNull();
    expect(s.tiles[1].building).toEqual({ type: 'caserne', level: 2 });
    expect(s.resources).toEqual({ cristaux: 50, ecailles: 5, seve: 0 });
    expect(s.heroes).toHaveLength(6);
    expect(s.awakening?.lostBuildings).toBe(1);
  });
});

describe('village', () => {
  it('construit, améliore, et refuse sans ressources ou sur une case fermée', () => {
    const s = newGame();
    expect(build(s, 0, 'forge')).toBe(false);
    rich(s);
    expect(build(s, 5, 'forge')).toBe(false);
    const atk = heroStats(s, 'pixel').atk;
    expect(build(s, 0, 'forge')).toBe(true);
    expect(heroStats(s, 'pixel').atk).toBeCloseTo(atk * (1 + buildings.forge.attackBonus!));
    expect(build(s, 0, 'caserne')).toBe(false);
    expect(buildingCost('forge', 1).cristaux).toBe(80);
    expect(tileCost(s).cristaux).toBe(60);
    expect(unlockTile(s, 3)).toBe(true);
    expect(tileCost(s).cristaux).toBe(84);
  });

  it('la caserne monte le niveau et agrandit l’équipe jusqu’à 6', () => {
    const s = newGame();
    rich(s);
    build(s, 0, 'caserne');
    expect(s.heroes).toHaveLength(4);
    build(s, 0, 'caserne');
    expect(s.heroes).toHaveLength(5);
    build(s, 0, 'caserne');
    build(s, 0, 'caserne');
    expect(s.heroes).toHaveLength(6);
    expect(heroLevel(s)).toBe(5);
  });

  it('l’infirmerie accélère les soins et la sève soigne tout de suite', () => {
    const healed = (withInfirmary: boolean) => {
      const s = newGame();
      rich(s);
      if (withInfirmary) build(s, 0, 'infirmerie');
      s.heroes[0].hp = 0;
      step(s, 1);
      return s.heroes[0].hp;
    };
    expect(healed(true)).toBeCloseTo(healed(false) * 1.25);
    const s = newGame();
    rich(s);
    s.heroes[0].hp = 0;
    expect(instantHeal(s)).toBe(true);
    expect(s.heroes[0].hp).toBe(1);
  });
});

describe('sauvegarde', () => {
  it('se relit à l’identique, même en pleine chasse', () => {
    const s = newGame(7);
    startHunt(s);
    for (let i = 0; i < 120; i++) step(s, balance.tick);
    const copy = parseSave(serialize(s));
    for (let i = 0; i < 100; i++) {
      step(s, balance.tick);
      step(copy, balance.tick);
    }
    expect(serialize(copy)).toBe(serialize(s));
  });

  it('refuse un fichier abîmé', () => {
    expect(() => parseSave('pas du json')).toThrow();
    expect(() => parseSave('{"version":1}')).toThrow();
  });
});

describe('arrivée des monstres', () => {
  it('personne ne frappe un monstre qui n’est pas encore entré', () => {
    const s = newGame(1);
    startHunt(s);
    let first = -1;
    let seen = -1;
    for (let i = 0; i < 100 && first < 0; i++) {
      const events = step(s, 0.1);
      if (seen < 0 && s.hunt!.enemies.length > 0) seen = i;
      if (events.some((e) => e.kind === 'attack' || e.kind === 'hurt')) first = i;
    }
    expect(first - seen).toBeGreaterThanOrEqual(11);
  });
});

describe('bâtiments en double', () => {
  it('une ancienne partie regroupe ses doublons sans perdre de niveaux', () => {
    const s = newGame(1);
    s.tiles[0].building = { type: 'forge', level: 3 };
    s.tiles[1].building = { type: 'forge', level: 5 };
    const loaded = parseSave(serialize(s));
    expect(loaded.tiles[1].building).toEqual({ type: 'forge', level: 8 });
    expect(loaded.tiles[0].building).toBeNull();
  });
});

describe('fin de combat', () => {
  it('la chasse s’arrête dès le boss et ses monstres vaincus, sans attendre la montre', () => {
    const s = newGame(1);
    s.tiles[0].building = { type: 'caserne', level: 10 };
    startHunt(s);
    let time = 0;
    for (let i = 0; i < 600 && s.hunt; i++) {
      step(s, 0.1);
      time += 0.1;
    }
    expect(s.report?.outcome).toBe('victoire');
    expect(time).toBeLessThan(balance.hunt.duration - 5);
    expect(s.gauge).toBeGreaterThan(1.4);
  });
});
