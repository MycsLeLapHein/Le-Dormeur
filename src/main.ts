import './style.css';
import { balance } from './sim/data';
import {
  addGraft, applyOffline, build, craftGraft, instantHeal, isNight, newGame, removeGraft, sing, startDream, startHunt, step, summon, toggleTeam, unlockTile,
} from './sim/game';
import { parseSave, serialize } from './sim/save';
import type { BuildingType, GameEvent, GameState, GraftType, Greed } from './sim/types';
import { Scene } from './render/scene';
import { morph } from './ui/morph';
import { bannerText, modalView, panelView, tabsView, topView, type Tab, type UiState } from './ui/views';

const SAVE_KEY = 'le-dormeur.save';
const BACKUP_KEY = 'le-dormeur.save.illisible';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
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
const ui: UiState = { tab: 'chasse', tile: 0, hero: '', pulls: [], confirmReset: false, message: '' };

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
    ui.message = '';
    $('panel').scrollTop = 0;
  },
  greed: (arg) => (state.greed = arg as Greed),
  zone: (arg) => (state.zone = Math.max(0, Math.min(state.zoneMax, state.zone + Number(arg)))),
  hunt: () => startHunt(state),
  tile: (arg) => (ui.tile = Number(arg)),
  unlock: () => unlockTile(state, ui.tile),
  build: (arg) => build(state, ui.tile, arg as BuildingType),
  heal: () => instantHeal(state),
  dream: () => startDream(state),
  sing: () => sing(state),
  hero: (arg) => (ui.hero = ui.hero === arg ? '' : arg),
  team: (arg) => toggleTeam(state, arg),
  graft: (arg) => {
    const [id, type] = arg.split(':');
    addGraft(state, id, type as GraftType);
  },
  ungraft: (arg) => {
    const [id, index] = arg.split(':');
    removeGraft(state, id, Number(index));
  },
  craft: (arg) => craftGraft(state, arg as GraftType),
  summon: (arg) => (ui.pulls = summon(state, arg === '10' ? 10 : 1)),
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
    else ui.pulls = [];
  },
};

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]');
  if (!button || button.disabled) return;
  actions[button.dataset.act!]?.(button.dataset.arg ?? '');
  save();
  refresh();
});

async function main(): Promise<void> {
  welcomeBack();
  refresh();
  const scene = new Scene();
  await scene.init($('stage'));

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
      events.push(...step(state, balance.tick));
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
    scene.render(state, events, dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => document.hidden && save());
window.addEventListener('pagehide', save);
void main();
