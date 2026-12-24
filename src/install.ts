// Installation depuis le navigateur (application web).
interface InstallEvent extends Event {
  prompt(): Promise<void>;
}

let pending: InstallEvent | null = null;

/** 'prompt' : un bouton suffit ; 'manual' : passer par le menu du navigateur ; 'done' : déjà installé. */
export function installState(): 'prompt' | 'manual' | 'done' {
  if (matchMedia('(display-mode: standalone)').matches) return 'done';
  return pending ? 'prompt' : 'manual';
}

export async function promptInstall(): Promise<void> {
  const event = pending;
  pending = null;
  await event?.prompt();
}

export function setupInstall(changed: () => void): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pending = event as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', changed);
  // Demande au navigateur de ne pas effacer la sauvegarde.
  void navigator.storage?.persist?.();
  if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js');
}
