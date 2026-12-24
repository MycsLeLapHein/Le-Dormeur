// Affichage PixiJS : lit l'état de la simulation, ne le modifie jamais.
import { Application, Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { balance, heroDef } from '../sim/data';
import { creature, retreating } from '../sim/game';
import type { GameEvent, GameState } from '../sim/types';
import { art, buildingArt } from './art';
import { VillageView, type VillageHandlers } from './village';

interface Actor {
  root: Container;
  body: Sprite;
  bar: Graphics;
  lunge: number;
  flash: number;
}
interface Floating {
  text: Text;
  life: number;
}

export class Scene {
  private app = new Application();
  private textures: Record<string, Texture> = {};
  private world = new Container();
  private stars: { dot: Graphics; phase: number }[] = [];
  private beast!: Sprite;
  private eyesClosed!: Sprite;
  private eyesOpen!: Sprite;
  private village = new Container();
  private villageKey = '';
  private actorLayer = new Container();
  private fxLayer = new Container();
  private heroes = new Map<string, Actor>();
  private foes = new Map<number, Actor>();
  private floating: Floating[] = [];
  private time = 0;

  private village2!: VillageView;
  /** Appui sur un bâtiment de l'écran principal. */
  onOpenVillage = (): void => {};

  setHandlers(handlers: VillageHandlers): void {
    this.village2.handlers = handlers;
  }

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio, 2), autoDensity: true, autoStart: false });
    host.prepend(this.app.canvas);
    await Promise.all(
      Object.entries(art).map(async ([name, src]) => {
        this.textures[name] = await Assets.load<Texture>({ alias: name, src, data: { resolution: 3 } });
      }),
    );
    for (let i = 0; i < 70; i++) {
      const dot = new Graphics().circle(0, 0, 0.6 + Math.random() * 1.4).fill(0xffffff);
      // Positions relatives (0 à 1), converties à chaque image.
      dot.label = `${Math.random()},${Math.random()}`;
      this.stars.push({ dot, phase: Math.random() * 6 });
      this.app.stage.addChild(dot);
    }
    this.beast = this.sprite('beast', 0.5, 1);
    this.eyesClosed = this.sprite('eyes-closed', 0.5, 0.5);
    this.eyesOpen = this.sprite('eyes-open', 0.5, 0.5);
    this.actorLayer.sortableChildren = true;
    this.world.addChild(this.beast, this.eyesClosed, this.eyesOpen, this.village, this.actorLayer, this.fxLayer);
    this.app.stage.addChild(this.world);
    this.village2 = new VillageView(this.textures);
    this.village2.root.visible = false;
    this.app.stage.addChild(this.village2.root);
    this.village.eventMode = 'static';
    this.village.cursor = 'pointer';
    this.village.on('pointertap', () => this.onOpenVillage());
  }

  private sprite(name: string, ax: number, ay: number): Sprite {
    const s = new Sprite(this.textures[name]);
    s.anchor.set(ax, ay);
    return s;
  }

  private actor(texture: string, width: number, height: number): Actor {
    const root = new Container();
    const body = this.sprite(texture, 0.5, 1);
    body.width = width;
    body.height = height;
    const bar = new Graphics();
    root.addChild(body, bar);
    this.actorLayer.addChild(root);
    return { root, body, bar, lunge: 0, flash: 0 };
  }

  private bar(actor: Actor, ratio: number, color: number): void {
    const y = -actor.body.height - 6;
    actor.bar.clear().rect(-18, y, 36, 5).fill({ color: 0x000000, alpha: 0.6 });
    actor.bar.rect(-18, y, 36 * Math.max(0, ratio), 5).fill(color);
  }

  private say(x: number, y: number, message: string, color: number, size = 14): void {
    if (this.floating.length > 30) return;
    const text = new Text({ text: message, style: { fontSize: size, fontWeight: 'bold', fill: color, stroke: { color: 0x150e33, width: 3 } } });
    text.anchor.set(0.5);
    text.position.set(x, y);
    this.fxLayer.addChild(text);
    this.floating.push({ text, life: 0.9 });
  }

  private buildVillage(state: GameState, width: number, height: number): void {
    const key = JSON.stringify(state.tiles) + width + 'x' + height;
    if (key === this.villageKey) return;
    this.villageKey = key;
    for (const child of this.village.removeChildren()) child.destroy({ children: true });
    const size = Math.min(width / 9, height * 0.09);
    // Aperçu du village sur le dos de la bête : seuls les bâtiments sont montrés.
    state.tiles
      .flatMap((t) => (t.building ? [t.building] : []))
      .slice(0, 12)
      .forEach((building, i) => {
        const col = i % 6;
        const sprite = this.sprite(buildingArt(building.type, building.level), 0.5, 0.93);
        sprite.width = sprite.height = size * (1 + Math.min(building.level, 6) * 0.04);
        sprite.position.set(width * (0.17 + col * 0.132), height * (i < 6 ? 0.6 : 0.7) + Math.abs(col - 2.5) * size * 0.14);
        this.village.addChild(sprite);
      });
  }

  render(state: GameState, events: GameEvent[], dt: number, view: { village: boolean; selected: number }): void {
    this.time += dt;
    const { width, height } = this.app.screen;
    const t = this.time;
    for (const { dot, phase } of this.stars) {
      const [x, y] = dot.label.split(',').map(Number);
      dot.position.set(x * width, y * height);
      dot.alpha = 0.45 + 0.4 * Math.sin(t * 0.8 + phase);
    }

    // La bête grossit à chaque réveil et respire lentement.
    const { shiver, quake, eye } = balance.gauge;
    const breath = Math.sin(t * 1.1);
    const grow = 1 + Math.min(state.awakenings, 3) * 0.07;
    const beastHeight = height * 0.68;
    const id = creature(state).id;
    const skin = this.textures[id === 'baleine' ? 'beast' : `beast-${id}`];
    if (this.beast.texture !== skin) this.beast.texture = skin;
    // La bête garde ses proportions : on la rogne sur les côtés plutôt que de l'écraser.
    const ratio = skin.width / skin.height;
    const beastWidth = Math.min(Math.max(width, beastHeight * ratio), width * 1.12) * grow;
    const shownHeight = Math.min(beastHeight * grow, beastWidth / ratio);
    this.beast.position.set(width / 2, height + 8);
    this.beast.width = beastWidth * (1 + breath * 0.008);
    this.beast.height = shownHeight * (1 + breath * 0.022);
    // Le museau des bêtes est décalé à gauche : les yeux aux places relevées sur l'image.
    const eyeScale = (beastWidth * 0.23) / 180;
    const twitch = state.gauge >= shiver && Math.sin(t * 3.1) > 0.6 ? Math.sin(t * 45) * 2 : 0;
    for (const eyes of [this.eyesClosed, this.eyesOpen]) {
      eyes.scale.set(eyeScale);
      eyes.position.set(width / 2 - beastWidth * 0.13 + twitch, height + 8 - shownHeight * 0.29 - breath * 3);
    }
    this.eyesOpen.visible = state.gauge >= eye;
    this.eyesClosed.visible = !this.eyesOpen.visible;

    const shake = state.gauge >= quake ? 3.5 : state.gauge >= shiver && Math.sin(t * 1.7) > 0.5 ? 1.5 : 0;
    this.world.position.set(Math.sin(t * 47) * shake, Math.cos(t * 53) * shake * 0.6);

    this.village2.root.visible = view.village;
    this.world.visible = !view.village;
    if (view.village) {
      this.village2.root.position.copyFrom(this.world.position);
      this.village2.update(state, view.selected, width, height);
    }
    this.buildVillage(state, width, height);
    this.village.y = -breath * 3;
    this.renderActors(state, events, dt, width, height);

    for (const f of this.floating) {
      f.life -= dt;
      f.text.y -= 30 * dt;
      f.text.alpha = Math.min(1, f.life * 2);
    }
    this.floating = this.floating.filter((f) => {
      if (f.life > 0) return true;
      f.text.destroy();
      return false;
    });
    this.app.render();
  }

  private renderActors(state: GameState, events: GameEvent[], dt: number, width: number, height: number): void {
    const hunt = state.hunt;
    const unit = Math.min(width / 390, height / 360);
    const ground = height * 0.43;
    const seen = new Set<string>();
    // Seuls l'équipe et les combattants sont visibles sur le dos de la bête.
    const shown = state.heroes.filter((h) => (hunt ? hunt.fighters.some((f) => f.id === h.id) : h.inTeam));
    shown.forEach((owned, index) => {
      const fighter = hunt?.fighters.find((f) => f.id === owned.id);
      let actor = this.heroes.get(owned.id);
      if (!actor) {
        actor = this.actor(`hero-${owned.id}`, 58, 71);
        this.heroes.set(owned.id, actor);
      }
      seen.add(owned.id);
      actor.body.width = 58 * unit;
      actor.body.height = 71 * unit;
      let x: number;
      let y: number;
      let down: boolean;
      if (fighter) {
        const role = heroDef(owned.id).role;
        const front = role === 'tank' ? 2 : role === 'attaquant' ? 1 : 0;
        const slot = hunt!.fighters.indexOf(fighter);
        x = width * (0.1 + front * 0.155) + (slot > 2 ? width * 0.075 : 0) - (retreating(fighter) ? width * 0.05 : 0);
        y = ground + 16 * unit + ((slot % 3) - 1) * 36 * unit;
        down = fighter.hp <= 0 || fighter.asleep > 0;
        this.bar(actor, fighter.hp / fighter.maxHp, 0x5be09a);
      } else {
        x = width * (0.5 + (index - (shown.length - 1) / 2) * 0.155);
        y = ground + 14 * unit + Math.sin(this.time * 2 + index) * 2;
        down = owned.hp < balance.hunt.minHpToJoin;
        if (owned.hp < 1) this.bar(actor, owned.hp, 0x5be09a);
        else actor.bar.clear();
      }
      this.place(actor, x, y, 1, dt);
      actor.body.alpha = down ? 0.45 : 1;
      actor.body.rotation = down ? -1.2 : 0;
    });
    for (const [id, actor] of this.heroes) {
      if (!seen.has(id)) {
        actor.root.destroy({ children: true });
        this.heroes.delete(id);
      }
    }

    const living = new Set<number>();
    hunt?.enemies.forEach((e, i) => {
      living.add(e.uid);
      let actor = this.foes.get(e.uid);
      const big = e.type === 'boss' || e.type.startsWith('reve-');
      const size = (big ? (e.type === 'boss' ? 80 : 100) : 40) * unit;
      if (!actor) {
        const zoneArt = e.type === 'boss' ? `enemy-boss-${hunt.zone + 1}` : `enemy-${e.type}`;
        actor = this.actor(this.textures[zoneArt] ? zoneArt : `enemy-${e.type}`, size, size);
        actor.root.position.set(width + size, ground);
        this.foes.set(e.uid, actor);
      }
      const x = big ? width * 0.8 : width * (0.62 + (i % 2) * 0.16 + (i > 1 ? 0.06 : 0));
      const y = big ? ground + 16 * unit : ground + ((i % 3) - 1) * 30 * unit;
      const glide = Math.min(1, dt * 6);
      this.place(actor, actor.root.x + (x - actor.root.x) * glide + actor.lunge * 40 * unit, y, -1, dt);
      this.bar(actor, e.hp / e.maxHp, 0xff6b7a);
    });

    for (const event of events) {
      if (event.kind === 'attack') {
        const from = this.heroes.get(event.from);
        const to = this.foes.get(event.to);
        if (from) from.lunge = 0.25;
        if (to) {
          to.flash = 0.12;
          this.say(to.root.x, to.root.y - to.body.height, String(Math.round(event.damage)), 0xffffff);
        }
      } else if (event.kind === 'hurt') {
        const to = this.heroes.get(event.to);
        if (to) {
          to.flash = 0.12;
          this.say(to.root.x, to.root.y - to.body.height, String(Math.round(event.damage)), 0xff8a8a, 13);
        }
      } else if (event.kind === 'heal') {
        const to = this.heroes.get(event.to);
        if (to) this.say(to.root.x + 12, to.root.y - to.body.height * 0.6, `+${Math.round(event.amount)}`, 0x7dffb0, 13);
      } else if (event.kind === 'status') {
        const who = this.heroes.get(event.to);
        if (who) this.say(who.root.x + 14, who.root.y - who.body.height - 14, event.name, 0xc9bcff, 12);
      } else if (event.kind === 'spell') {
        const from = this.heroes.get(event.from);
        if (from) this.say(from.root.x + 20, from.root.y - from.body.height - 16, `✨ ${event.name}`, 0xffe27a, 12);
      }
    }

    for (const [uid, actor] of this.foes) {
      if (!living.has(uid)) {
        this.say(actor.root.x, actor.root.y - 20, '✦', 0xffe27a, 26);
        actor.root.destroy({ children: true });
        this.foes.delete(uid);
      }
    }
  }

  private place(actor: Actor, x: number, y: number, direction: 1 | -1, dt: number): void {
    actor.lunge = Math.max(0, actor.lunge - dt);
    actor.flash = Math.max(0, actor.flash - dt);
    actor.root.position.set(x, y);
    actor.root.zIndex = y;
    actor.body.x = direction * actor.lunge * 40;
    actor.body.tint = actor.flash > 0 ? 0xff9a9a : 0xffffff;
  }
}
