// Héros et fées.
import { INK, svg, path, line, circle, ellipse, linear, radial, glow, sparkle, star, eyes, cheeks, ink } from './assets-lib.mjs';

const SKINS = ['#ffe0c7', '#f6c9a4', '#dba47c', '#a9714f'];

// Cheveux : [arrière, frange], centrés sur la tête (32, 30).
const HAIR = {
  bob: ['M9 32Q6 7 32 7t23 25q1 14-5 17-4-6-3-12H17q1 6-3 12-6-3-5-17z', 'M11 30Q10 8 32 8t21 22q-9-3-13-12-9 11-29 12z'],
  spikes: ['M9 34L5 22l8 1-3-13 11 5 3-12 9 9 9-9 3 12 11-5-3 13 8-1-4 12z', 'M11 29Q12 9 32 9t21 20l-9-9-2 7-8-9-7 9-4-7z'],
  twin: ['M13 22Q-3 20 3 44q3 8 9 8-4-10 4-18zM51 22q16-2 10 22-3 8-9 8 4-10-4-18z', 'M11 29Q10 8 32 8t21 21q-7-1-11-9l-10 8-10-8q-4 8-11 9z'],
  long: ['M9 30Q7 6 32 6t23 24q0 22 4 32-11 2-13-7l-2-14H20l-2 14q-2 9-13 7 4-10 4-32z', 'M11 30Q11 8 32 8t21 22q-14-2-21-15-6 13-21 15z'],
  puff: ['M14 40a9 9 0 0 1-7-13 10 10 0 0 1 3-15 10 10 0 0 1 14-7 11 11 0 0 1 17 0 10 10 0 0 1 14 8 10 10 0 0 1 2 15 9 9 0 0 1-7 12z', 'M12 27q0-18 20-18t20 18a7 7 0 0 1-12-5 8 8 0 0 1-14 1 7 7 0 0 1-14 4z'],
  bun: ['M32 12a9 9 0 1 1 .1 0zM10 34Q8 10 32 10t22 24l-6 6V30H16v10z', 'M11 30Q10 10 32 10t21 20q-11-1-16-11-10 10-26 11z'],
};

const HAT = {
  none: () => '',
  crown: (c) => path('M21 11l1-10 6 5 4-6 4 6 6-5 1 10z', c, 1.6) + circle(32, 8, 1.5, '#ff5d8f'),
  helm: (c) => path('M12 24Q12 5 32 5t20 19q-20-9-40 0z', c, 2) + path('M29 6l3-6 3 6v13h-6z', '#ffd54a', 1.4),
  leaf: (c) => path('M32 10Q34-2 48 1 46 13 32 10z', c, 1.6) + line('M33 9q6-5 11-6', INK, 1),
  flower: (c) => [0, 1, 2, 3, 4].map((i) => circle(46 + Math.cos(i * 1.257) * 4.5, 13 + Math.sin(i * 1.257) * 4.5, 3.6, c, 1.2)).join('') + circle(46, 13, 3, '#ffd54a', 1.2),
  witch: (c) => path('M8 20Q32 10 56 20L44 15 40 1 30 6 22 15z', c, 2) + path('M20 16q12-4 25 0', '#ffd54a', 1.2),
  goggles: (c) => line('M11 20q21-9 42 0', INK, 3) + circle(24, 16, 5.5, c, 2) + circle(40, 16, 5.5, c, 2) + circle(22.5, 14.5, 1.6, '#fff') + circle(38.5, 14.5, 1.6, '#fff'),
  moon: (c) => path('M38 1a9 9 0 1 0 9 13 7 7 0 0 1-9-13z', c, 1.6),
  ears: (c) => path('M13 19L9 2l17 9zM51 19l4-17-17 9z', c, 2) + path('M14 14l-2-8 8 5zM50 14l2-8-8 5z', '#ffb3c9', 0),
};

const ITEM = {
  tank: (c) => path('M44 44l16 3q0 17-12 24-9-6-10-20z', 'url(#item)', 2) + star(49, 56, 5, '#fff2a8', 1),
  attaquant: (c) => path('M47 60L60 27l1 17-9 18z', 'url(#item)', 1.8) + line('M43 57l13 7', INK, 4) + line('M47 61l-3 8', INK, 3) + sparkle(61, 27, 4),
  soigneur: (c) => line('M52 72V38', '#8a5a3c', 3) + circle(52, 33, 10, 'url(#aura)') + circle(52, 34, 5.5, 'url(#item)', 1.8) + path('M52 41q-9 1-9-7 8-1 9 7zM52 41q9 1 9-7-8-1-9 7z', '#7ddc8a', 1.2),
  recolteur: (c) => line('M44 66l12-22', '#8a5a3c', 3) + ellipse(56, 38, 8, 10, 'url(#item)', 2, 'transform="rotate(30 56 38)"') + line('M50 34l12 8M54 30l6 14M62 33l-12 10', INK, 0.8) + sparkle(46, 33, 3),
};

// Ailes : paire symétrique derrière le corps.
const WINGS = {
  butterfly: 'M30 54C14 26-3 30 3 46q3 10 18 10C6 58 8 76 18 72q9-4 12-18z',
  dragonfly: 'M30 53C18 38 0 30 2 40q1 8 28 15C10 54 2 66 9 68q10 1 21-13z',
  leaf: 'M30 56Q4 58 4 30q25 0 26 26z',
  star: 'M30 55L14 48 2 30l18 8 4-12 6 18 1 10-9 3-8 15 1-13z',
  moon: 'M30 56C10 56 0 42 6 28q2 16 24 20z',
  flame: 'M30 56C10 60-2 46 6 30q2 10 8 10-4-12 6-20-2 16 10 24z',
};

const wings = (shape, a, b, big) => {
  const one = `<g opacity=".92">${path(WINGS[shape], 'url(#wing)', 1.4)}${line('M29 54Q18 46 10 40M28 56q-8 4-13 10', '#ffffff', 1, 'opacity=".7"')}</g>`;
  const k = big ? 1.34 : 1.28;
  return `<g transform="translate(32 50) scale(${k} ${k * 0.96}) translate(-32 -53)">${one}<g transform="matrix(-1 0 0 1 64 0)">${one}</g></g>`;
};

export function chibi({ skin = 0, hair, hairColor, hairDark, dress, dressDark, iris, hat = 'none', hatColor = '#ffd54a', item, wing, wingA, wingB, rarity, mouth = 'smile', fairy = false }) {
  const [back, front] = HAIR[hair];
  const defs =
    linear('hair', hairColor, hairDark) + linear('dress', dress, dressDark) + radial('skin', '#fff0e2', SKINS[skin], 0.45, 0.35, 0.8) +
    linear('wing', wingA ?? '#d9f6ff', wingB ?? '#c9a8ff') + linear('item', '#fff6c2', hatColor) + glow('aura', '#fff2a8') +
    glow('halo', rarity === 'legendaire' ? '#ffd54a' : rarity === 'epique' ? '#d78bff' : '#6fd3ff', rarity === 'commun' || !rarity ? 0 : 0.75);
  let body = ellipse(32, 74.5, 16, 3, '#000', 0, 'opacity=".25"');
  if (rarity && rarity !== 'commun') body += ellipse(32, 40, 33, 38, 'url(#halo)');
  if (wing) body += wings(wing, wingA, wingB, rarity === 'legendaire');
  body += path(back, hairDark, 2);
  // Jambes, robe ou tunique, bras.
  body += path('M24 66h6v7q-4 2-7 0zM34 66h6l1 7q-3 2-7 0z', INK, 1);
  body += fairy
    ? path('M25 47Q22 58 15 68q5-3 8 1 4-4 9 0 5-4 9 0 3-4 8-1-7-10-10-21z', 'url(#dress)', 2)
    : path('M23 48q9-5 18 0l4 20q-13 5-26 0z', 'url(#dress)', 2) + line('M22 60q10 4 20 0', '#ffd54a', 2.2);
  body += line('M23 52q-6 4-6 10M41 52q6 4 6 10', INK, 6) + line('M23 52q-6 4-6 10M41 52q6 4 6 10', SKINS[skin], 3);
  body += path('M26 47q6 6 12 0l-6 9z', '#fff7ea', 1.2) + star(32, 54, 3, '#ffd54a', 0.8);
  // Tête.
  body += fairy ? path('M13 33L2 24q2 13 12 16zM51 33l11-9q-2 13-12 16z', SKINS[skin], 1.8) : '';
  body += ellipse(32, 30, 20.5, 19.5, 'url(#skin)', 2);
  body += path(front, 'url(#hair)', 2) + line('M18 17q6-6 15-6', '#fff', 2, 'opacity=".55"');
  body += eyes(32, 33, 8.5, 3.9, iris) + cheeks(32, 40, 13.5, 3.4);
  body += mouth === 'open' ? path('M28.5 40.5q3.5 6 7 0z', '#c2416b', 1.4) : mouth === 'cat' ? line('M28 41q2 2.500 4 0q2 2.500 4 0', INK, 1.5) : line('M29 41q3 3 6 0', INK, 1.6);
  body += HAT[hat](hatColor);
  if (item) body += ITEM[item]();
  if (rarity === 'epique') body += sparkle(8, 16, 4, '#f0d0ff') + sparkle(56, 66, 3, '#f0d0ff');
  if (rarity === 'legendaire') body += ellipse(32, 3.500, 13, 2.800, 'none', 0, 'stroke="#ffd54a" stroke-width="2"') + sparkle(6, 14, 5) + sparkle(58, 12, 4) + sparkle(8, 66, 3) + sparkle(57, 68, 4);
  // Personnage un peu réduit pour laisser voir les ailes.
  return svg(64, 78, `<g transform="translate(32 76) scale(.84) translate(-32 -76)">${body}</g>`, defs);
}

const f = (id, rarity, role, hair, hairColor, hairDark, dress, dressDark, hat, iris, wing, wingA, wingB, more = {}) =>
  ({ id, rarity, role, item: role, hair, hairColor, hairDark, dress, dressDark, hat, iris, wing, wingA, wingB, fairy: true, ...more });

// Identifiants, raretés et rôles : voir le contrat avec le code du jeu.
export const HEROES = [
  f('brume', 'commun', 'tank', 'bob', '#cfe4ff', '#7f9bd6', '#8ea6c9', '#4d618c', 'helm', '#3f7bd0', 'dragonfly', '#ffffff', '#b8d0ff', { hatColor: '#aebfe0' }),
  f('pixel', 'commun', 'attaquant', 'spikes', '#ff9ad8', '#d0469f', '#6a4fc4', '#33246f', 'none', '#c0338a', 'star', '#ffe0f6', '#c890ff', { mouth: 'open' }),
  f('liane', 'commun', 'soigneur', 'long', '#a8ec8f', '#3f9a5c', '#f6f0d8', '#b9d79a', 'flower', '#2f8a50', 'leaf', '#e8ffd0', '#80d88a', { hatColor: '#ff9ec4', skin: 1 }),
  f('grappin', 'commun', 'recolteur', 'spikes', '#ffb85c', '#cc6a22', '#c98a52', '#7b4a2a', 'goggles', '#a85a18', 'butterfly', '#fff0d0', '#ffab5a', { hatColor: '#8fe3ff', skin: 2, mouth: 'cat' }),
  f('comete', 'commun', 'attaquant', 'twin', '#8fe9ff', '#2f86c4', '#ff8a5c', '#b33c4f', 'none', '#1f72b8', 'flame', '#eaffff', '#5ac8ff', { mouth: 'open' }),
  f('galet', 'commun', 'tank', 'puff', '#c9b8a4', '#7a6654', '#9a8f86', '#564a48', 'helm', '#6a5240', 'butterfly', '#f4eadf', '#c4a488', { hatColor: '#c4b5a8', skin: 2 }),
  f('pollen', 'commun', 'recolteur', 'puff', '#ffe27a', '#e09a20', '#ffd96a', '#d98a2a', 'none', '#a86a10', 'dragonfly', '#fffbe0', '#ffd66a'),
  f('rosee', 'commun', 'soigneur', 'bun', '#bfe8ff', '#5a9fd8', '#a8dcff', '#4a7fc8', 'none', '#2a6ab0', 'dragonfly', '#ffffff', '#9fd8ff', { skin: 1 }),
  f('ronce', 'commun', 'attaquant', 'spikes', '#c87ad8', '#6a2a80', '#7a3a78', '#32144a', 'ears', '#8a1a8a', 'leaf', '#f0c8ff', '#9a4ab0', { hatColor: '#6a2a80', mouth: 'cat' }),
  f('mousse', 'rare', 'soigneur', 'puff', '#d5f59a', '#6fae46', '#9ddcb0', '#3f8a72', 'leaf', '#3f7a2a', 'leaf', '#f4ffd8', '#9ae07a', { hatColor: '#7ddc6a' }),
  f('silex', 'rare', 'attaquant', 'spikes', '#8d86a8', '#3b355c', '#d2525a', '#6d1f3a', 'ears', '#c23a3a', 'flame', '#ffd0b0', '#e0505a', { hatColor: '#4a4270' }),
  f('bulle', 'rare', 'recolteur', 'bun', '#9fe8f2', '#3d9fc0', '#86c8ff', '#3f6fc4', 'flower', '#207a9a', 'butterfly', '#f0ffff', '#8ad8ff', { hatColor: '#c8f4ff' }),
  f('luciole', 'rare', 'attaquant', 'twin', '#f4ff9a', '#8abf30', '#3f5a8a', '#1f2a56', 'goggles', '#5a8a10', 'dragonfly', '#fbffd0', '#c8f04a', { hatColor: '#e8ff7a', mouth: 'cat' }),
  f('ecorce', 'rare', 'tank', 'bob', '#b88a5a', '#6a4428', '#7a9a4a', '#3f5a2a', 'leaf', '#5a3a18', 'leaf', '#e8f0b0', '#a8884a', { hatColor: '#8ac84a', skin: 3 }),
  f('nectar', 'rare', 'soigneur', 'twin', '#ffc870', '#e86a50', '#ffe08a', '#e07a3a', 'flower', '#c85a20', 'dragonfly', '#fff4d8', '#ffab5a', { hatColor: '#ff8ab0', skin: 2, mouth: 'open' }),
  f('titan', 'epique', 'tank', 'bob', '#ffcf6a', '#c9771c', '#7d6ad6', '#34277a', 'crown', '#8a4fd0', 'butterfly', '#fff0c0', '#c08aff', { skin: 3 }),
  f('nova', 'epique', 'attaquant', 'long', '#fff0a0', '#f09a2a', '#ff6fae', '#7a2a86', 'witch', '#d07a10', 'star', '#fff8c0', '#ff8a5a', { hatColor: '#7a3fb0' }),
  f('sillage', 'epique', 'soigneur', 'long', '#e6d2ff', '#8a62d0', '#cfe0ff', '#6d80d6', 'moon', '#7050c8', 'moon', '#f4f0ff', '#9ac0ff', { hatColor: '#ffe27a', skin: 1 }),
  f('aurore', 'epique', 'attaquant', 'long', '#fff4b8', '#ff8fb8', '#ffd8ec', '#b86ae0', 'crown', '#d8508a', 'butterfly', '#fff6c0', '#ff8ad8'),
  f('givre', 'epique', 'tank', 'long', '#f0fbff', '#8ac8e8', '#cfefff', '#5a9ac8', 'crown', '#2a86b8', 'star', '#ffffff', '#8fd8ff', { hatColor: '#bfefff' }),
  f('aster', 'legendaire', 'attaquant', 'twin', '#ffe680', '#ff8fb0', '#4a3fa8', '#1d1656', 'crown', '#e0588a', 'star', '#fff3a8', '#ff8fc7'),
  f('orbe', 'legendaire', 'tank', 'bun', '#b8f0e8', '#3fa8a0', '#f0c35c', '#9a5f22', 'crown', '#168a80', 'moon', '#d8fff6', '#6fc4ff'),
  f('sylve', 'legendaire', 'soigneur', 'bun', '#c8ff9a', '#2a8a5a', '#4ab87a', '#145a48', 'flower', '#108a50', 'leaf', '#f0ffb8', '#3ad08a', { hatColor: '#fff6a8' }),
  f('zephyr', 'legendaire', 'recolteur', 'twin', '#c8fff0', '#3ab8a0', '#8fe8d8', '#2a8a90', 'moon', '#108a78', 'butterfly', '#eafffa', '#5fe0c8', { hatColor: '#fff6a8', skin: 1, mouth: 'open' }),
];
