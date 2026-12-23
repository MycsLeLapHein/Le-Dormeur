// Pour changer un dessin, il suffit de remplacer le SVG du même nom dans src/assets/.
const files = import.meta.glob('../assets/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const art: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.svg', ''), url]),
);
