// Génère tous les dessins dans src/assets/v2/ : node scripts/generate-assets.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chibi, HEROES } from './assets-people.mjs';
import { MOBS } from './assets-mobs.mjs';
import { village } from './assets-village.mjs';

const out = new URL('../src/assets/v2/', import.meta.url);
mkdirSync(out, { recursive: true });

const files = village();
for (const hero of HEROES) files[`hero-${hero.id}`] = chibi(hero);
for (const [name, draw] of Object.entries(MOBS)) {
  const big = /^(boss|reve)-/.test(name);
  files[`enemy-${name}`] = big ? draw().replace('width="128" height="128"', 'width="192" height="192"') : draw();
}

// Une image importée (webp ou png) remplace le dessin du même nom : ne pas la doubler.
for (const [name, content] of Object.entries(files)) {
  if (['webp', 'png'].some((ext) => existsSync(new URL(`${name}.${ext}`, out)))) continue;
  writeFileSync(new URL(`${name}.svg`, out), content);
}
console.log(`${Object.keys(files).length} dessins écrits`);
