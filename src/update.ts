// Signale qu'une nouvelle version du jeu a été mise en ligne.
declare const __BUILD__: string;

const EVERY = 2 * 60 * 1000;

export function watchUpdates(found: () => void): void {
  if (!import.meta.env.PROD) return;
  let last = 0;
  const check = async () => {
    if (document.hidden || Date.now() - last < 10_000) return;
    last = Date.now();
    try {
      // Le paramètre évite de relire une copie gardée par le navigateur ou le serveur.
      const response = await fetch(`./version.json?t=${last}`, { cache: 'no-store' });
      if (response.ok && (await response.json()).version !== __BUILD__) found();
    } catch {
      // Pas de réseau : on réessaiera.
    }
  };
  setInterval(check, EVERY);
  document.addEventListener('visibilitychange', check);
  void check();
}
