import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';

// Identifiant de cette construction : le jeu le compare à version.json pour signaler une mise à jour.
const BUILD = Date.now().toString(36);

/** Écrit sw.js avec la liste des fichiers construits, pour jouer sans réseau. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = ['./', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png', ...Object.keys(bundle).filter((f) => f !== 'index.html')];
      const version = createHash('sha1').update(BUILD + files.join()).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: BUILD }) });
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `// Réseau d'abord (toujours la dernière version), cache si le réseau manque.
const CACHE = 'le-dormeur-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('le-dormeur-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(() => caches.match(e.request, { ignoreSearch: true, ignoreVary: true })));
});
`,
      });
    },
  };
}

// Chemins relatifs : le jeu fonctionne sous n'importe quel sous-dossier (GitHub Pages).
export default defineConfig({ base: './', define: { __BUILD__: JSON.stringify(BUILD) }, plugins: [serviceWorker()] });
