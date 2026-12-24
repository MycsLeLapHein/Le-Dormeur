// Relais vers le module sonore (src/audio/). Sans lui, le jeu est simplement muet.
interface AudioModule {
  unlock(): void;
  play(name: string): void;
  music(name: string): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
}

const found = import.meta.glob('./audio/index.ts', { eager: true }) as Record<string, AudioModule>;
const audio: AudioModule | undefined = Object.values(found)[0];

export const sound = {
  available: audio !== undefined,
  unlock: () => audio?.unlock(),
  play: (name: string) => audio?.play(name),
  music: (name: string) => audio?.music(name),
  isMuted: () => audio?.isMuted() ?? false,
  toggle: () => audio?.setMuted(!audio.isMuted()),
};
