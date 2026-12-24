// Parasites, boss de zone et boss de rêve.
import { INK, svg, path, line, circle, ellipse, radial, glow, sparkle, star, eyes, cheeks, lock } from './assets-lib.mjs';

const fang = (x, y, s = 1) => path(`M${x - 6 * s} ${y}q${6 * s} ${5 * s} ${12 * s} 0l-${3 * s} ${s}-${s} ${3 * s}-${2 * s}-${3 * s}-${2 * s} ${3 * s}-${s}-${3 * s}z`, '#fff', 1.4);
const shadow = ellipse(32, 60, 22, 3, '#000', 0, 'opacity=".25"');
const legs = line('M14 46l-8 11M22 52l-4 9M42 52l4 9M50 46l8 11', INK, 4);
const crown = (y = 3) => path(`M20 ${y + 10}l-1-11 7 5 6-7 6 7 7-5-1 11z`, '#ffd54a', 1.8) + circle(32, y + 5, 2, '#ff5d8f');

const mob = (a, b, draw, extra = '') => svg(64, 64, shadow + draw, radial('g', a, b) + glow('h', '#ffffff', 0.7) + extra);

const tique = () => mob('#c4efff', '#4aa8e8',
  legs + path('M32 8l23 20-6 24-17 4-17-4-6-24z', 'url(#g)') + path('M32 8L21 30l11 24 11-24z', '#fff', 0, 'opacity=".35"') +
  path('M18 17l-3-12 11 6zM46 17l3-12-11 6z', '#a8e8ff', 1.8) + eyes(32, 36, 10, 4.5, '#1f6ac0', 'angry') + cheeks(32, 45, 15, 3.5) + fang(32, 46, 0.8) + sparkle(46, 22, 5, '#fff'));

const ver = () => mob('#c8f58a', '#4a9a3a',
  [[52, 50, 8], [43, 48, 10], [34, 44, 11]].map(([x, y, r]) => circle(x, y, r, 'url(#g)', 2) + path(`M${x - 4} ${y - r + 1}l4-7 4 7z`, '#e8d060', 1.4)).join('') +
  circle(21, 36, 17, 'url(#g)', 2) + line('M14 22q-6-10-10-8M26 21q2-10 8-10', INK, 2) + circle(4, 14, 3, '#ff8ac0', 1.5) + circle(34, 11, 3, '#ff8ac0', 1.5) +
  eyes(20, 34, 7, 3.6, '#2a7a2a') + cheeks(20, 41, 11, 3) + line('M17 43q3 3 6 0', INK, 1.8));

const spore = () => mob('#ffc4ec', '#c04aa8',
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 4; const x = 32 + Math.cos(a) * 24, y = 33 + Math.sin(a) * 24; return line(`M32 33L${x.toFixed(1)} ${y.toFixed(1)}`, '#a03a90', 2.5) + circle(x, y, 4, '#ffd0f0', 1.6); }).join('') +
  circle(32, 33, 18, 'url(#g)', 2) + circle(24, 23, 3, '#fff', 0, 'opacity=".7"') + eyes(32, 33, 7, 3.8, '#7a1a6a') + cheeks(32, 41, 11, 3) + ellipse(32, 43, 2.5, 3, INK));

const puce = () => mob('#ffb08a', '#c0402a',
  line('M20 44L6 34l6 24M44 44l14-10-6 24M26 50l-2 10M38 50l2 10', INK, 4) + ellipse(32, 36, 19, 20, 'url(#g)', 2) +
  line('M14 36q18 8 36 0M18 47q14 6 28 0', '#8a2418', 2) + line('M26 18Q20 2 10 6M38 18q6-16 16-12', INK, 2) + circle(10, 6, 3, '#ffd54a', 1.4) + circle(54, 6, 3, '#ffd54a', 1.4) +
  eyes(32, 31, 8, 4.5, '#8a1a10') + path('M27 41q5 6 10 0z', INK, 1.4));

const mite = () => mob('#f0dcc0', '#a07a58',
  [-1, 1].map((s) => `<g transform="translate(32 36) scale(${s} 1)">${path('M8 -4Q34 -26 30 4q-2 20-22 12z', '#d8c0a0', 2) + circle(21, -4, 5, '#8a6a9a', 1.4)}</g>`).join('') +
  ellipse(32, 38, 15, 19, 'url(#g)', 2) + line('M26 21Q18 4 8 8M38 21q8-17 18-13', INK, 2) + [10, 54].map((x) => circle(x, 8, 2.5, '#d8c0a0', 1.4)).join('') +
  eyes(32, 33, 7, 4.2, '#6a3a1a') + cheeks(32, 41, 11, 3) + line('M29 43q3 3 6 0', INK, 1.8) + line('M19 48q13 6 26 0', '#7a5a40', 1.8));

const pou = () => mob('#e8f0a0', '#8a9a30',
  line('M20 42L5 36M20 48L6 54M26 54l-6 7M44 42l15-6M44 48l14 6M38 54l6 7', INK, 4) + ellipse(32, 45, 17, 15, 'url(#g)', 2) + line('M18 46q14 6 28 0M21 53q11 4 22 0', '#6a7a20', 1.6) +
  circle(32, 27, 16, 'url(#g)', 2) + line('M25 13l-5-8M39 13l5-8', INK, 2) + eyes(32, 26, 7, 4.2, '#4a5a10', 'angry') + fang(32, 34, 0.8));

const moustique = () => mob('#d0c8ff', '#4a3a90',
  [-1, 1].map((s) => `<g transform="translate(32 28) scale(${s} 1)">${ellipse(19, -8, 16, 8, '#d8f4ff', 1.5, 'opacity=".75" transform="rotate(-28 19 -8)"')}</g>`).join('') +
  line('M24 48l-8 12M40 48l8 12M32 50v10', INK, 2) + circle(32, 32, 17, 'url(#g)', 2) + path('M29 38h6l-3 22z', '#ff7a8a', 1.6) + eyes(32, 29, 8, 5, '#d02a5a') + line('M24 17l-6-10M40 17l6-10', INK, 2) + sparkle(54, 48, 4));

const chardon = () => mob('#e8a8ff', '#7a2a9a',
  [...Array(14)].map((_, i) => lock(32 + Math.cos(i * Math.PI / 7) * 16, 34 + Math.sin(i * Math.PI / 7) * 16, i * Math.PI / 7, 13, 4, i % 2 ? '#d060e0' : '#8ac860', 1.4, 0.1)).join('') +
  circle(32, 35, 18, 'url(#g)', 2) + eyes(32, 34, 8, 4.4, '#5a0a7a', 'angry') + cheeks(32, 42, 13, 3) + path('M27 44q5 4 10 0z', INK, 1.4) + line('M26 53l-4 7M38 53l4 7', '#3f8a3c', 3.5));

const araignee = () => mob('#b8a0e0', '#3a2860',
  [-1, 1].map((s) => `<g transform="translate(32 38) scale(${s} 1)">${line('M12-6L24-20l6 8M15 0l14-6 2 12M15 7l13 5-1 11M11 12l8 9-3 8', INK, 3.5)}</g>`).join('') +
  circle(32, 40, 18, 'url(#g)', 2) + path('M32 24l4 7-4 7-4-7z', '#ff5d8f', 1.2) + eyes(32, 43, 7, 4.2, '#c02060') + [24, 40].map((x) => circle(x, 33, 2.6, INK) + circle(x - 0.8, 32, 0.9, '#fff')).join('') + fang(32, 51, 0.8) + line('M32 0v22', '#e8e0ff', 1));

const follet = () => mob('#eaffff', '#3ac8ff',
  ellipse(32, 34, 30, 28, 'url(#h)') + path('M32 4q4 12 14 20t6 22q-6 14-20 14T12 46Q8 34 18 24q0 8 6 10-4-18 8-30z', 'url(#g)') +
  eyes(32, 42, 8, 4.2, '#0a5a9a') + path('M28 50q4 5 8 0z', INK, 1.2) + sparkle(8, 18, 5) + sparkle(56, 14, 4));

const boss = (a, b, decor, face) => mob(a, b, decor + face + crown());

const tiqueReine = () => boss('#d8f4ff', '#3a7ad0',
  line('M12 40L2 56M20 50l-6 12M44 50l6 12M52 40l10 16', INK, 5) + path('M32 10l27 18-7 27-20 6-20-6-7-27z', 'url(#g)', 2.4) + path('M32 10L20 34l12 27 12-27z', '#fff', 0, 'opacity=".3"') + path('M9 26L2 10l14 8zM55 26l7-16-14 8z', '#b8e8ff', 2),
  eyes(32, 37, 11, 5.5, '#1a4aa0', 'angry') + fang(32, 49, 1.3));

const verAncien = () => boss('#d8e878', '#4a7a2a',
  [[55, 52, 8], [46, 51, 11], [20, 51, 11], [9, 52, 8]].map(([x, y, r]) => circle(x, y, r, 'url(#g)', 2) + path(`M${x - 4} ${y - r + 2}l4-8 4 8z`, '#c8a040', 1.4)).join('') + circle(32, 34, 24, 'url(#g)', 2.4),
  line('M17 24l10 4M47 24l-10 4', '#f0f0e0', 4) + eyes(32, 34, 10, 4.8, '#2a5a10') + path('M20 46q12 14 24 0-12 4-24 0z', '#f4f0e0', 1.8) + line('M26 49l-2 9M38 49l2 9M32 50v10', '#e8e4d0', 2.5));

const sporeMere = () => boss('#ffd0f4', '#8a2a90',
  [...Array(10)].map((_, i) => { const a = i * Math.PI / 5 + 0.3; const x = 32 + Math.cos(a) * 26, y = 37 + Math.sin(a) * 21; return line(`M32 37L${x.toFixed(1)} ${y.toFixed(1)}`, '#7a2a80', 3) + circle(x, y, 5.5, '#ffb8ec', 1.8) + circle(x - 1.5, y - 1.5, 1.5, '#fff'); }).join('') + circle(32, 36, 21, 'url(#g)', 2.4),
  eyes(32, 36, 9, 5, '#6a0a6a', 'angry') + path('M25 47q7 8 14 0z', '#5a0a4a', 1.6));

const golem = () => mob('#c8c0d8', '#4a4460',
  path('M14 26h36l4 30H10z', 'url(#g)', 2.4) + path('M2 28h12v22H4zM50 28h12l-2 22H50z', 'url(#g)', 2) + path('M10 8h40l6 8H46v10H18V16H8z', '#6a6488', 2.2) + star(32, 45, 8, '#ff9a3a', 1.4) + ellipse(32, 45, 14, 12, 'url(#h)') +
  eyes(32, 30, 9, 4, '#ff6a1a', 'angry') + sparkle(56, 8, 5, '#ffb04a') + sparkle(6, 16, 4, '#ffb04a'));

const legion = () => mob('#d8e0ff', '#6a70c0',
  [[10, 30], [54, 30]].map(([x, y]) => path(`M${x - 9} ${y + 22}V${y}q9-16 18 0v22l-4-4-5 5-5-5z`, 'url(#g)', 1.6, 'opacity=".7"') + eyes(x, y, 3.5, 2, '#2a2a7a')).join('') +
  path('M15 58V28Q32 0 49 28v30l-7-6-10 8-10-8z', 'url(#g)', 2.4) + path('M17 24q15-18 30 0l-2 6q-13-8-26 0z', '#8a90b0', 2) + path('M29 6l3-6 3 6v12h-6z', '#e05a6a', 1.4) + eyes(32, 36, 8, 4.5, '#3a3a9a', 'angry') + line('M28 48q4-4 8 0', INK, 1.8));

const meduse = () => mob('#ffd8b8', '#e0506a',
  line('M14 36q-8 10 0 24M23 38q6 12-1 23M32 39q-6 12 2 23M41 38q-6 12 1 23M50 36q8 10 0 24', '#c03a60', 4) + path('M6 36Q6 6 32 6t26 30q-6 6-9 0-4 7-9 0-4 7-8 0-4 7-8 0-5 7-9 0-3 6-9 0z', 'url(#g)', 2.4) +
  ellipse(20, 16, 7, 4, '#fff', 0, 'opacity=".55"') + eyes(32, 26, 9, 4.8, '#9a1a4a') + cheeks(32, 33, 15, 4, '#ff3a5a') + ellipse(32, 33, 3, 2.5, INK) + path('M50 4q6 8 0 11t0-11z', '#8ae0ff', 1.4));

const sable = () => mob('#ffe8a8', '#b87a3a',
  path('M12 58q2-30 20-34 18 4 20 34-20 7-40 0z', '#4a3a90', 2.4) + circle(32, 28, 17, 'url(#g)', 2) + path('M13 24Q20 0 40 4q12 3 18 20-10-10-16-8-18-6-29 8z', '#6a4ab8', 2) + circle(58, 25, 4, '#fff0a0', 1.6) +
  eyes(32, 29, 7, 3.6, '#5a3a10', 'closed') + cheeks(32, 34, 11, 3) + path('M20 36q12 6 24 0-2 18-12 20-10-2-12-20z', '#fff8ec', 1.8) + path('M50 42h10l-2 14h-6z', '#e8c06a', 1.6) + sparkle(8, 40, 4) + sparkle(6, 52, 3) + sparkle(12, 30, 3));

const cyclope = () => mob('#b8a8ff', '#2a1a70',
  path('M8 58Q4 14 32 12t24 46q-24 8-48 0z', 'url(#g)', 2.4) + path('M16 18L10 2l15 12zM48 18l6-16-15 12z', '#ffd54a', 2) + ellipse(32, 30, 15, 14, '#fff', 2.4) + circle(32, 31, 9, '#3ad0ff', 1.6) + circle(32, 31, 4.5, INK) + circle(28.5, 27.5, 2.8, '#fff') +
  line('M22 48q10 6 20 0', INK, 2.2) + sparkle(14, 44, 3) + sparkle(50, 42, 4) + sparkle(44, 54, 2.5) + ellipse(32, 36, 31, 9, 'none', 0, 'stroke="#ffd54a" stroke-width="1.5" opacity=".7"'));

const puceImperiale = () => boss('#ffc090', '#a02a3a',
  line('M16 42L3 28l4 30M48 42l13-14-4 30M24 52l-3 10M40 52l3 10', INK, 5) + ellipse(32, 37, 24, 22, 'url(#g)', 2.4) + line('M11 40q21 10 42 0M16 51q16 7 32 0', '#701828', 2) + path('M6 24q-4-14 8-18M58 24q4-14-8-18', 'none', 3),
  eyes(32, 31, 10, 5.5, '#7a0a18', 'angry') + path('M24 42q8 11 16 0z', '#4a0a1a', 1.6) + fang(32, 43, 0.7));

const araigneeDouairiere = () => boss('#c890d0', '#2a1440',
  [-1, 1].map((s) => `<g transform="translate(32 36) scale(${s} 1)">${line('M14-8L27-22l4 10M18 0l12-4 1 16M17 9l13 8-2 10M10 15l9 11-2 7', INK, 4)}</g>`).join('') + circle(32, 37, 22, 'url(#g)', 2.4) + path('M24 52l8-8 8 8-8 8z', '#ff4a6a', 1.6),
  eyes(32, 33, 9, 5, '#d01a50', 'angry') + [22, 32, 42].map((x) => circle(x, 22, 2.4, '#ff5d8f', 1.2)).join('') + fang(32, 42, 1.1));

export const MOBS = {
  tique, ver, spore, puce, mite, pou, follet, chardon, moustique, araignee,
  'boss-1': tiqueReine, 'boss-2': verAncien, 'boss-3': sporeMere, 'boss-4': puceImperiale, 'boss-5': araigneeDouairiere,
  'reve-forge': golem, 'reve-caserne': legion, 'reve-infirmerie': meduse, 'reve-berceuse': sable, 'reve-observatoire': cyclope,
};
