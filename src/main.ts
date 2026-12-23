import './style.css';
import { balance } from './sim/data';
import { build, instantHeal, newGame, startHunt, step, unlockTile } from './sim/game';
import { parseSave, serialize } from './sim/save';
import type { BuildingType, GameEvent, GameState, Greed } from './sim/types';
import { Scene } from './render/scene';
import { morph } from './ui/morph';
import { awakeningView, bannerText, panelView, tabsView, topView, type Tab, type UiState } from './ui/views';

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
const ui: UiState = { tab: 'chasse', tile: 0, confirmReset: false, message: '' };

const save = () => localStorage.setItem(SAVE_KEY, serialize(state));

function refresh(): void {
  morph($('top'), topView(state));
  morph($('banner'), bannerText(state));
  morph($('panel'), panelView(state, ui));
  morph($('tabs'), tabsView(ui));
  const modal = $('modal');
  modal.hidden = !state.awakening;
  if (state.awakening) morph(modal, awakeningView(state));
}

function importSave(text: string): void {
  try {
    state = parseSave(text);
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
  'wake-ok': () => (state.awakening = null),
};

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-act]');
  if (!button || button.disabled) return;
  actions[button.dataset.act!]?.(button.dataset.arg ?? '');
  save();
  refresh();
});

async function main(): Promise<void> {
  refresh();
  const scene = new Scene();
  await scene.init($('stage'));

  let last = performance.now();
  let pending = 0;
  let sinceUi = 0;
  let sinceSave = 0;
  const frame = (now: number) => {
    // Pas de gains en arrière-plan en phase 1 : on borne le temps écoulé.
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
