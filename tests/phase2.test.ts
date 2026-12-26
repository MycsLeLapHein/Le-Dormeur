import { describe, expect, it } from 'vitest';
import { balance, gacha, heroes, traits, world } from '../src/sim/data';
import {
  addGraft, applyOffline, awaken, bondKey, build, craftGraft, creature, dominantBuilding, dreamReady, heroStats, isNight,
  newGame, removeGraft, sing, startDream, startHunt, step, summon, toggleTeam,
} from '../src/sim/game';
import { parseSave, serialize } from '../src/sim/save';
import type { GameEvent, GameState } from '../src/sim/types';

const rich = (s: GameState) => {
  Object.assign(s.resources, { cristaux: 1e6, ecailles: 1e6, seve: 1e6 });
  s.counters = { ...s.counters, hunts: 99, bestZone: 5 };
  s.unlocked = ['berceuse', 'observatoire'];
  s.stardust = 1e6;
  return s;
};
function run(s: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < 1000 && s.hunt; i++) events.push(...step(s, balance.tick));
  return events;
}

describe('capsules', () => {
  it('les taux font 100 %', () => {
    expect(Object.values(gacha.rarities).reduce((a, r) => a + r.rate, 0)).toBeCloseTo(1);
  });

  it('garantit un rare tous les 10 tirages et un épique tous les 30', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = rich(newGame(seed));
      const pulls = Array.from({ length: 12 }, () => summon(s, 10)).flat();
      let rare = 0;
      let epic = 0;
      for (const p of pulls) {
        rare = p.rarity === 'commun' ? rare + 1 : 0;
        epic = p.rarity === 'commun' || p.rarity === 'rare' ? epic + 1 : 0;
        expect(rare).toBeLessThan(gacha.pity.rare);
        expect(epic).toBeLessThan(gacha.pity.epique);
      }
    }
  });

  it('les doublons montent les étoiles puis rendent de la poussière', () => {
    const s = rich(newGame(2));
    for (let i = 0; i < 60; i++) summon(s, 10);
    expect(s.heroes.every((h) => h.stars <= gacha.maxStars)).toBe(true);
    expect(s.heroes.find((h) => h.id === 'pixel')!.stars).toBe(gacha.maxStars);
    expect(new Set(s.heroes.map((h) => h.id)).size).toBe(s.heroes.length);
    expect(s.heroes.filter((h) => h.inTeam)).toHaveLength(4);
  });

  it('ne tire rien sans poussière', () => {
    const s = newGame();
    s.stardust = 99;
    expect(summon(s, 1)).toEqual([]);
  });

  it('on compose son équipe dans la limite des places', () => {
    const s = rich(newGame(2));
    summon(s, 10);
    const bench = s.heroes.find((h) => !h.inTeam)!;
    expect(toggleTeam(s, bench.id)).toBe(false);
    expect(toggleTeam(s, 'pixel')).toBe(true);
    expect(toggleTeam(s, bench.id)).toBe(true);
  });
});

describe('caractères, greffes et liens', () => {
  it('le protecteur encaisse à la place d’un allié en danger', () => {
    const seen = Array.from({ length: 10 }, (_, seed) => {
      const s = newGame(seed + 1);
      startHunt(s);
      s.hunt!.fighters = s.hunt!.fighters.filter((f) => f.id === 'brume' || f.id === 'pixel');
      const pixel = s.hunt!.fighters.find((f) => f.id === 'pixel')!;
      const events: GameEvent[] = [];
      for (let i = 0; i < 300 && s.hunt; i++) {
        pixel.hp = pixel.maxHp * 0.2;
        events.push(...step(s, balance.tick));
      }
      return events.some((e) => e.kind === 'status' && e.name === 'Je protège !');
    });
    expect(seen).toContain(true);
  });

  it('le peureux blessé se cache : plus de coups reçus', () => {
    const s = newGame(4);
    startHunt(s);
    const liane = s.hunt!.fighters.find((f) => f.id === 'liane')!;
    liane.hp = liane.maxHp * 0.2;
    const events = step(s, balance.tick);
    expect(events.some((e) => e.kind === 'hurt' && e.to === 'liane')).toBe(false);
    expect(liane.hp).toBeGreaterThan(liane.maxHp * 0.2);
  });

  it('une greffe renforce, se retire, et la troisième rend incontrôlable', () => {
    const s = newGame(6);
    s.grafts = { ecaille: 1, nerf: 1, oeil: 2 };
    const atk = heroStats(s, 'pixel').atk;
    expect(addGraft(s, 'pixel', 'oeil')).toBe(true);
    expect(heroStats(s, 'pixel').atk).toBeCloseTo(atk * 1.3);
    expect(removeGraft(s, 'pixel', 0)).toBe(true);
    expect(s.grafts.oeil).toBe(2);
    for (const g of ['oeil', 'oeil', 'nerf'] as const) addGraft(s, 'pixel', g);
    expect(addGraft(s, 'pixel', 'ecaille')).toBe(false);
    startHunt(s);
    const events = run(s);
    expect(events.some((e) => e.kind === 'status' && e.name === 'Incontrôlable !')).toBe(true);
    expect(events.some((e) => e.kind === 'spell' && e.from === 'pixel' && e.name === 'Frappe filante')).toBe(false);
  });

  it('les perles se changent en greffe', () => {
    const s = newGame();
    s.pearls = traits.graftPearls;
    expect(craftGraft(s, 'nerf')).toBe(true);
    expect([s.pearls, s.grafts.nerf]).toEqual([0, 1]);
  });

  it('chasser ensemble crée un duo', () => {
    const s = newGame(8);
    s.bonds[bondKey('brume', 'pixel')] = traits.bond.hunts;
    startHunt(s);
    expect(run(s).some((e) => e.kind === 'spell' && e.name.startsWith('Duo'))).toBe(true);
    expect(s.bonds[bondKey('brume', 'pixel')]).toBe(traits.bond.hunts + 1);
  });
});

describe('rêves, créatures, village', () => {
  it('le bâtiment dominant décide du boss rêvé', () => {
    const s = rich(newGame(3));
    expect(dominantBuilding(s)).toBeNull();
    build(s, 0, 'forge');
    for (let i = 0; i < 2; i++) build(s, 1, 'infirmerie');
    expect(dominantBuilding(s)).toBe('infirmerie');
    expect(dreamReady(s)).toBe(false);
    s.huntsSinceDream = world.dreams.everyHunts;
    expect(startDream(s)).toBe(true);
    step(s, balance.tick);
    expect(s.hunt!.enemies[0].type).toBe('reve-infirmerie');
  });

  it('un rêve vaincu rapporte poussière, perles et greffe', () => {
    const s = rich(newGame(3));
    for (let i = 0; i < 6; i++) build(s, 0, 'forge');
    for (let i = 0; i < 4; i++) build(s, 1, 'caserne');
    s.huntsSinceDream = 5;
    const before = s.stardust;
    startDream(s);
    run(s);
    expect(s.report?.outcome).toBe('reve');
    expect(s.stardust - before).toBe(world.rewards.dreamStardust);
    expect(s.pearls).toBe(world.rewards.dreamPearls);
    expect(s.huntsSinceDream).toBe(0);
  });

  it('chaque réveil change de créature et de règles', () => {
    const s = newGame();
    const seen = [creature(s).id];
    for (let i = 0; i < 3; i++) {
      awaken(s);
      seen.push(creature(s).id);
    }
    expect(seen).toEqual(['baleine', 'tortue', 'dragon', 'baleine']);
    expect(s.creaturesSeen).toHaveLength(3);
  });

  it('la berceuse calme la bête contre de la sève, puis se repose', () => {
    const s = rich(newGame());
    s.gauge = 60;
    expect(sing(s)).toBe(false);
    build(s, 0, 'berceuse');
    expect(sing(s)).toBe(true);
    expect(s.gauge).toBe(53);
    expect(sing(s)).toBe(false);
  });

  it('la nuit de rêve revient régulièrement', () => {
    const s = newGame();
    expect(isNight(s)).toBe(false);
    s.clock = world.night.every - 1;
    expect(isNight(s)).toBe(true);
    s.clock = world.night.every + 1;
    expect(isNight(s)).toBe(false);
  });
});

describe('absence', () => {
  const away = (seconds: number, setup: (s: GameState) => void = () => {}) => {
    const s = newGame(9);
    setup(s);
    return { s, report: applyOffline(s, seconds) };
  };

  it('rapporte des gains, plafonnés à 8 h, avec un résumé', () => {
    expect(away(30).report).toBeNull();
    const eight = away(8 * 3600).report!;
    const week = away(7 * 24 * 3600).report!;
    expect(eight.loot.cristaux).toBeGreaterThan(0);
    expect(week.loot).toEqual(eight.loot);
    expect(eight.events.length).toBeGreaterThan(0);
  });

  it('ne réveille jamais la bête : la jauge s’arrête à 95', () => {
    const { s } = away(8 * 3600, (g) => {
      g.gauge = 90;
      g.greed = 'goinfre';
    });
    expect(s.gauge).toBe(95);
    expect(s.awakenings).toBe(0);
  });

  it('termine la chasse en cours sans réveil', () => {
    const { s } = away(3600, (g) => {
      g.gauge = 94;
      g.greed = 'goinfre';
      startHunt(g);
    });
    expect(s.hunt).toBeNull();
    expect(s.gauge).toBe(95);
    expect(s.awakenings).toBe(0);
  });
});

describe('sauvegarde de la phase 1', () => {
  it('est reprise sans rien perdre', () => {
    const v1 = {
      version: 1, seed: 5, resources: { cristaux: 120, ecailles: 30, seve: 12 }, gauge: 40, awakenings: 1, greed: 'normal', zone: 1, zoneMax: 1,
      tiles: newGame().tiles.map((t, i) => (i === 0 ? { unlocked: true, building: { type: 'forge', level: 2 } } : t)),
      heroes: ['brume', 'pixel', 'liane', 'grappin', 'comete'].map((id) => ({ id, hp: 0.5 })), hunt: null, report: null, awakening: null,
    };
    const s = parseSave(JSON.stringify(v1));
    expect(s.version).toBe(3);
    expect(s.tiles).toHaveLength(16);
    expect(s.resources.cristaux).toBe(120);
    expect(s.tiles[0].building?.level).toBe(2);
    expect(s.heroes).toHaveLength(5);
    expect(s.stardust).toBe(gacha.startStardust);
    expect(parseSave(serialize(s))).toEqual(s);
  });

  it('tous les héros ont une rareté connue', () => {
    for (const h of heroes) expect(Object.keys(gacha.rarities)).toContain(h.rarity);
  });
});
