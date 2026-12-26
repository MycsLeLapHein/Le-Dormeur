import changelog from './data/changelog.json';
import './style.css';
import { balance, buildings } from './sim/data';
import {
  addGraft, applyOffline, build, claim, craftGraft, demolish, learn, moveBuilding, resetTalents, instantHeal, isNight, newGame, removeGraft, sing, askDream, startAuto, stopAuto, summon, tick, toggleTeam, unlockTile,
} from './sim/game';
import { parseSave, serialize } from './sim/save';
import type { BuildingType, GameEvent, GameState, GraftType, Greed } from './sim/types';
import { Scene } from './render/scene';
import { sound } from './sound';
import { checkUpdate, watchUpdates } from './update';
import { promptInstall, setupInstall } from './install';
import { morph } from './ui/morph';
import { bannerText, modalView, panelView, tabsView, topView, type Tab, type UiState } from './ui/views';

const SAVE_KEY = 'le-dormeur.save';
const BACKUP_KEY = 'le-dormeur.save.illisible';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
// Relevé avant toute sauvegarde : un nouveau joueur n’a pas de mise à jour à annoncer.
const returning = localStorage.getItem(SAVE_KEY) !== null;
const freshGame = () => newGame(Date.now());

function load(): GameState {
  const text = localStorage.getItem(SAVE_KEY);
  if (!text) return freshGame();
  try {
    return parseSave(text);
  } catch {
    // On garde une copie avant de repartir de zéro.
    localStorage.setItem(BACKUP_KEY, text);
    return freshGame();
  }
}

let state = load();
const ui: UiState = { tab: 'chasse', tile: 0, hero: '', pulls: [], confirmReset: false, moving: null, confirmDemolish: false, update: '', message: '', info: '' };

const save = () => localStorage.setItem(SAVE_KEY, serialize(state));

/** Si le joueur était parti (page fermée ou en arrière-plan), calcule son absence. */
function welcomeBack(): void {
  const now = Date.now();
  if (state.lastSeen > 0 && applyOffline(state, (now - state.lastSeen) / 1000)) {
    state.lastSeen = now;
    save();
  }
  state.lastSeen = now;
}

function refresh(): void {
  morph($('top'), topView(state));
  morph($('banner'), bannerText(state));
  morph($('panel'), panelView(state, ui));
  morph($('tabs'), tabsView(state, ui));
  $('app').classList.toggle('night', isNight(state));
  $('app').classList.toggle('in-village', ui.tab === 'village');
  const modal = $('modal');
  const content = modalView(state, ui);
  modal.hidden = !content;
  morph(modal, content);
}

function importSave(text: string): void {
  try {
    state = parseSave(text);
    // Un fichier ancien ne donne pas de gains d'absence.
    state.lastSeen = Date.now();
    state.offline = null;
    ui.message = '✅ Sauvegarde importée.';
    save();
  } catch (error) {
    ui.message = `❌ ${(error as Error).message}`;
  }
  refresh();
}

function exportFile(): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  link.download = `le-dormeur-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function pickFile(): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files?.[0];
    if (file) importSave(await file.text());
  };
  input.click();
}

const actions: Record<string, (arg: string) => void> = {
  tab: (arg) => {
    ui.tab = arg as Tab;
    ui.confirmReset = false;
    ui.moving = null;
    ui.confirmDemolish = false;
    ui.message = '';
    $('panel').scrollTop = 0;
  },
  info: (arg) => (ui.info = arg),
  greed: (arg) => (state.greed = arg as Greed),
  zone: (arg) => (state.zone = Math.max(0, Math.min(state.zoneMax, state.zone + Number(arg)))),
  hunt: () => startAuto(state),
  stop: () => stopAuto(state),
  fast: () => (state.fast = !state.fast),
  install: () => void promptInstall(),
  // La partie est enregistrée juste après l'action, puis la page se recharge.
  restart: () => setTimeout(() => location.reload(), 50),
  unlock: () => sound.play(unlockTile(state, ui.tile) ? 'unlock' : 'error'),
  build: (arg) => {
    const upgrade = state.tiles[ui.tile].building !== null;
    if (build(state, ui.tile, arg as BuildingType)) sound.play(upgrade ? 'upgrade' : 'build');
  },
  moving: () => (ui.moving = ui.moving === null ? ui.tile : null),
  demolish: () => {
    if (ui.confirmDemolish && demolish(state, ui.tile)) sound.play('demolish');
    ui.confirmDemolish = !ui.confirmDemolish && state.tiles[ui.tile].building !== null;
  },
  learn: (arg) => learn(state, arg) && sound.play('talent'),
  respec: () => resetTalents(state),
  claim: (arg) => claim(state, arg) && sound.play('quest'),
  mute: () => sound.toggle(),
  heal: () => instantHeal(state),
  dream: () => askDream(state) && sound.play('dream'),
  sing: () => sing(state) && sound.play('lullaby'),
  hero: (arg) => (ui.hero = ui.hero === arg ? '' : arg),
  team: (arg) => toggleTeam(state, arg),
  graft: (arg) => {
    const [id, type] = arg.split(':');
    if (addGraft(state, id, type as GraftType)) sound.play('graft');
  },
  ungraft: (arg) => {
    const [id, index] = arg.split(':');
    removeGraft(state, id, Number(index));
  },
  craft: (arg) => craftGraft(state, arg as GraftType),
  summon: (arg) => {
    ui.pulls = summon(state, arg === '10' ? 10 : 1);
    if (ui.pulls.length) sound.play(ui.pulls.some((p) => p.rarity === 'epique' || p.rarity === 'legendaire') ? 'summon-rare' : 'summon');
  },
  check: async () => {
    ui.update = 'Recherche…';
    refresh();
    const found = await checkUpdate();
    const texts = { nouvelle: '✨ Nouvelle version trouvée : touchez « Redémarrer » en haut.', 'à jour': `✅ Vous avez la dernière version (${changelog[0].version}).`, 'hors ligne': '❌ Pas de réseau, réessayez plus tard.' };
    ui.update = texts[found];
    if (found === 'nouvelle') $('update').hidden = false;
    refresh();
  },
  export: exportFile,
  copy: async () => {
    const text = serialize(state);
    $<HTMLTextAreaElement>('save-text').value = text;
    try {
      await navigator.clipboard.writeText(text);
      ui.message = '✅ Copiée dans le presse-papiers.';
    } catch {
      ui.message = 'Copiez le texte ci-dessus à la main.';
    }
    refresh();
  },
  pick: pickFile,
  paste: () => importSave($<HTMLTextAreaElement>('save-text').value),
  reset: () => {
    if (!ui.confirmReset) {
      ui.confirmReset = true;
      return;
    }
    state = freshGame();
    ui.confirmReset = false;
    ui.tab = 'chasse';
  },
  close: () => {
    if (state.awakening) state.awakening = null;
    else if (state.offline) state.offline = null;
    else if (ui.pulls.length) ui.pulls = [];
    else ui.info = '';
  },
};

/** Un appui sur l'écran du village : sélection, ou arrivée d'un déplacement. */
const villageHandlers = {
  select(index: number): void {
    sound.unlock();
    if (ui.moving !== null && ui.moving !== index) {
      villageHandlers.move(ui.moving, index);
      return;
    }
    ui.tile = index;
    ui.confirmDemolish = false;
    refresh();
  },
  move(from: number, to: number): void {
    if (moveBuilding(state, from, to)) {
      sound.play('move');
      ui.tile = to;
    } else sound.play('error');
    ui.moving = null;
    ui.confirmDemolish = false;
    save();
    refresh();
  },
};

/** Annonce un bâtiment qui vient de se débloquer. */
let known = { state, count: -1 };
let toastTimer = 0;
const VERSION_KEY = 'le-dormeur.version';
/** Au premier lancement après une mise à jour, le dire et renvoyer vers « Plus ». */
function announceVersion(): void {
  const { version } = changelog[0];
  const seen = localStorage.getItem(VERSION_KEY);
  localStorage.setItem(VERSION_KEY, version);
  if (seen === version || !returning) return;
  $('toast').textContent = `✨ Jeu mis à jour en version ${version}. Détails dans « Plus ».`;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('toast').hidden = true), 8000);
}
function announceUnlocks(): void {
  const list = state.unlocked ?? [];
  // Au chargement ou après un import, on n'annonce pas ce qui était déjà acquis.
  if (known.state === state && known.count >= 0 && list.length > known.count) {
    const names = list.slice(known.count - list.length).map((t) => buildings[t].name);
    $('toast').textContent = `🏠 Nouveau bâtiment : ${names.join(', ')}`;
    $('toast').hidden = false;
    sound.play('unlock');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => ($('toast').hidden = true), 4000);
  }
  known = { state, count: list.length };
}

/** Sons et musique tirés de ce qui se passe dans la simulation. */
let lastGauge = state.gauge;
let lastBoss = 0;
function soundtrack(events: GameEvent[]): void {
  const boss = state.hunt?.enemies.find((e) => e.type === 'boss');
  sound.music(state.hunt?.dream ? 'reve' : boss ? 'boss' : state.hunt ? 'combat' : 'village');
  const heard = new Set<string>();
  for (const e of events) {
    if (e.kind === 'attack') heard.add('hit');
    else if (e.kind === 'hurt' || e.kind === 'heal' || e.kind === 'spell' || e.kind === 'death' || e.kind === 'awakening') heard.add(e.kind);
    else if (e.kind === 'huntEnd' && state.report) heard.add(state.report.outcome === 'defaite' || state.report.outcome === 'reve-rate' ? 'defeat' : 'victory');
  }
  if (boss && boss.uid !== lastBoss) heard.add('boss');
  lastBoss = boss?.uid ?? 0;
  const { shiver, quake, eye } = balance.gauge;
  if (lastGauge < shiver && state.gauge >= shiver) heard.add('shiver');
  if (lastGauge < quake && state.gauge >= quake) heard.add('quake');
  if (lastGauge < eye && state.gauge >= eye) heard.add('eye');
  lastGauge = state.gauge;
  heard.forEach(sound.play);
}

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]');
  if (!button || button.disabled) return;
  sound.unlock();
  sound.play('tap');
  actions[button.dataset.act!]?.(button.dataset.arg ?? '');
  save();
  refresh();
});

async function main(): Promise<void> {
  setupInstall(refresh);
  watchUpdates(() => ($('update').hidden = false));
  announceVersion();
  welcomeBack();
  refresh();
  const scene = new Scene();
  await scene.init($('stage'));
  scene.setHandlers(villageHandlers);

  let last = performance.now();
  let pending = 0;
  let sinceUi = 0;
  let sinceSave = 0;
  const frame = (now: number) => {
    // Une longue pause est traitée comme une absence ; sinon on borne le temps écoulé.
    welcomeBack();
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    pending += dt;
    const events: GameEvent[] = [];
    while (pending >= balance.tick) {
      events.push(...tick(state, balance.tick));
      pending -= balance.tick;
    }
    sinceUi += dt;
    sinceSave += dt;
    const important = events.some((e) => e.kind === 'huntEnd' || e.kind === 'awakening');
    if (important || sinceUi >= 0.2) {
      refresh();
      sinceUi = 0;
    }
    if (important || sinceSave >= 2) {
      save();
      sinceSave = 0;
    }
    soundtrack(events);
    announceUnlocks();
    scene.render(state, events, dt, { village: ui.tab === 'village', selected: ui.tile });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => document.hidden && save());
window.addEventListener('pagehide', save);
void main();
