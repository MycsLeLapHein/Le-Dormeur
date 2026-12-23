// Les écrans du panneau du bas, en HTML. Aucune règle de jeu ici.
import { balance, buildings, greeds, heroDef, RESOURCE_IDS, resources, zones } from '../sim/data';
import { buildingCost, canPay, heroLevel, heroStats, instantHealCost, lootMultiplier, readyHeroes, tileCost } from '../sim/game';
import type { BuildingType, GameState, Greed, Resources } from '../sim/types';
import { art } from '../render/art';

export type Tab = 'chasse' | 'village' | 'equipe' | 'reglages';
export interface UiState {
  tab: Tab;
  tile: number;
  confirmReset: boolean;
  message: string;
}

const ROLES = { tank: 'Tank', attaquant: 'Attaque', soigneur: 'Soin', recolteur: 'Récolte' };

const price = (cost: Partial<Resources>) =>
  RESOURCE_IDS.filter((r) => cost[r])
    .map((r) => `${resources[r].icon} ${cost[r]}`)
    .join('  ');

export function topView(s: GameState): string {
  const cells = RESOURCE_IDS.map(
    (r) => `<span>${resources[r].icon} ${Math.floor(s.resources[r])}<small>${resources[r].name}</small></span>`,
  ).join('');
  const { shiver, quake, eye, max } = balance.gauge;
  const marks = [shiver, quake, eye].map((m) => `<b style="left:${(m / max) * 100}%"></b>`).join('');
  return `<div class="res">${cells}</div><div class="gauge"><i style="width:${s.gauge}%"></i>${marks}<em>Réveil ${Math.floor(s.gauge)} %</em></div>`;
}

export function bannerText(s: GameState): string {
  const { shiver, quake, eye } = balance.gauge;
  if (s.gauge >= eye) return '👁️ Un œil s’entrouvre…';
  if (s.gauge >= quake) return '🌋 Séismes ! La bête s’agite.';
  if (s.gauge >= shiver) return '〰️ La bête frémit…';
  return `${balance.creatures[Math.min(s.awakenings, balance.creatures.length - 1)]} dort 💤`;
}

function hint(s: GameState): string {
  if (s.hunt) return 'Vos héros se battent seuls. La jauge monte tant que la chasse dure.';
  if (readyHeroes(s).length === 0) return 'Tous vos héros sont blessés : attendez, ou soignez-les (onglet Équipe).';
  const canBuild = s.tiles.some(
    (t) => t.unlocked && (t.building ? canPay(s, buildingCost(t.building.type, t.building.level)) : canPay(s, buildingCost('forge', 0)) || canPay(s, buildingCost('infirmerie', 0))),
  );
  if (canBuild) return 'Vous pouvez construire ou améliorer (onglet Village).';
  return 'Plus vous êtes avide, plus vous récoltez… et plus la bête se réveille.';
}

function huntView(s: GameState): string {
  const hunt = s.hunt;
  const harvester = s.heroes.some((h) => heroDef(h.id).role === 'recolteur' && h.hp >= balance.hunt.minHpToJoin);
  const buttons = (Object.keys(greeds) as Greed[])
    .map((g) => {
      const { name, gauge } = greeds[g];
      const mult = (lootMultiplier(s, g, s.zone, harvester) / lootMultiplier(s, 'prudent', s.zone, harvester)).toLocaleString('fr-FR');
      const on = (hunt ? hunt.greed : s.greed) === g ? ' on' : '';
      return `<button class="greed${on}" data-act="greed" data-arg="${g}" ${hunt ? 'disabled' : ''}>${name}<small>récolte ×${mult}</small><small>réveil +${gauge}</small></button>`;
    })
    .join('');
  const zone = zones[hunt ? hunt.zone : s.zone];
  const zoneRow = `<div class="row zone"><button data-act="zone" data-arg="-1" aria-label="Zone précédente" ${hunt || s.zone === 0 ? 'disabled' : ''}>◀</button><div>${zone.name}<small>Boss : ${zone.boss}</small></div><button data-act="zone" data-arg="1" aria-label="Zone suivante" ${hunt || s.zone >= s.zoneMax ? 'disabled' : ''}>▶</button></div>`;
  let go: string;
  if (hunt) {
    const boss = hunt.enemies.some((e) => e.type === 'boss') ? ` · ${zones[hunt.zone].boss} !` : '';
    const loot = RESOURCE_IDS.map((r) => `${resources[r].icon} ${Math.round(hunt.loot[r])}`).join('  ');
    go = `<button class="go" disabled>Chasse en cours ${Math.max(0, Math.ceil(balance.hunt.duration - hunt.time))} s${boss}<small>${loot}</small></button>`;
  } else {
    go = `<button class="go" data-act="hunt" ${readyHeroes(s).length === 0 ? 'disabled' : ''}>Partir à la chasse</button>`;
  }
  let report = '';
  if (s.report && !hunt) {
    const title = { victoire: '🏆 Boss vaincu !', retour: '🎒 Retour de chasse', defaite: '💫 Héros assommés (moitié du butin)' }[s.report.outcome];
    report = `<p class="hint">${title}  ${RESOURCE_IDS.map((r) => `${resources[r].icon} +${s.report!.loot[r]}`).join('  ')}${s.report.newZone ? '<br>Nouvelle zone ouverte ▶' : ''}</p>`;
  }
  return `<p class="hint">${hint(s)}</p><div class="row">${buttons}</div>${go}<div style="height:8px"></div>${report}${zoneRow}`;
}

function villageView(s: GameState, ui: UiState): string {
  const tiles = s.tiles
    .map((t, i) => {
      const on = ui.tile === i ? ' on' : '';
      const label = !t.unlocked ? '🔒' : t.building ? `${buildings[t.building.type].name}<small>niv. ${t.building.level}</small>` : '＋<small>libre</small>';
      return `<button class="${t.unlocked ? '' : 'locked'}${on}" data-act="tile" data-arg="${i}">${label}</button>`;
    })
    .join('');
  const tile = s.tiles[ui.tile];
  let actions: string;
  if (!tile.unlocked) {
    const cost = tileCost(s);
    actions = `<button class="wide" data-act="unlock" ${canPay(s, cost) ? '' : 'disabled'}>Défricher cette case<small>${price(cost)}</small></button>`;
  } else {
    const types = tile.building ? [tile.building.type] : (Object.keys(buildings) as BuildingType[]);
    actions = types
      .map((type) => {
        const level = tile.building?.level ?? 0;
        const cost = buildingCost(type, level);
        const verb = level ? `Améliorer (niv. ${level + 1})` : 'Construire';
        return `<button class="wide" data-act="build" data-arg="${type}" ${canPay(s, cost) ? '' : 'disabled'}>${verb} : ${buildings[type].name} — ${price(cost)}<small>${buildings[type].effect}</small></button>`;
      })
      .join('');
  }
  return `<div class="tiles">${tiles}</div>${actions}`;
}

function teamView(s: GameState): string {
  const list = s.heroes
    .map((h) => {
      const def = heroDef(h.id);
      const { maxHp, atk } = heroStats(s, h.id);
      const fighter = s.hunt?.fighters.find((f) => f.id === h.id);
      const hp = fighter ? fighter.hp : h.hp * maxHp;
      const status = fighter ? 'en chasse' : h.hp < balance.hunt.minHpToJoin ? 'blessé, reste au village' : 'au village';
      return `<div class="hero"><img src="${art[`hero-${h.id}`]}" alt=""><div><b>${def.name}</b> <small>${ROLES[def.role]} · niv. ${heroLevel(s)} · ⚔️ ${Math.round(atk)} · ${def.spell.name} · ${status}</small><span class="bar"><i style="width:${Math.round((hp / maxHp) * 100)}%"></i></span></div></div>`;
    })
    .join('');
  const cost = instantHealCost(s);
  const heal = `<button class="wide" data-act="heal" ${s.hunt || cost === 0 || s.resources.seve < cost ? 'disabled' : ''}>Soigner tout le monde — ${resources.seve.icon} ${cost}</button>`;
  return heal + list;
}

function settingsView(ui: UiState): string {
  return `<p class="hint">La partie est enregistrée automatiquement sur cet appareil.</p>
<div class="row"><button data-act="export">Exporter (fichier)</button><button data-act="copy">Copier le texte</button></div>
<div class="row"><button data-act="pick">Importer un fichier</button><button data-act="paste">Importer le texte collé</button></div>
<textarea id="save-text" placeholder="Collez ici une sauvegarde"></textarea>
<p class="hint">${ui.message}</p>
<button class="wide" data-act="reset">${ui.confirmReset ? 'Toucher encore pour tout effacer' : 'Nouvelle partie'}</button>`;
}

export function panelView(s: GameState, ui: UiState): string {
  // Chaque onglet a son propre conteneur pour ne pas mélanger les éléments entre écrans.
  const body = { chasse: () => huntView(s), village: () => villageView(s, ui), equipe: () => teamView(s), reglages: () => settingsView(ui) }[ui.tab]();
  return `<div data-tab="${ui.tab}">${body}</div>`;
}

export function tabsView(ui: UiState): string {
  const tabs: [Tab, string][] = [['chasse', '⚔️ Chasse'], ['village', '🏠 Village'], ['equipe', '🧑‍🤝‍🧑 Équipe'], ['reglages', '⚙️ Réglages']];
  return tabs.map(([id, label]) => `<button class="${ui.tab === id ? 'on' : ''}" data-act="tab" data-arg="${id}">${label}</button>`).join('');
}

export function awakeningView(s: GameState): string {
  const a = s.awakening!;
  const lost = RESOURCE_IDS.map((r) => `${resources[r].icon} ${a.lostResources[r]}`).join('  ');
  const creature = balance.creatures[Math.min(s.awakenings, balance.creatures.length - 1)];
  return `<div class="card"><h2>🌌 La bête s’est réveillée !</h2>
<p>Le village a tremblé : ${a.lostLevels} niveau(x) perdus, dont ${a.lostBuildings} bâtiment(s) détruit(s).<br>Ressources emportées : ${lost}</p>
<p>Vos héros sont sains et saufs. Vous repartez sur <b>${creature}</b>, une créature plus grosse.</p>
<p>Bonus permanent : <b>récolte +${Math.round(s.awakenings * balance.awakening.harvestBonus * 100)} %</b><br>Parasites : +${Math.round(s.awakenings * balance.awakening.enemyHpBonus * 100)} % de vie</p>
<button class="go" data-act="wake-ok">Reconstruire</button></div>`;
}
