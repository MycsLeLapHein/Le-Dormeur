// Signale qu'une nouvelle version du jeu a été mise en ligne.
declare const __BUILD__: string;

const EVERY = 60 * 1000;

/** Demande au serveur s'il a une version plus récente que celle qui tourne. */
export async function checkUpdate(): Promise<'nouvelle' | 'à jour' | 'hors ligne'> {
  try {
    // Le paramètre évite de relire une copie gardée par le navigateur ou le serveur.
    const response = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return 'hors ligne';
    return (await response.json()).version === __BUILD__ ? 'à jour' : 'nouvelle';
  } catch {
    return 'hors ligne';
  }
}

export function watchUpdates(found: () => void): void {
  if (!import.meta.env.PROD) return;
  let last = 0;
  const check = async () => {
    if (document.hidden || Date.now() - last < 10_000) return;
    last = Date.now();
    // Sans réseau, on réessaiera.
    if ((await checkUpdate()) === 'nouvelle') found();
  };
  setInterval(check, EVERY);
  document.addEventListener('visibilitychange', check);
  void check();
}
