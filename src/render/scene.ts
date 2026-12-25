// Affichage PixiJS : lit l'état de la simulation, ne le modifie jamais.
import { Application, Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import { balance, heroDef } from '../sim/data';
import { creature, retreating } from '../sim/game';
import type { GameEvent, GameState } from '../sim/types';
import { art } from './art';
import { Effects } from './fx';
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
  private actorLayer = new Container();
  private fxLayer = new Container();
  private effects = new Effects();
  private heroes = new Map<string, Actor>();
  private foes = new Map<number, Actor>();
  private floating: Floating[] = [];
  private time = 0;

  private village2!: VillageView;
  setHandlers(handlers: VillageHandlers): void {
    this.village2.handlers = handlers;
  }

  async init(host: HTMLElement): Promise<void> {
    await this.app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true, resolution: Math.min(devicePixelRatio, 2), autoDensity: true, autoStart: false });
    host.prepend(this.app.canvas);
    // La zone de jeu peut changer de taille sans que la fenêtre le signale (barre du navigateur).
    new ResizeObserver(() => this.app.resize()).observe(host);
    await Promise.all(
      Object.entries(art).map(async ([name, src]) => {
        this.textures[name] = await Assets.load<Texture>({ alias: name, src, data: { resolution: 3 } });
      }),
    );
    await this.effects.load();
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
    this.world.addChild(this.beast, this.eyesClosed, this.eyesOpen, this.actorLayer, this.effects.layer, this.fxLayer);
    this.app.stage.addChild(this.world);
    this.village2 = new VillageView(this.textures);
    this.village2.root.visible = false;
    this.app.stage.addChild(this.village2.root);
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
    const id = creature(state).id;
    const skin = this.textures[id === 'baleine' ? 'beast' : `beast-${id}`];
    if (this.beast.texture !== skin) this.beast.texture = skin;
    // La bête remplit presque tout l'écran et garde ses proportions : les côtés et le bas débordent.
    const ratio = skin.width / skin.height;
    const beastWidth = Math.min(height * 0.98 * ratio, width * 1.3) * grow;
    const shownHeight = beastWidth / ratio;
    const bottom = height * 1.08;
    this.beast.position.set(width / 2, bottom);
    this.beast.width = beastWidth * (1 + breath * 0.008);
    this.beast.height = shownHeight * (1 + breath * 0.022);
    // Le museau des bêtes est décalé à gauche : les yeux aux places relevées sur l'image.
    const eyeScale = (beastWidth * 0.23) / 180;
    const twitch = state.gauge >= shiver && Math.sin(t * 3.1) > 0.6 ? Math.sin(t * 45) * 2 : 0;
    for (const eyes of [this.eyesClosed, this.eyesOpen]) {
      eyes.scale.set(eyeScale);
      eyes.position.set(width / 2 - beastWidth * 0.13 + twitch, bottom - shownHeight * 0.29 - breath * 3);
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
    this.renderActors(state, events, dt, width, height);

    this.effects.update(dt);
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
    const ground = height * 0.34;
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
        y = ground + 34 * unit + ((slot % 3) - 1) * 34 * unit;
        down = fighter.hp <= 0 || fighter.asleep > 0;
        if (!down) {
          // Les fées voltigent autour de leur place même au combat.
          x += Math.sin(this.time * 1.9 + index * 2.1) * 7 * unit;
          y += Math.sin(this.time * 3.1 + index * 1.3) * 7 * unit;
        }
        this.bar(actor, fighter.hp / fighter.maxHp, 0x5be09a);
      } else {
        x = width * (0.5 + (index - (shown.length - 1) / 2) * 0.155);
        y = ground + 14 * unit;
        down = owned.hp < balance.hunt.minHpToJoin;
        if (!down) {
          // Vol tranquille : dérive de côté et de haut en bas, chacune à son rythme.
          x += (Math.sin(this.time * 0.8 + index * 2.4) * 16 + Math.sin(this.time * 1.7 + index) * 6) * unit;
          y += (Math.sin(this.time * 2.2 + index * 1.7) * 9 + Math.sin(this.time * 1.1 + index * 3) * 8) * unit;
        }
        if (owned.hp < 1) this.bar(actor, owned.hp, 0x5be09a);
        else actor.bar.clear();
      }
      this.place(actor, x, y, 1, dt);
      actor.body.alpha = down ? 0.45 : 1;
      actor.body.rotation = down ? -1.2 : Math.sin(this.time * 1.8 + index * 2) * 0.09;
      // Léger battement, comme des ailes.
      if (!down) actor.body.width *= 1 + Math.sin(this.time * 13 + index) * 0.045;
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
        const zoneArt = e.type === 'boss' ? `enemy-boss-${(hunt.zone % 5) + 1}` : `enemy-${e.type}`;
        actor = this.actor(this.textures[zoneArt] ? zoneArt : `enemy-${e.type}`, size, size);
        actor.root.position.set(width + size, ground);
        this.foes.set(e.uid, actor);
      }
      const x = big ? width * 0.8 : width * (0.62 + (i % 2) * 0.16 + (i > 1 ? 0.06 : 0));
      const y = big ? ground + 16 * unit : ground + ((i % 3) - 1) * 30 * unit;
      // Entrée par la droite, calée sur la simulation : les fées attendent qu'il soit en place.
      const from = x + (width + size - x) * ((e.arriving ?? 0) / balance.hunt.enemyArrival);
      const glide = Math.min(1, dt * 14);
      this.place(actor, actor.root.x + (from - actor.root.x) * glide + actor.lunge * 40 * unit, y, -1, dt);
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
          this.effects.play('impact', to.root.x, to.root.y - to.body.height / 2, to.body.height * 1.1);
        }
      } else if (event.kind === 'hurt') {
        const to = this.heroes.get(event.to);
        if (to) {
          to.flash = 0.12;
          this.say(to.root.x, to.root.y - to.body.height, String(Math.round(event.damage)), 0xff8a8a, 13);
        }
      } else if (event.kind === 'heal') {
        const to = this.heroes.get(event.to);
        if (to) this.effects.play('soin', to.root.x, to.root.y - to.body.height / 2, to.body.height * 1.3);
        if (to) this.say(to.root.x + 12, to.root.y - to.body.height * 0.6, `+${Math.round(event.amount)}`, 0x7dffb0, 13);
      } else if (event.kind === 'status') {
        const who = this.heroes.get(event.to);
        if (who && event.name === 'Zzz') this.effects.play('sommeil', who.root.x, who.root.y - who.body.height * 0.7, who.body.height * 1.4, { life: 1.2 });
        if (who) this.say(who.root.x + 14, who.root.y - who.body.height - 14, event.name, 0xc9bcff, 12);
      } else if (event.kind === 'spell') {
        const from = this.heroes.get(event.from);
        if (from) this.spellEffect(event.from, event.name, from, events, unit);
        if (from) this.say(from.root.x + 20, from.root.y - from.body.height - 16, `✨ ${event.name}`, 0xffe27a, 12);
      }
    }

    for (const [uid, actor] of this.foes) {
      if (!living.has(uid)) {
        this.say(actor.root.x, actor.root.y - 20, '✦', 0xffe27a, 26);
        // Un boss disparaît dans une explosion.
        if (hunt && actor.body.height > 60 * unit) this.effects.play('explosion', actor.root.x, actor.root.y - actor.body.height / 2, actor.body.height * 2);
        actor.root.destroy({ children: true });
        this.foes.delete(uid);
      }
    }
  }

  private spellEffect(id: string, name: string, from: Actor, events: GameEvent[], unit: number): void {
    const x = from.root.x;
    const y = from.root.y - from.body.height / 2;
    const def = heroDef(id);
    const kind = name.startsWith('Duo') ? 'strike' : def.spell.kind;
    if (kind === 'shield') {
      this.effects.play('bouclier', x, y, 100 * unit, { life: def.spell.duration ?? 3 });
    } else if (kind === 'rain') {
      for (const [, ally] of this.heroes) this.effects.play('pluie', ally.root.x, ally.root.y - ally.body.height / 2, 90 * unit);
    } else if (kind === 'net') {
      for (const [, foe] of this.foes) this.effects.play('filet', foe.root.x, foe.root.y - foe.body.height / 2, Math.max(80 * unit, foe.body.height * 1.4));
    } else {
      // La frappe file jusqu'à la première cible touchée par cette fée.
      const hit = events.find((e) => e.kind === 'attack' && e.from === id);
      const foe = hit?.kind === 'attack' ? this.foes.get(hit.to) : undefined;
      if (foe) this.effects.play('frappe', x, y, 90 * unit, { to: { x: foe.root.x, y: foe.root.y - foe.body.height / 2 }, life: 0.35 });
    }
  }

  private place(actor: Actor, x: number, y: number, direction: 1 | -1, dt: number): void {
    actor.lunge = Math.max(0, actor.lunge - dt);
    actor.flash = Math.max(0, actor.flash - dt);
    actor.root.position.set(x, y);
    actor.root.zIndex = y;
    actor.body.x = direction * actor.lunge * 90;
    actor.body.tint = actor.flash > 0 ? 0xff9a9a : 0xffffff;
  }
}
