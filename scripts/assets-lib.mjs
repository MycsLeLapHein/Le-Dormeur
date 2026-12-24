// Briques communes des dessins SVG (style chibi féerique).
export const INK = '#2a1b4a';

export const svg = (w, h, body, defs = '', scale = 2) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`;

const num = (v) => Math.round(v * 10) / 10;

// Trait commun : contour sombre arrondi.
export const ink = (w = 2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const path = (d, fill, w = 2, extra = '') => `<path d="${d}" fill="${fill}" ${w ? ink(w) : ''} ${extra}/>`;
export const line = (d, color = INK, w = 2, extra = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
export const circle = (x, y, r, fill, w = 0, extra = '') =>
  `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="${fill}" ${w ? ink(w) : ''} ${extra}/>`;
export const ellipse = (x, y, rx, ry, fill, w = 0, extra = '') =>
  `<ellipse cx="${num(x)}" cy="${num(y)}" rx="${num(rx)}" ry="${num(ry)}" fill="${fill}" ${w ? ink(w) : ''} ${extra}/>`;

export const linear = (id, top, bottom) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`;
export const radial = (id, inner, outer, cx = 0.4, cy = 0.3, r = 0.75) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`;
export const glow = (id, color, opacity = 0.8) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

export const sparkle = (x, y, r, fill = '#fff6b8', opacity = 1) =>
  `<path d="M${num(x)} ${num(y - r)}Q${num(x)} ${num(y)} ${num(x + r)} ${num(y)}Q${num(x)} ${num(y)} ${num(x)} ${num(y + r)}Q${num(x)} ${num(y)} ${num(x - r)} ${num(y)}Q${num(x)} ${num(y)} ${num(x)} ${num(y - r)}z" fill="${fill}" opacity="${opacity}"/>`;

export const star = (x, y, r, fill, w = 1) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.48 : r;
    return `${num(x + Math.cos(a) * rr)} ${num(y + Math.sin(a) * rr)}`;
  });
  return path(`M${pts.join('L')}z`, fill, w);
};

// Grands yeux chibi brillants.
export const eyes = (x, y, gap, r, iris = '#5b3fb0', mood = 'happy') =>
  [-1, 1]
    .map((s) => {
      const cx = x + s * gap;
      if (mood === 'closed') return line(`M${num(cx - r)} ${num(y)}q${num(r)} ${num(r)} ${num(r * 2)} 0`, INK, r * 0.4);
      const brow = mood === 'angry' ? line(`M${num(cx + s * r)} ${num(y - r * 2.1)}L${num(cx - s * r)} ${num(y - r * 1.3)}`, INK, r * 0.45) : '';
      return (
        ellipse(cx, y, r, r * 1.3, INK) +
        ellipse(cx, y + r * 0.3, r * 0.75, r * 0.85, iris) +
        circle(cx - r * 0.3, y - r * 0.5, r * 0.42, '#fff') +
        circle(cx + r * 0.35, y + r * 0.55, r * 0.2, '#fff') +
        brow
      );
    })
    .join('');

export const cheeks = (x, y, gap, r, color = '#ff7f9f') =>
  ellipse(x - gap, y, r, r * 0.65, color, 0, 'opacity=".55"') + ellipse(x + gap, y, r, r * 0.65, color, 0, 'opacity=".55"');

// Hasard reproductible : les dessins restent identiques d’une génération à l’autre.
export const rng = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Mèche de poils : base large, pointe courbée, partant de (x, y) dans la direction angle.
export const lock = (x, y, angle, len, wide, fill, w = 1.6, bend = 0.35) => {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const px = -dy, py = dx;
  const p = (along, side) => `${num(x + dx * along + px * side)} ${num(y + dy * along + py * side)}`;
  return path(
    `M${p(0, -wide)}Q${p(len * 0.65, -wide * 0.7 + len * bend * 0.3)} ${p(len, len * bend)}Q${p(len * 0.45, wide * 0.9)} ${p(0, wide)}z`,
    fill, w,
  );
};
