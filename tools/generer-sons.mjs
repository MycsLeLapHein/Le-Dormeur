// Synthétise les musiques et bruitages du Dormeur (originaux) : node tools/generer-sons.mjs
// Sorties en MP3 mono dans src/assets/audio/. Il faut ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const SR = 32000;
const OUT = new URL('../src/assets/audio/', import.meta.url).pathname;
const TAU = Math.PI * 2;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const buf = (s) => new Float32Array(Math.ceil(s * SR));

/** Ajoute une note ; `wrap` la fait reboucler au début (boucles sans couture). */
function add(out, at, dur, fn, wrap = false) {
  const start = Math.round(at * SR);
  for (let i = 0; i < dur * SR; i++) {
    let j = start + i;
    if (j >= out.length) {
      if (!wrap) break;
      j %= out.length;
    }
    out[j] += fn(i / SR, dur);
  }
}
const env = (t, dur, a, r) => Math.min(1, t / a, Math.max(0, (dur - t) / r));

// Instruments
const celesta = (f, v) => (t, d) => v * env(t, d, 0.004, 0.05) * Math.exp(-t * 4) * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 4 * t) * Math.exp(-t * 9));
const cloche = (f, v) => (t, d) => v * env(t, d, 0.004, 0.1) * Math.exp(-t * 2.2) * Math.sin(TAU * f * t + 2 * Math.exp(-t * 3) * Math.sin(TAU * f * 2.76 * t));
const nappe = (f, v) => (t, d) => v * env(t, d, 0.9, 1.2) * (Math.sin(TAU * f * t) + Math.sin(TAU * f * 1.004 * t) + 0.25 * Math.sin(TAU * f * 2.002 * t)) * 0.45;
const basse = (f, v) => (t, d) => v * env(t, d, 0.02, 0.1) * Math.exp(-t * 1.5) * (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2 * t));
const voix = (f, v) => (t, d) => {
  const p = TAU * f * t + 0.012 * f * Math.min(1, t) * Math.sin(TAU * 5 * t) / 5;
  return v * env(t, d, 0.25, 0.4) * (Math.sin(p) + 0.3 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p));
};
const tambour = (v) => (t, d) => v * env(t, d, 0.002, 0.03) * Math.exp(-t * 18) * Math.sin(TAU * (55 * t + 45 * (1 - Math.exp(-t * 30)) / 30));
/** Bruit filtré passe-bas ; la coupure peut varier avec le temps. */
function souffle(v, cut, a = 0.01, r = 0.1) {
  let y = 0;
  let y2 = 0;
  return (t, d) => {
    const k = 1 - Math.exp((-TAU * cut(t / d)) / SR);
    y += k * (rnd() - y);
    y2 += k * (y - y2);
    return v * env(t, d, a, r) * y2;
  };
}
/** Sinus dont la hauteur glisse de f0 à f1. */
function glisse(f0, f1, v, a = 0.01, r = 0.1) {
  let p = 0;
  return (t, d) => {
    p += (TAU * f0 * (f1 / f0) ** (t / d)) / SR;
    return v * env(t, d, a, r) * Math.sin(p);
  };
}

/** Réverbération : quatre échos bouclés. En boucle, deux passes rendent la queue continue. */
function reverb(dry, mix, wrap) {
  const out = Float32Array.from(dry);
  for (const [sec, fb] of [[0.0297, 0.78], [0.0371, 0.76], [0.0411, 0.74], [0.0437, 0.72]]) {
    const n = Math.round(sec * 2.3 * SR);
    const line = new Float32Array(n);
    let low = 0;
    let p = 0;
    for (let pass = 0; pass < (wrap ? 2 : 1); pass++) {
      for (let i = 0; i < dry.length; i++) {
        const y = line[p];
        low += 0.5 * (y - low);
        line[p] = dry[i] + low * fb;
        p = (p + 1) % n;
        if (!wrap || pass === 1) out[i] += (y * mix) / 4;
      }
    }
  }
  return out;
}

function save(name, data, peak = 0.8) {
  const max = data.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-9);
  const wav = Buffer.alloc(44 + data.length * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + data.length * 2, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(data.length * 2, 40);
  data.forEach((x, i) => wav.writeInt16LE(Math.round((x / max) * peak * 32767), 44 + i * 2));
  const tmp = `${OUT}${name}.wav`;
  writeFileSync(tmp, wav);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', tmp, '-codec:a', 'libmp3lame', '-b:a', '64k', `${OUT}${name}.mp3`]);
  rmSync(tmp);
}

/** Bruitage : `parts` = [début, durée, instrument]. */
function son(name, length, parts, mix = 0.35, peak = 0.8) {
  const dry = buf(length);
  for (const [at, dur, fn] of parts) add(dry, at, dur, fn);
  const out = reverb(dry, mix, false);
  for (let i = 0, n = SR * 0.05; i < n; i++) out[out.length - 1 - i] *= i / n;
  save(name, out, peak);
}

/**
 * Boucle musicale. La période est exacte, et on recopie une demi-seconde du début à la fin :
 * le lecteur boucle sur [0,1 s ; 0,1 s + période], ce qui efface le silence ajouté par le MP3.
 */
const periods = {};
function musique(name, bpm, chords, melody, { arp = celesta, drums = false, lead = cloche } = {}) {
  const beat = 60 / bpm;
  const bar = beat * 4;
  const loop = buf(bar * chords.length);
  periods[name] = loop.length / SR;
  chords.forEach((chord, b) => {
    const at = b * bar;
    for (const note of chord) add(loop, at, bar + 1.2, nappe(hz(note), 0.09), true);
    add(loop, at, beat * 2, basse(hz(chord[0] - 12), 0.28), true);
    add(loop, at + beat * 2, beat * 2, basse(hz(chord[0] - 12), 0.2), true);
    const up = [0, 1, 2, 1, 0, 2, 1, 2];
    up.forEach((n, i) => add(loop, at + (i * beat) / 2, 1.2, arp(hz(chord[n] + 12), i % 2 ? 0.07 : 0.11), true));
    if (drums) {
      for (let i = 0; i < 4; i++) add(loop, at + i * beat, 0.3, tambour(i % 2 ? 0.22 : 0.4), true);
      for (let i = 0; i < 8; i++) add(loop, at + (i + 0.5) * (beat / 2), 0.05, souffle(0.09, () => 7000, 0.002, 0.03), true);
    }
    (melody[b % melody.length] ?? []).forEach(([pos, note, len]) => add(loop, at + pos * beat, len * beat + 1, lead(hz(note), 0.17), true));
  });
  const wet = reverb(loop, 0.45, true);
  const file = new Float32Array(wet.length + SR / 2);
  for (let i = 0; i < file.length; i++) file[i] = wet[i % wet.length];
  save(`musique-${name}`, file, 0.7);
}

mkdirSync(OUT, { recursive: true });

// Musiques : accords en notes MIDI, mélodie en [temps, note, durée].
const [C, Am, F, G, Em, Dm] = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59], [50, 53, 57]];
musique('village', 72, [C, Em, F, G, Am, F, Dm, G], [
  [[0, 79, 1.5], [2, 76, 1], [3, 72, 1]], [[0, 74, 2], [2.5, 71, 1.5]], [[0, 72, 1], [1, 77, 1], [2, 81, 2]], [[0, 79, 3]],
  [[0, 76, 1.5], [2, 72, 2]], [[0, 77, 1], [1.5, 76, 0.5], [2, 72, 2]], [[0, 74, 1], [1, 77, 1], [2, 81, 1], [3, 77, 1]], [[0, 74, 3]],
]);
musique('combat', 112, [Am, F, C, G, Am, F, Dm, Em], [
  [[0, 76, 1], [1, 81, 0.5], [1.5, 79, 0.5], [2, 76, 2]], [[0, 77, 1.5], [2, 72, 2]], [[0, 76, 0.5], [0.5, 79, 0.5], [1, 84, 1.5], [3, 79, 1]], [[0, 74, 3]],
  [[0, 76, 1], [1, 81, 1], [2, 83, 1], [3, 84, 1]], [[0, 81, 2], [2, 77, 2]], [[0, 74, 1], [1, 77, 1], [2, 81, 2]], [[0, 83, 1.5], [2, 76, 2]],
], { drums: true });
const [Bbm, Gb, Db, Ab, F7] = [[58, 61, 65], [54, 58, 61], [49, 53, 56], [56, 60, 63], [53, 57, 63]];
musique('boss', 132, [Bbm, Bbm, Gb, Ab, Bbm, Db, Gb, F7], [
  [[0, 70, 0.75], [0.75, 73, 0.75], [1.5, 77, 2]], [[0, 75, 1], [1, 73, 1], [2, 70, 2]], [[0, 73, 1.5], [2, 78, 2]], [[0, 75, 3]],
  [[0, 82, 1], [1, 80, 0.5], [1.5, 77, 2]], [[0, 80, 2], [2, 77, 2]], [[0, 78, 1], [1, 77, 1], [2, 73, 2]], [[0, 75, 1], [1, 77, 1], [2, 81, 2]],
], { drums: true, lead: voix });
const [Fm9, Dbm, Ebs, Cm] = [[53, 56, 67], [49, 53, 60], [51, 58, 65], [48, 55, 63]];
musique('reve', 56, [Fm9, Dbm, Ebs, Cm], [
  [[0, 84, 2], [2.5, 79, 1.5]], [[1, 80, 3]], [[0, 82, 1], [1, 77, 1], [2, 75, 2]], [[0.5, 79, 3]],
], { arp: cloche, lead: voix });

// La bête
son('snore', 4.4, [
  [0, 1.9, souffle(1, (x) => 120 + 260 * x, 1.2, 0.5)], [0, 1.9, glisse(52, 66, 0.12, 0.9, 0.5)],
  [2.1, 2.1, souffle(0.7, (x) => 340 - 250 * x, 0.3, 1.2)], [2.1, 2, glisse(62, 44, 0.08, 0.3, 1)],
], 0.2, 0.6);
son('shiver', 1.8, [[0, 1.4, (t, d) => souffle(1, () => 260, 0.2, 0.5)(t, d) * (0.6 + 0.4 * Math.sin(TAU * 11 * t))], [0, 1.4, glisse(70, 55, 0.15, 0.3, 0.5)]]);
son('quake', 3, [[0, 2.6, souffle(1.6, (x) => 420 - 300 * x, 0.1, 1.2)], [0, 2.4, glisse(48, 30, 0.35, 0.05, 1)], [0.4, 0.4, tambour(0.5)], [1.1, 0.4, tambour(0.4)]]);
son('eye', 3, [[0, 2.2, glisse(65, 98, 0.3, 0.8, 0.8)], [0, 2.2, glisse(92, 139, 0.18, 1, 0.8)], [1.2, 1.6, cloche(hz(85), 0.25)], [1.3, 1.6, cloche(hz(86), 0.2)]], 0.5);
son('awakening', 5, [
  [0, 4, souffle(1.8, (x) => 90 + 1500 * Math.sin(Math.PI * x) ** 2, 0.6, 1.5)], [0, 3.5, glisse(40, 130, 0.35, 0.8, 1.2)],
  [1.4, 0.6, tambour(0.8)], [1.9, 0.6, tambour(0.6)],
  ...[60, 67, 72, 76, 79].map((n, i) => [2.6 + i * 0.12, 2.2, cloche(hz(n), 0.18)]),
], 0.5, 0.9);

// Féerie
son('lullaby', 5, [[0, 76], [0.7, 72], [1.4, 74], [2.1, 79], [2.8, 72]].flatMap(([at, n], i) => [[at, i === 4 ? 1.8 : 0.9, voix(hz(n), 0.25)], [at, 1.2, celesta(hz(n + 12), 0.1)]]), 0.6, 0.6);
const scintille = (at, notes, pas, v = 0.3) => notes.map((n, i) => [at + i * pas, 1.4, celesta(hz(n), v)]);
// Invocation : un grain de poussière descend en scintillant, se pose dans les poils, et la fée apparaît.
son('summon', 2.6, [
  ...[103, 100, 98, 96, 93, 91, 88].map((n, k) => [k * 0.13 + k * k * 0.006, 0.5, celesta(hz(n), 0.09)]),
  [0, 1.2, glisse(1800, 700, 0.04, 0.4, 0.3)],
  [1.12, 0.45, souffle(0.9, (x) => 2600 - 1800 * x, 0.04, 0.3)], [1.12, 0.3, glisse(190, 120, 0.16, 0.01, 0.2)],
  [1.45, 0.35, glisse(500, 1600, 0.14, 0.12, 0.15)], ...scintille(1.6, [84, 88, 91, 96], 0.06, 0.22),
], 0.45, 0.75);
son('rarete-commun', 1.4, scintille(0, [72, 79], 0.1), 0.4, 0.55);
son('rarete-rare', 1.8, scintille(0, [72, 76, 79, 84], 0.09), 0.45, 0.65);
son('summon-rare', 2.4, [...scintille(0, [69, 73, 76, 81, 85, 88], 0.08), [0.45, 1.6, nappe(hz(69), 0.25)], [0.45, 1.6, nappe(hz(76), 0.2)]], 0.55, 0.75);
son('rarete-legendaire', 3.8, [
  [0, 0.9, souffle(0.5, (x) => 300 + 6000 * x * x, 0.8, 0.05)], ...scintille(0.8, [72, 76, 79, 84, 88, 91, 96], 0.07),
  ...[60, 64, 67, 72].map((n) => [1.3, 2.4, voix(hz(n), 0.13)]), [1.3, 2.4, cloche(hz(96), 0.2)],
], 0.65, 0.9);
son('graft', 1.4, [[0, 0.5, glisse(180, 720, 0.35, 0.05, 0.1)], [0.05, 0.4, souffle(0.5, () => 1200, 0.05, 0.2)], ...scintille(0.45, [79, 86], 0.12, 0.25)]);

son('dream', 2.6, [[0, 1.8, glisse(220, 880, 0.12, 0.9, 0.6)], ...scintille(0.2, [77, 80, 84, 89], 0.22, 0.22), [0.2, 2, voix(hz(65), 0.15)]], 0.65, 0.7);
son('boss', 2.4, [[0, 0.5, tambour(0.9)], [0.45, 0.5, tambour(0.9)], [0.9, 1.3, voix(hz(46), 0.3)], [0.9, 1.3, voix(hz(52), 0.22)], [0.9, 1.3, souffle(0.6, () => 500, 0.05, 0.8)]], 0.45, 0.85);
son('talent', 1.6, [...scintille(0, [74, 78, 81, 86], 0.06, 0.25), [0.25, 1, cloche(hz(90), 0.2)]], 0.45, 0.65);
son('quest', 2, [[0, 0.5, cloche(hz(79), 0.3)], [0.16, 0.5, cloche(hz(83), 0.3)], [0.32, 1.3, cloche(hz(86), 0.3)], [0.32, 1.3, nappe(hz(67), 0.2)]], 0.4, 0.7);

// Sons courants (les autres viennent de SUBZERO : ABYSS, voir LISEZMOI.md)
son('hit', 0.35, [[0, 0.12, souffle(0.9, (x) => 3500 - 2500 * x, 0.002, 0.06)], [0, 0.15, glisse(420, 170, 0.3, 0.002, 0.08)]], 0.15, 0.5);
son('hurt', 0.5, [[0, 0.25, glisse(240, 110, 0.4, 0.003, 0.1)], [0, 0.15, souffle(0.7, () => 900, 0.002, 0.08)]], 0.2, 0.55);
son('heal', 1.1, scintille(0, [76, 81, 85], 0.09, 0.25), 0.5, 0.5);
son('spell', 1, [[0, 0.45, glisse(500, 1900, 0.2, 0.08, 0.2)], [0, 0.5, souffle(0.4, (x) => 800 + 5000 * x, 0.2, 0.2)], ...scintille(0.3, [88, 93], 0.08, 0.2)], 0.4, 0.55);
son('death', 0.7, [[0, 0.35, glisse(700, 120, 0.3, 0.005, 0.1)], [0.05, 0.3, souffle(0.8, (x) => 2500 - 2200 * x, 0.005, 0.15)]], 0.3, 0.55);
son('defeat', 2.4, [[0, 0.6, voix(hz(72), 0.25)], [0.4, 0.6, voix(hz(68), 0.25)], [0.8, 1.3, voix(hz(65), 0.28)], [0.8, 1.3, nappe(hz(53), 0.25)]], 0.5, 0.65);
son('upgrade', 1.6, [[0, 0.5, glisse(300, 900, 0.15, 0.1, 0.15)], ...scintille(0.1, [72, 76, 79, 84], 0.08, 0.28), [0.45, 1, cloche(hz(91), 0.15)]], 0.4, 0.7);
son('move', 0.6, [[0, 0.3, souffle(0.7, (x) => 600 + 1800 * Math.sin(Math.PI * x), 0.05, 0.12)], [0.28, 0.2, tambour(0.5)]], 0.25, 0.6);

writeFileSync(`${OUT}boucles.json`, `${JSON.stringify(periods, null, 2)}\n`);
