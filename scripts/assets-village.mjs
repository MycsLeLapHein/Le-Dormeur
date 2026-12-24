// La bête à fourrure, les emplacements, les bâtiments et les icônes.
import { INK, svg, path, line, circle, ellipse, linear, radial, glow, sparkle, star, eyes, cheeks, lock, rng } from './assets-lib.mjs';

const BEAST_W = 400, BEAST_H = 300;
const BEASTS = {
  beast: { light: '#c3adff', mid: '#8a6fd8', dark: '#4a3596', tip: '#efe6ff', nose: '#ff9ac8', extra: 'fins' },
  'beast-tortue': { light: '#a8ecc0', mid: '#4fae8c', dark: '#1f6660', tip: '#e8fff0', nose: '#ffb89a', extra: 'shell' },
  'beast-dragon': { light: '#ffc0a0', mid: '#e0688c', dark: '#7a2a68', tip: '#fff0e0', nose: '#ffd05a', extra: 'horns' },
};

function beast(c, seed) {
  const r = rng(seed);
  const pick = () => [c.light, c.mid, c.mid, c.dark][Math.floor(r() * 4)];
  const top = (x) => 46 + ((x - 200) / 196) ** 2 * 100;
  let out = '';
  if (c.extra === 'fins') out += [-1, 1].map((s) => path(`M${200 + s * 170} 196q${s * 50}-50 ${s * 24}-80-${s * 4} 34-${s * 46} 38z`, c.mid, 3)).join('');
  if (c.extra === 'horns') out += [-1, 1].map((s) => path(`M${200 + s * 96} 72q${s * 10}-48 ${s * 58}-62-${s * 20} 28-${s * 12} 74z`, '#ffe6a8', 3)).join('');
  // Poils qui dépassent tout autour.
  for (let pass = 0; pass < 2; pass++) {
    for (let x = 14; x <= 386; x += 13) {
      const a = -Math.PI / 2 + ((x - 200) / 196) * 1.05 + (r() - 0.5) * 0.4;
      out += lock(x + pass * 6, top(x) + 12, a, 24 + r() * 22 - pass * 7, 11, pass ? c.mid : c.dark, 2, (r() - 0.5) * 0.7);
    }
  }
  for (let y = 140; y <= 292; y += 16) {
    for (const s of [-1, 1]) out += lock(200 + s * 182, y, (s > 0 ? 0 : Math.PI) + s * (r() - 0.6) * 0.5, 20 + r() * 16, 11, c.mid, 2, s * 0.5);
  }
  out += path('M10 302V150C26 78 108 46 200 46s174 32 190 104v152z', 'url(#body)', 0);
  for (let row = 0; row < 14; row++) {
    for (let x = 20 + (row % 2) * 9; x <= 382; x += 19) {
      const yy = 62 + row * 18 + Math.abs(x - 200) ** 2 / 1100 + r() * 8;
      if (yy < top(x) + 8 || yy > 294 || ((x - 200) / 112) ** 2 + ((yy - 260) / 50) ** 2 < 1) continue;
      if (((Math.abs(x - 200) - 52) / 28) ** 2 + ((yy - 222) / 22) ** 2 < 1) continue;
      out += lock(x + r() * 6, yy, Math.PI / 2 + ((x - 200) / 200) * -0.7, 12 + r() * 9, 6, pick(), 0, (r() - 0.5) * 0.6);
    }
  }
  if (c.extra === 'shell') out += [[60, 110], [340, 110], [200, 62], [120, 74], [280, 74]].map(([x, y]) => path(`M${x - 22} ${y}l11-17h22l11 17-11 15h-22z`, '#2f7a6a', 2.5, 'opacity=".8"')).join('');
  // Museau (les yeux sont des images séparées).
  out += ellipse(200, 264, 92, 36, c.light, 0) + ellipse(200, 256, 70, 26, c.tip, 0, 'opacity=".55"');
  for (let i = 0; i < 22; i++) {
    const a = (i / 21) * Math.PI;
    out += lock(200 + Math.cos(a) * 86, 266 + Math.sin(a) * 30, a, 13, 8, c.light, 0, 0.4);
  }
  out += path('M184 247q16-11 32 0-4 15-16 16t-16-16z', c.nose, 3) + ellipse(193, 249, 5, 3, '#fff', 0, 'opacity=".7"') + line('M200 262v7M181 270q9 9 19-1q10 10 19 1', INK, 3.5);
  out += cheeks(200, 254, 82, 19, '#ff7fb8');
  for (const s of [-1, 1]) out += line(`M${200 + s * 46} 262q${s * 36}-6 ${s * 70} 2M${200 + s * 46} 272q${s * 34} 4 ${s * 62} 16`, c.tip, 2, 'opacity=".9"');
  for (let i = 0; i < 24; i++) out += sparkle(30 + r() * 340, 66 + r() * 140, 2 + r() * 3, c.tip, 0.7);
  return svg(BEAST_W, BEAST_H, out, linear('body', c.mid, c.dark), 3);
}

// Écran village : pelage vu de près (fond), puis touffes des bords (par-dessus).
const VW = 390, VH = 420;
function fur(c, seed) {
  const r = rng(seed);
  let out = `<rect width="${VW}" height="${VH}" fill="url(#body)"/>`;
  for (let row = -1; row < 22; row++) {
    for (let x = (row % 2) * 11 - 8; x <= VW + 10; x += 22) {
      const sway = Math.sin(x / 60 + row / 3) * 0.45;
      out += lock(x + r() * 8, row * 21 + r() * 10, Math.PI / 2 + sway + (r() - 0.5) * 0.4, 22 + r() * 16, 8, [c.light, c.mid, c.mid, c.dark, c.dark][Math.floor(r() * 5)], 0, (r() - 0.5) * 0.5);
    }
  }
  // Voile sombre : les bâtiments doivent rester lisibles par-dessus.
  out += `<rect width="${VW}" height="${VH}" fill="#1b1240" opacity=".22"/>`;
  for (let i = 0; i < 30; i++) out += sparkle(r() * VW, r() * VH, 2 + r() * 3, c.tip, 0.55);
  return svg(VW, VH, out, linear('body', c.mid, c.dark), 3);
}

function furEdges(c, seed) {
  const r = rng(seed);
  let out = '';
  const put = (x, y, a, len) => (out += lock(x, y, a + (r() - 0.5) * 0.7, len * (0.6 + r() * 0.7), 9, [c.light, c.mid, c.dark][Math.floor(r() * 3)], 1.8, (r() - 0.5) * 0.8));
  for (let x = 0; x <= VW; x += 12) {
    put(x, VH + 4, -Math.PI / 2, 32);
    put(x, -4, Math.PI / 2, 24);
  }
  for (let y = 0; y <= VH; y += 14) {
    put(-4, y, 0, 26);
    put(VW + 4, y, Math.PI, 26);
  }
  return svg(VW, VH, out, '', 3);
}

const eyePair = (state) => {
  const out = [-1, 1].map((s) => {
    const x = 90 + s * 52;
    if (state === 'closed') return line(`M${x - 20} 26q20 18 40 0`, INK, 5) + line(`M${x + s * 17} 32l${s * 8} 6M${x + s * 8} 36l${s * 4} 8`, INK, 3);
    const open = state === 'open' ? 1 : 0.4;
    return ellipse(x, 30, 21, 24 * open, '#fff6c8', 4) + ellipse(x, 30, 12, 20 * open, '#f0a020') + ellipse(x, 30, 6, 14 * open, INK) + circle(x - 6, 30 - 9 * open, 5 * open + 1, '#fff') +
      line(`M${x - 24} ${30 - 24 * open - 3}q24-10 48 0`, INK, 4);
  }).join('');
  return svg(180, 50, `<g transform="translate(0 -5)">${out}</g>`);
};

// Touffes posées devant les bâtiments, pour les enfoncer dans la fourrure.
const tuft = (c, seed, n, w) => {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    out += lock(w / 2 + t * (w - 24), 34, -Math.PI / 2 + t * 1.5 + (r() - 0.5) * 0.35, 13 + r() * 16 - Math.abs(t) * 6, 5.5, [c.light, c.mid][i % 2], 1.4, (r() - 0.5) * 0.8);
  }
  return svg(w, 40, out);
};

// Creux dans la fourrure, 80×50.
const slot = (fill, stroke, dash, mark = '') =>
  svg(80, 50, ellipse(40, 32, 36, 14, fill, 0, `stroke="${stroke}" stroke-width="3" ${dash ? 'stroke-dasharray="9 7"' : ''}`) + mark);

// --- Bâtiments : 3 apparences par bâtiment (niveaux 1-2, 3-4, 5 et plus). ---
const door = (x = 48, y = 88, w = 16, fill = '#6a3f2a') => path(`M${x - w / 2} ${y}v-${w * 0.8}q${w / 2}-${w * 0.8} ${w} 0v${w * 0.8}z`, fill) + circle(x + w * 0.22, y - w * 0.45, 1.6, '#ffd54a');
const win = (x, y, r = 6) => circle(x, y, r * 1.9, 'url(#lum)') + circle(x, y, r, '#ffe89a', 2) + line(`M${x - r} ${y}h${r * 2}M${x} ${y - r}v${r * 2}`, INK, 1.2);
const walls = (x, y, w, h, fill) => path(`M${x} ${y + h}V${y + 6}q${w / 2}-10 ${w} 0v${h - 6}z`, fill, 2.4);
const cap = (x, y, w, h, fill, dots = true) =>
  path(`M${x - w / 2} ${y}C${x - w / 2 + 2} ${y - h * 1.25} ${x + w / 2 - 2} ${y - h * 1.25} ${x + w / 2} ${y}q-${w / 2} ${h * 0.35}-${w} 0z`, fill, 2.4) +
  (dots ? ellipse(x - w * 0.22, y - h * 0.52, w * 0.09, h * 0.14, '#fff', 0, 'opacity=".85"') + ellipse(x + w * 0.16, y - h * 0.68, w * 0.07, h * 0.11, '#fff', 0, 'opacity=".85"') + ellipse(x + w * 0.28, y - h * 0.25, w * 0.05, h * 0.09, '#fff', 0, 'opacity=".85"') : '');
const flag = (x, y, c) => line(`M${x} ${y}v-18`, INK, 2) + path(`M${x} ${y - 18}l16 5-16 6z`, c, 1.6);
const turret = (x, y, wall, roof) => walls(x - 9, y, 18, 88 - y, wall) + cap(x, y + 7, 27, 20, roof, false) + win(x, y + 18, 4) + star(x, y - 13, 4, '#ffd54a');
const gem = (x, y, s, c) => path(`M${x} ${y - 18 * s}l${8 * s} ${9 * s}-${3 * s} ${15 * s}h-${10 * s}l-${3 * s}-${15 * s}z`, c, 2) + line(`M${x - 2 * s} ${y - 12 * s}l-${2 * s} ${10 * s}`, '#fff', 1.5);

export const BUILDINGS = {
  forge: { wall: '#d8825c', roof: '#8a3a4a', draw: (l, w, r) => path(`M62 50V${22 - l * 3}h12v34`, '#8a7088', 2.4) + circle(70, 14 - l * 3, 6, '#e8e0ff', 1.5) + circle(79, 8 - l * 2, 4, '#e8e0ff', 1.5) + walls(20, 46, 56, 42, w) + cap(48, 52, 70, 28, r) + path('M35 88V70q13-16 26 0v18z', '#3a1f30') + ellipse(48, 82, 15, 12, 'url(#lum)') + path('M41 88q-3-12 7-18 0 8 5 9 5 4 2 9z', '#ffab3a', 1.4) + path('M72 78h18l-6 5v5h-7v-5z', '#6a6488', 1.8) },
  caserne: { wall: '#9aa8d8', roof: '#4a4aa0', draw: (l, w, r) => walls(18, 48, 60, 40, w) + path('M16 52v-12h9v6h8v-6h9v6h12v-6h9v6h8v-6h9v12z', w, 2.4) + cap(48, 41, 34, 24, r, false) + flag(48, 24, '#ff5d7a') + door(48, 88, 20, '#4a3560') + path('M24 58h11v12l-5.5 6-5.5-6z', '#ff5d7a', 1.8) + path('M61 58h11v12l-5.500 6-5.500-6z', '#ff5d7a', 1.8) },
  infirmerie: { wall: '#fff2e0', roof: '#ff8ab0', draw: (l, w, r) => walls(22, 50, 52, 38, w) + cap(48, 55, 70, 36, r, false) + circle(48, 36, 11, '#fff', 2) + path('M48 43q-13-8-6-13 4-2 6 3 2-5 6-3 7 5-6 13z', '#ff4a78', 1.2) + door(48) + win(32, 70) + win(64, 70) + path('M12 88q-4-16 8-20 4 12-8 20zM84 88q4-16-8-20-4 12 8 20z', '#6fd07a', 1.8) },
  berceuse: { wall: '#b8a0f0', roof: '#5a48b0', draw: (l, w, r) => walls(24, 52, 48, 36, w) + cap(48, 57, 64, 30, r, false) + path('M52 8a17 17 0 1 0 16 24A14 14 0 0 1 52 8z', '#ffe27a', 2.2) + door(48, 88, 18, '#3a2a70') + win(33, 68, 5) + win(63, 68, 5) + line('M14 42V26l9-3v15M80 52V38l8-3v13', INK, 2) + circle(11, 42, 4, INK) + circle(20, 39, 4, INK) + circle(77, 52, 4, INK) + circle(85, 49, 4, INK) },
  observatoire: { wall: '#e0d0f8', roof: '#3a8ac0', draw: (l, w, r) => walls(26, 50, 44, 38, w) + path('M22 52q0-32 26-32t26 32z', r, 2.4) + path('M52 36l24-24 9 9-24 24z', '#ffd54a', 2) + ellipse(81, 15, 5, 8, '#aef0ff', 2, 'transform="rotate(45 81 15)"') + line('M30 40q4-12 14-15', '#fff', 3, 'opacity=".6"') + door(48) + win(36, 66, 5) + win(60, 66, 5) },
  mine: { wall: '#7a6a9a', roof: '#5a4a80', draw: (l, w, r) => path('M10 88q2-44 38-46t38 46z', w, 2.4) + path('M32 88V70q16-18 32 0v18z', '#1f1438') + line('M30 88V68h36v20', '#a8784a', 4) + gem(20, 62, 1.1, '#7ae8ff') + gem(78, 66, 1.3, '#b890ff') + gem(48, 46, 1.1 + l * 0.25, '#7ae8ff') + path('M62 80h20l-3 9h-14z', '#a8784a', 1.8) + gem(72, 82, 0.55, '#ff9ae0') },
  verger: { wall: '#a86a48', roof: '#5ab86a', draw: (l, w, r) => path('M41 88q4-18 0-34h14q-4 16 0 34z', w, 2.4) + [[28, 48, 18], [68, 48, 18], [48, 34, 24 + l * 2]].map(([x, y, s]) => circle(x, y, s, r, 2.4)).join('') + [[24, 46], [44, 26], [66, 42], [52, 50], [36, 56], [72, 56]].slice(0, 2 + l * 1.5).map(([x, y]) => path(`M${x} ${y - 7}q8 10 0 13t0-13z`, '#ffc04a', 1.6)).join('') + path('M16 76h16l-3 12H19z', '#c89060', 2) + circle(24, 75, 5, '#ffc04a', 1.6) },
  atelier: { wall: '#70b8b0', roof: '#2a6a80', draw: (l, w, r) => walls(20, 48, 56, 40, w) + cap(48, 54, 74, 32, r, false) + [30, 48, 66].map((x) => path(`M${x - 9} 40q9 14 18 0`, '#8ae8d8', 1.6)).join('') + [39, 57].map((x) => path(`M${x - 9} 31q9 14 18 0`, '#8ae8d8', 1.6)).join('') + door(36, 88, 16) + win(62, 68, 7) + path('M72 88q2-18 12-18t10 18z', '#c8fff0', 1.8) },
  fontaine: { wall: '#b8c8f0', roof: '#6ad8ff', draw: (l, w, r) => ellipse(48, 78, 38, 12, r, 2.4) + path('M10 78q4 14 38 14t38-14q-6 10-38 10T10 78z', w, 2.4) + path('M42 78V48h12v30z', w, 2) + ellipse(48, 48, 20, 7, r, 2.4) + line('M48 40Q30 20 22 62M48 40q18-20 26 22M48 40V22', '#aef0ff', 3.5) + star(48, 18, 9, '#ffe27a', 2) + sparkle(20, 40, 5) + sparkle(78, 36, 4) },
  lanterne: { wall: '#6a5aa0', roof: '#ffb84a', draw: (l, w, r) => ellipse(48, 40, 34, 34, 'url(#lum)') + path('M43 88q2-30-4-44 2-16 18-20l3 7q-12 3-11 12 5 18 3 45z', w, 2.4) + line('M58 27v9', INK, 2) + path('M46 40q12-10 24 0l-3 24q-9 8-18 0z', '#fff0a0', 2.4) + path('M44 40q14-16 28 0z', r, 2.4) + line('M58 42v26M49 52q9 4 18 0', r, 2) + path('M52 70h12l-6 8z', r, 1.6) + sparkle(26, 44, 3 + l) + sparkle(80, 66, 2 + l) + path('M28 88q8-16 20 0zM50 88q10-12 18 0z', '#6fd07a', 1.8) },
};

function building(name, level) {
  const b = BUILDINGS[name];
  const defs = glow('lum', '#ffe27a', 0.75) + radial('portal', '#fff6c8', '#b06aff', 0.5, 0.5, 0.6);
  let out = ellipse(48, 89, 40, 6, '#000', 0, 'opacity=".28"');
  if (level === 3) out += ellipse(48, 52, 48, 46, 'url(#lum)', 0, 'opacity=".6"') + turret(14, 46, b.wall, b.roof);
  if (level >= 2) out += turret(84, 54, b.wall, b.roof);
  out += b.draw(level, b.wall, b.roof);
  if (level >= 2) out += flag(8, 88, b.roof) + circle(12, 90, 4, '#ff9ac8', 1.4) + circle(21, 91, 3, '#8ae0ff', 1.4);
  if (level === 3) out += star(48, 7, 6.500, '#ffd54a', 1.6) + sparkle(8, 22, 5) + sparkle(90, 30, 5) + sparkle(28, 10, 4);
  return svg(96, 96, out, defs);
}

// --- Icônes ---
const icon = (body, defs = '') => svg(48, 48, body, defs);
const badge = (c, body) => icon(circle(24, 24, 21, c, 3) + ellipse(18, 13, 10, 5, '#fff', 0, 'opacity=".35"') + body);
const ICONS = {
  cristaux: icon(gem(14, 40, 1.2, '#b890ff') + gem(34, 40, 1.1, '#ff9ae0') + gem(24, 42, 2, '#7ae8ff')),
  ecailles: icon(path('M6 12q18-12 36 0 2 24-18 32Q4 36 6 12z', '#5ad0a8', 3) + line('M14 16q10 10 20 0M16 28q8 7 16 0', '#d8fff0', 3)),
  seve: icon(path('M24 4q22 26 8 36t-20 0Q2 30 24 4z', '#ffb83a', 3) + ellipse(17, 29, 4, 7, '#fff', 0, 'opacity=".6"')),
  poussiere: icon(star(22, 24, 18, '#ffe27a', 3) + sparkle(39, 9, 8, '#fff6c8') + sparkle(40, 39, 6, '#fff6c8')),
  perle: icon(circle(24, 24, 18, 'url(#p)', 3) + ellipse(17, 16, 6, 4, '#fff'), radial('p', '#fff', '#ff9ad8')),
  ameliorer: badge('#5ad07a', path('M24 9l13 14h-7v15H18V23h-7z', '#fff', 2.4)),
  deplacer: badge('#5aa8ff', path('M24 6l6 8h-4v8h8v-4l8 6-8 6v-4h-8v8h4l-6 8-6-8h4v-8h-8v4l-8-6 8-6v4h8v-8h-4z', '#fff', 2)),
  construire: badge('#ffab3a', line('M15 35l14-14', INK, 9) + line('M15 35l14-14', '#fff', 4) + path('M22 12l8-4 12 12-4 6z', '#fff', 2.4)),
  detruire: badge('#ff6a7a', line('M15 15l18 18M33 15L15 33', INK, 10) + line('M15 15l18 18M33 15L15 33', '#fff', 5)),
  valider: badge('#5ad07a', line('M13 25l8 8 15-17', INK, 10) + line('M13 25l8 8 15-17', '#fff', 5)),
  talents: badge('#a878ff', line('M24 36V25M24 25L14 17M24 25l10-8', '#fff', 3) + [[24, 36], [14, 16], [34, 16], [24, 25]].map(([x, y]) => circle(x, y, 5, '#ffe27a', 2)).join('')),
  invoquer: badge('#ff7ac8', star(24, 24, 13, '#fff6a8', 2.4) + sparkle(37, 35, 6, '#fff')),
  verrou: badge('#8a80a8', path('M16 22v-5q8-12 16 0v5', 'none', 3) + path('M12 22h24v17H12z', '#ffd54a', 2.4) + circle(24, 30, 3, INK)),
};

// Invocation : un grain de poussière tombe dans les poils et la fée en sort.
const RARITIES = { commun: '#cfd8ff', rare: '#5ac0ff', epique: '#d07cff', legendaire: '#ffc43a' };
const dust = (c) => svg(64, 64, circle(32, 32, 31, 'url(#h)') + [0, 1, 2, 3, 4, 5, 6].map((i) => circle(32 + Math.cos(i * 0.9) * 8, 32 + Math.sin(i * 0.9) * 8, 6, c)).join('') + circle(32, 32, 10, '#fffbe8') + sparkle(32, 32, 20, '#fff') + sparkle(50, 14, 6, c) + sparkle(12, 46, 4, c), glow('h', c, 0.95));
const trail = (c) => svg(48, 200, path('M24 196Q8 110 22 4q2-6 4 0 14 106-2 192z', 'url(#t)', 0) + [20, 52, 90, 120, 150].map((y, i) => sparkle(24 + (i % 2 ? 11 : -11), y, 3 + i, c)).join(''), linear('t', 'rgba(255,255,255,0)', c));
const burst = (c) => svg(200, 200, circle(100, 100, 98, 'url(#h)') + [...Array(14)].map((_, i) => `<path d="M100 100L94 4h12z" fill="${c}" opacity=".45" transform="rotate(${i * 25.7} 100 100)"/>`).join('') + circle(100, 100, 34, 'url(#w)') + [...Array(10)].map((_, i) => sparkle(100 + Math.cos(i * 2.4) * (40 + i * 5), 100 + Math.sin(i * 2.4) * (40 + i * 5), 5 + (i % 3) * 3, '#fff')).join(''), glow('h', c, 0.85) + glow('w', '#ffffff', 1));
// Nid de poils où tombe le grain : l'arrière passe derrière la fée, l'avant devant.
function nest(c, seed, front) {
  const r = rng(seed);
  let out = front ? '' : ellipse(120, 66, 80, 28, c.dark, 0);
  for (let i = 0; i < 70; i++) {
    const a = (front ? 0.02 : 1.02) * Math.PI + (i % 35) / 34 * Math.PI * 0.96;
    const k = i < 35 ? 1 : 0.8;
    out += lock(120 + Math.cos(a) * 82 * k, 66 + Math.sin(a) * 26 * k, -Math.PI / 2 + Math.cos(a) * 1.1 + (r() - 0.5) * 0.4, 18 + r() * 18, 8, [c.light, c.mid, c.mid, c.dark][i % 4], 1.6, (r() - 0.5) * 0.8);
  }
  return svg(240, 120, out, '', 3);
}
const puff = (c) => svg(160, 100, [...Array(18)].map((_, i) => { const a = Math.PI + (i / 17) * Math.PI; return lock(80 + Math.cos(a) * (34 + (i % 3) * 9), 86 + Math.sin(a) * (34 + (i % 3) * 9), a, 16 + (i % 4) * 4, 5, i % 2 ? c.light : c.mid, 1.4, 0.4); }).join('') + sparkle(30, 30, 8, c.tip) + sparkle(132, 40, 6, c.tip) + sparkle(84, 16, 7, c.tip));

const frame = (c, gems) => svg(96, 120, `<rect x="4" y="4" width="88" height="112" rx="14" fill="url(#f)" stroke="${INK}" stroke-width="8"/><rect x="4" y="4" width="88" height="112" rx="14" fill="none" stroke="${c}" stroke-width="4"/>` + [...Array(gems)].map((_, i) => star(48 + (i - (gems - 1) / 2) * 15, 108, 7, '#ffd54a', 1.6)).join(''), radial('f', c, '#1d1248', 0.5, 0.4, 0.8));

export function village() {
  const files = {};
  Object.entries(BEASTS).forEach(([name, c], i) => {
    files[name] = beast(c, 11 + i);
    const suffix = name.slice('beast'.length);
    files[`fur-tuft${suffix}`] = tuft(c, 40 + i, 13, 112);
    files[`fur-wisp${suffix}`] = tuft(c, 70 + i, 5, 48);
  });
  for (const s of ['closed', 'half', 'open']) files[`eyes-${s}`] = eyePair(s);
  files['slot-libre'] = slot('rgba(30,18,70,.45)', '#e0d4ff', true, line('M40 24v16M32 32h16', '#f0e8ff', 4));
  files['slot-ferme'] = slot('rgba(20,12,50,.65)', '#8a78c0', false, path('M34 26v-4q6-9 12 0v4', 'none', 2.5) + path('M31 26h18v13H31z', '#ffd54a', 2));
  files['slot-selected'] = slot('rgba(255,226,122,.4)', '#ffe27a', false);
  files['slot-valid'] = slot('rgba(90,224,154,.4)', '#5be09a', true);
  files['slot-invalid'] = slot('rgba(255,107,122,.4)', '#ff6b7a', true);
  Object.entries(BEASTS).forEach(([name, c], i) => {
    const suffix = name.slice('beast'.length);
    files[`village-fond${suffix}`] = fur(c, 101 + i);
    files[`village-poils${suffix}`] = furEdges(c, 201 + i);
  });
  for (const name of Object.keys(BUILDINGS)) for (const level of [1, 2, 3]) files[`building-${name}-${level}`] = building(name, level);
  for (const [name, body] of Object.entries(ICONS)) files[`icon-${name}`] = body;
  for (const [rarity, color] of Object.entries(RARITIES)) {
    files[`summon-dust-${rarity}`] = dust(color);
    files[`summon-trail-${rarity}`] = trail(color);
    files[`summon-burst-${rarity}`] = burst(color);
  }
  files['summon-nest-back'] = nest(BEASTS.beast, 301, false);
  files['summon-nest-front'] = nest(BEASTS.beast, 302, true);
  files['summon-puff'] = puff(BEASTS.beast);
  files.grain = dust('#fff0a8');
  files['frame-commun'] = frame('#b8c0e0', 1);
  files['frame-rare'] = frame('#5ac0ff', 2);
  files['frame-epique'] = frame('#c078ff', 3);
  files['frame-legendaire'] = frame('#ffc43a', 4);
  return files;
}
