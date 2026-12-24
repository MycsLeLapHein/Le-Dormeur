// Effets de sorts : bandes d'images de src/assets/fx/, jouées en fusion additive.
import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js';
import meta from '../assets/fx/effets.json';

const files = import.meta.glob('../assets/fx/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export type EffectName = keyof typeof meta;
interface Playing {
  sprite: Sprite;
  frames: Texture[];
  fps: number;
  age: number;
  /** Durée voulue ; au-delà d'un passage, les deux dernières images bouclent. */
  life: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export class Effects {
  readonly layer = new Container();
  private strips: Record<string, Texture[]> = {};
  private playing: Playing[] = [];

  async load(): Promise<void> {
    await Promise.all(
      Object.entries(files).map(async ([path, url]) => {
        const name = path.split('/').pop()!.replace('.webp', '') as EffectName;
        const sheet = await Assets.load<Texture>(url);
        const { images, case: size } = meta[name];
        this.strips[name] = Array.from({ length: images }, (_, i) => new Texture({ source: sheet.source, frame: new Rectangle(i * size, 0, size, size) }));
      }),
    );
  }

  /** Joue un effet de `size` pixels ; `to` le fait voyager, `life` le fait durer. */
  play(name: EffectName, x: number, y: number, size: number, options: { to?: { x: number; y: number }; life?: number } = {}): void {
    const frames = this.strips[name];
    if (!frames || this.playing.length > 40) return;
    const sprite = new Sprite(frames[0]);
    sprite.anchor.set(0.5);
    sprite.width = sprite.height = size;
    sprite.position.set(x, y);
    sprite.blendMode = 'add';
    this.layer.addChild(sprite);
    const fps = meta[name].ips;
    this.playing.push({ sprite, frames, fps, age: 0, life: options.life ?? frames.length / fps, from: { x, y }, to: options.to ?? { x, y } });
  }

  update(dt: number): void {
    this.playing = this.playing.filter((e) => {
      e.age += dt;
      if (e.age >= e.life) {
        e.sprite.destroy();
        return false;
      }
      const n = e.frames.length;
      const step = Math.floor(e.age * e.fps);
      e.sprite.texture = e.frames[step < n ? step : n - 2 + (step % 2)];
      const k = e.age / e.life;
      e.sprite.position.set(e.from.x + (e.to.x - e.from.x) * k, e.from.y + (e.to.y - e.from.y) * k);
      return true;
    });
  }
}
