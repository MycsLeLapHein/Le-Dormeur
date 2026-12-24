// Écran du village : le pelage de la bête vu de près, où l'on pose et déplace les bâtiments.
import { Container, Rectangle, Sprite, Text, type FederatedPointerEvent, type Texture } from 'pixi.js';
import type { GameState } from '../sim/types';
import { creature } from '../sim/game';
import { buildingArt } from './art';

export interface VillageHandlers {
  select(index: number): void;
  move(from: number, to: number): void;
}

const COLUMNS = [0.16, 0.39, 0.61, 0.84];
const ROWS = [0.2, 0.4, 0.6, 0.8];

export class VillageView {
  readonly root = new Container();
  handlers: VillageHandlers = { select: () => {}, move: () => {} };
  private ground: Sprite;
  private slots = new Container();
  private plots: Sprite[] = [];
  private hovered = -1;
  private fur: Sprite;
  private key = '';
  private width = 0;
  private height = 0;
  private drag: { from: number; sprite: Sprite; x: number; y: number; moved: boolean } | null = null;

  constructor(private textures: Record<string, Texture>) {
    this.ground = new Sprite(textures['village-fond']);
    this.fur = new Sprite(textures['village-poils']);
    this.fur.eventMode = 'none';
    this.root.addChild(this.ground, this.slots, this.fur);
    this.root.eventMode = 'static';
    this.root.on('globalpointermove', (e) => this.follow(e));
    this.root.on('pointerup', (e) => this.drop(e));
    this.root.on('pointerupoutside', (e) => this.drop(e));
    this.root.on('pointercancel', () => this.cancel());
  }

  private position(i: number): { x: number; y: number } {
    return { x: COLUMNS[i % 4] * this.width, y: ROWS[Math.floor(i / 4)] * this.height };
  }

  private slotAt(x: number, y: number): number {
    const col = COLUMNS.findIndex((c) => Math.abs(c * this.width - x) < this.width * 0.115);
    const row = ROWS.findIndex((r) => Math.abs(r * this.height - (y + this.height * 0.03)) < this.height * 0.1);
    return col < 0 || row < 0 ? -1 : row * 4 + col;
  }

  private follow(event: FederatedPointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    const p = this.root.toLocal(event.global);
    if (!drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) < 8) return;
    drag.moved = true;
    drag.sprite.position.set(p.x, p.y + 10);
    drag.sprite.alpha = 0.85;
    this.highlight(this.slotAt(p.x, p.y), drag.from);
  }

  private drop(event: FederatedPointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    this.key = '';
    if (!drag.moved) return;
    const p = this.root.toLocal(event.global);
    const to = this.slotAt(p.x, p.y);
    if (to >= 0 && to !== drag.from) this.handlers.move(drag.from, to);
  }

  /** Montre si la case survolée accepte le bâtiment. */
  private highlight(index: number, from: number): void {
    if (index === this.hovered) return;
    this.hovered = index;
    this.plots.forEach((plot, i) => {
      if (i === from) return;
      const open = plot.label !== 'slot-ferme';
      plot.texture = this.textures[i === index ? (open ? 'slot-valid' : 'slot-invalid') : plot.label];
    });
  }

  private cancel(): void {
    this.drag = null;
    this.key = '';
  }

  update(state: GameState, selected: number, width: number, height: number): void {
    if (this.drag) return;
    const skin = creature(state).id;
    const suffix = skin === 'baleine' ? '' : `-${skin}`;
    const key = `${JSON.stringify(state.tiles)}|${selected}|${skin}|${width}x${height}`;
    if (key === this.key) return;
    this.key = key;
    this.width = width;
    this.height = height;
    this.root.hitArea = new Rectangle(0, 0, width, height);
    this.ground.texture = this.textures[`village-fond${suffix}`];
    this.fur.texture = this.textures[`village-poils${suffix}`];
    for (const layer of [this.ground, this.fur]) {
      layer.width = width;
      layer.height = height;
    }
    for (const child of this.slots.removeChildren()) child.destroy({ children: true });
    const size = Math.min(width * 0.2, height * 0.17);
    const lifted = new Container();
    this.plots = [];
    this.hovered = -1;
    state.tiles.forEach((tile, i) => {
      const { x, y } = this.position(i);
      const slot = new Container();
      slot.position.set(x, y);
      slot.eventMode = 'static';
      slot.cursor = 'pointer';
      slot.hitArea = new Rectangle(-width * 0.11, -size, width * 0.22, size * 1.3);
      const kind = tile.unlocked ? 'slot-libre' : 'slot-ferme';
      const plot = new Sprite(this.textures[selected === i ? 'slot-selected' : kind]);
      plot.label = kind;
      this.plots.push(plot);
      plot.anchor.set(0.5);
      plot.width = size * 1.15;
      plot.height = size * 0.72;
      slot.addChild(plot);
      let building: Sprite | null = null;
      if (tile.building) {
        building = new Sprite(this.textures[buildingArt(tile.building.type, tile.building.level)]);
        building.anchor.set(0.5, 0.93);
        building.width = building.height = size;
        building.position.set(x, y + size * 0.12);
        const label = new Text({ text: String(tile.building.level), style: { fontSize: 12, fontWeight: 'bold', fill: 0xffffff, stroke: { color: 0x150e33, width: 3 } } });
        label.anchor.set(0.5);
        label.position.set(size * 0.45, size * 0.1);
        slot.addChild(label);
        // Des poils devant la base : le bâtiment est niché dans le pelage.
        const tuft = new Sprite(this.textures[`fur-tuft${suffix}`]);
        tuft.anchor.set(0.5, 1);
        tuft.width = size * 1.15;
        tuft.height = size * 0.4;
        tuft.position.set(x, y + size * 0.3);
        lifted.addChild(building, tuft);
      }
      slot.on('pointerdown', (e) => {
        this.handlers.select(i);
        if (building) {
          const p = this.root.toLocal(e.global);
          this.drag = { from: i, sprite: building, x: p.x, y: p.y, moved: false };
        }
      });
      this.slots.addChild(slot);
    });
    // Les bâtiments passent au-dessus des emplacements sans capter les appuis.
    lifted.eventMode = 'none';
    this.slots.addChild(lifted);
  }
}
