// Audit d'équilibrage : un joueur automatique joue 2 h dans trois styles.
// Lancer : npx vitest run --dir tools tools/audit.test.ts --disableConsoleIntercept (PAUSE, DECAY en option)
import { test } from 'vitest';
import { balance, buildings, heroes, talentNodes, BUILDING_IDS, RESOURCE_IDS } from '../src/sim/data';
import * as g from '../src/sim/game';
import type { GameState, Greed } from '../src/sim/types';

const MINUTES = Number(process.env.MINUTES ?? 120);
if (process.env.DECAY) balance.gauge.decayPerSecond = Number(process.env.DECAY);
const PAUSE = Number(process.env.PAUSE ?? 8); // secondes entre deux chasses

function manage(s: GameState): void {
  for (const q of g.openQuests(s)) g.claim(s, q.id);
  for (const n of talentNodes) g.learn(s, n.id);
  while (g.summon(s, 1).length);
  // Meilleure équipe.
  if (!s.hunt) {
    const score = (id: string) => { const st = g.heroStats(s, id); return st.maxHp * st.atk; };
    const size = g.teamSize(s);
    const byRole = (r: string) => s.heroes.filter((h) => heroes.find((d) => d.id === h.id)!.role === r).sort((a, b) => score(b.id) - score(a.id))[0];
    const team = new Set([byRole('tank'), byRole('soigneur'), byRole('recolteur')].filter(Boolean).map((h) => h!.id));
    for (const h of [...s.heroes].sort((a, b) => score(b.id) - score(a.id))) if (team.size < size) team.add(h.id);
    for (const h of s.heroes) h.inTeam = team.has(h.id);
  }
  // Construire ou améliorer le moins cher, tant que possible.
  for (let guard = 0; guard < 50; guard++) {
    const options: { total: number; run: () => boolean }[] = [];
    const total = (c: ReturnType<typeof g.buildingCost>) => RESOURCE_IDS.reduce((a, r) => a + c[r], 0);
    const locked = s.tiles.findIndex((t) => !t.unlocked);
    if (locked >= 0 && !s.tiles.some((t) => t.unlocked && !t.building) && g.canPay(s, g.tileCost(s))) options.push({ total: total(g.tileCost(s)), run: () => g.unlockTile(s, locked) });
    s.tiles.forEach((t, i) => {
      if (!t.unlocked) return;
      const types = t.building ? [t.building.type] : BUILDING_IDS.filter((b) => g.isAvailable(s, b) && !s.tiles.some((o) => o.building?.type === b));
      for (const type of types) {
        const level = t.building?.level ?? 0;
        const cost = g.buildingCost(type, level);
        if (level < g.levelCap(s) && g.canPay(s, cost)) options.push({ total: total(cost) * (t.building ? 1 : 0.5), run: () => g.build(s, i, type) });
      }
    });
    options.sort((a, b) => a.total - b.total);
    if (!options.length || !options[0].run()) break;
  }
  void buildings;
}

function play(greed: Greed, seed: number) {
  const s = g.newGame(seed);
  let t = 0, idle = PAUSE, lastDefeatZone = -1, cool = 0, dreamAt = 0;
  const out = { wake: [] as number[], hunts: 0, defeats: 0, dreams: 0, dreamWins: 0, zone: [0] as number[], zeroGauge: 0, gaugeSum: 0, samples: 0, waitHeal: 0, levels: 0, fairies: 0, kinds: 0, maxed: 0, stardustEarned: 0, assist: 1 };
  const dt = 0.1;
  while (t < MINUTES * 60) {
    if (!s.hunt) {
      idle += dt;
      if (idle >= PAUSE) {
        manage(s);
        if (s.gauge > 70 && greed !== 'goinfre') g.sing(s);
        const hp = s.heroes.filter((h) => h.inTeam).reduce((a, h) => a + h.hp, 0) / Math.max(1, s.heroes.filter((h) => h.inTeam).length);
        if (hp >= 0.7) {
          s.greed = greed;
          if (cool > 0 && --cool === 0) lastDefeatZone = -1;
          s.zone = lastDefeatZone >= 0 ? Math.max(0, Math.min(s.zoneMax, lastDefeatZone - 1)) : s.zoneMax;
          // Un rêve raté n'est retenté qu'après quelques chasses.
          if (out.hunts >= dreamAt && g.startDream(s)) { out.dreams++; dreamAt = out.hunts + 5; }
          else g.startHunt(s);
          idle = 0;
        } else out.waitHeal += dt;
      }
    }
    const wasZone = s.hunt?.zone ?? 0;
    const events = g.step(s, dt);
    t += dt;
    if (events.some((e) => e.kind === 'awakening')) { out.wake.push(t / 60); lastDefeatZone = -1; s.awakening = null; }
    if (events.some((e) => e.kind === 'huntEnd') && s.report) {
      out.hunts++;
      if (s.report.outcome === 'defaite') { out.defeats++; lastDefeatZone = wasZone; cool = 6; }
      if (s.report.outcome === 'reve') out.dreamWins++;
      if (s.report.newZone && out.zone[s.zoneMax] === undefined) out.zone[s.zoneMax] = t / 60;
    }
    if (Math.round(t * 10) % 50 === 0) { out.samples++; out.gaugeSum += s.gauge; if (s.gauge < 1) out.zeroGauge++; }
  }
  out.levels = s.tiles.reduce((a, x) => a + (x.building?.level ?? 0), 0);
  out.fairies = s.heroes.length;
  out.assist = g.assist(s);
  return { s, out };
}

test('audit', () => {
  const N = Number(process.env.RUNS ?? 12);
  const avg = (a: number[]) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null);
  console.log('decay/s', balance.gauge.decayPerSecond, 'pause', PAUSE);
  for (const greed of ['prudent', 'normal', 'goinfre'] as Greed[]) {
    const runs = Array.from({ length: N }, (_, i) => play(greed, i + 1).out);
    const col = (f: (o: (typeof runs)[number]) => number | undefined) => avg(runs.map(f).filter((v): v is number => v !== undefined));
    console.log(greed, JSON.stringify({
      reveil1_min: col((o) => o.wake[0]), reveil2_min: col((o) => o.wake[1]), reveils: col((o) => o.wake.length),
      jauge_moy: col((o) => o.gaugeSum / o.samples), pct_a_zero: col((o) => (100 * o.zeroGauge) / o.samples),
      chasses: col((o) => o.hunts), pct_defaites: col((o) => (100 * o.defeats) / o.hunts), attente_soin_min: col((o) => o.waitHeal / 60),
      reves: col((o) => o.dreams), reves_gagnes: col((o) => o.dreamWins),
      zones_min: [1, 4, 9, 14, 19, 29, 39].map((z) => [z + 1, col((o) => o.zone[z]), runs.filter((o) => o.zone[z] !== undefined).length]),
      zone_max: col((o) => o.zone.length), ajustement: col((o) => o.assist),
      niveaux: col((o) => o.levels), fees: col((o) => o.fairies),
    }));
  }
}, 600000);
