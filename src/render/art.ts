// Dessins du jeu. Un fichier de src/assets/v2/ remplace celui du même nom dans src/assets/.
const base = import.meta.glob('../assets/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const v2 = import.meta.glob('../assets/v2/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const byName = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));

export const art: Record<string, string> = { ...byName(base), ...byName(v2) };

/** Dessin d'un bâtiment selon son palier (1 à 3), avec repli sur le dessin unique. */
export const buildingArt = (type: string, level: number): string => {
  const tiered = `building-${type}-${level >= 7 ? 3 : level >= 4 ? 2 : 1}`;
  return art[tiered] ? tiered : `building-${type}`;
};
