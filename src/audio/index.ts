// Musiques et bruitages. Module autonome : il lit l'état du jeu, il ne le modifie jamais.
// Un son dont le fichier manque est simplement ignoré (voir src/assets/audio/LISEZMOI.md).
import periods from '../assets/audio/boucles.json';

const files = import.meta.glob('../assets/audio/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace('.mp3', ''), url]));
const MUTE_KEY = 'le-dormeur.muet';

let ctx: AudioContext | null = null;
let master: GainNode;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let muted = localStorage.getItem(MUTE_KEY) === '1';
export type Music = keyof typeof periods;
let wanted: Music = 'village';
let current: { name: string; source: AudioBufferSourceNode; gain: GainNode } | null = null;
let starting = '';
const lastPlayed = new Map<string, number>();

function load(name: string): Promise<AudioBuffer | null> {
  let buffer = buffers.get(name);
  if (!buffer) {
    const url = urls.get(name);
    buffer = url
      ? fetch(url)
          .then((r) => r.arrayBuffer())
          .then((data) => ctx!.decodeAudioData(data))
          .catch(() => null)
      : Promise.resolve(null);
    buffers.set(name, buffer);
  }
  return buffer;
}

/** Les navigateurs mobiles n'autorisent le son qu'après un premier toucher. */
export function unlock(): void {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
  }
  if (!document.hidden) void ctx.resume();
  void startMusic();
}
document.addEventListener('pointerdown', unlock);
document.addEventListener('visibilitychange', () => void (document.hidden ? ctx?.suspend() : ctx?.resume()));

export async function play(name: string, volume = 1, minGap = 0.08): Promise<void> {
  if (!ctx || muted || ctx.state !== 'running') return;
  if (ctx.currentTime - (lastPlayed.get(name) ?? -Infinity) < minGap) return;
  lastPlayed.set(name, ctx.currentTime);
  const buffer = await load(name);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(master);
  source.start();
}

async function startMusic(): Promise<void> {
  if (!ctx || muted || current?.name === wanted || starting === wanted) return;
  const name = wanted;
  starting = name;
  const buffer = await load(`musique-${name}`);
  starting = '';
  if (!buffer || name !== wanted || current?.name === name) return void (name !== wanted && startMusic());
  const now = ctx.currentTime;
  if (current) {
    current.gain.gain.setTargetAtTime(0, now, 0.4);
    current.source.stop(now + 2);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0.1;
  source.loopEnd = 0.1 + periods[name];
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(0.45, now, 0.5);
  source.connect(gain).connect(master);
  source.start();
  current = { name, source, gain };
}

export function music(name: Music): void {
  wanted = name;
  void startMusic();
}

export const isMuted = (): boolean => muted;
export function setMuted(value: boolean): void {
  muted = value;
  localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
  if (!muted) unlock();
}
