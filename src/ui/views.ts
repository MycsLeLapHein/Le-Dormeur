// Les écrans du panneau du bas et les fenêtres, en HTML. Aucune règle de jeu ici.
import { balance, buildings, enemies, gacha, greeds, heroDef, heroes, traits, world, zones, BUILDING_IDS, GRAFT_IDS, RARITY_IDS, RESOURCE_IDS, resources } from '../sim/data';
import {
  bestiaryStars, bondKey, buildingCost, buildingLevels, canPay, canSing, creature, dominantBuilding, dreamReady, harvesterBonus, heroLevel,
  heroStats, huntsBeforeDream, huntsBeforeWake, instantHealCost, isNight, lootMultiplier, lullabyCalm, nightChangeIn, overloaded,
  readyHeroes, summonCost, teamCount, teamSize, tileCost, type Pull,
} from '../sim/game';
import type { GameState, GraftType, Greed, OwnedHero, Resources } from '../sim/types';
import { art } from '../render/art';

export type Tab = 'chasse' | 'village' | 'equipe' | 'capsules' | 'plus';
export interface UiState {
  tab: Tab;
  tile: number;
  hero: string;
  pulls: Pull[];
  confirmReset: boolean;
  message: string;
}

const ROLES = { tank: 'Tank', attaquant: 'Attaque', soigneur: 'Soin', recolteur: 'Récolte' };
const GRAFT_ICONS: Record<GraftType, string> = { ecaille: '🐚', nerf: '⚡', oeil: '👁️' };

const price = (cost: Partial<Resources>) =>
  RESOURCE_IDS.filter((r) => cost[r])
    .map((r) => `${resources[r].icon} ${cost[r]}`)
    .join('  ');
const gains = (loot: Resources) => RESOURCE_IDS.map((r) => `${resources[r].icon} +${loot[r]}`).join('  ');
const percent = (n: number) => `${Math.round(n * 100)} %`;
const duration = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s`);
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(gacha.maxStars - n);
const button = (act: string, label: string, opts: { arg?: string; disabled?: boolean; cls?: string } = {}) =>
  `<button class="${opts.cls ?? ''}" data-act="${act}" data-arg="${opts.arg ?? ''}" ${opts.disabled ? 'disabled' : ''}>${label}</button>`;

export function topView(s: GameState): string {
  const cells = RESOURCE_IDS.map(
    (r) => `<span>${resources[r].icon} ${Math.floor(s.resources[r])}<small>${resources[r].name}</small></span>`,
  ).join('');
  const rare = `<span>✨ ${s.stardust}<small>Poussière</small></span><span>🔮 ${s.pearls}<small>Perles</small></span>`;
  const { shiver, quake, eye, max } = balance.gauge;
  const marks = [shiver, quake, eye].map((m) => `<b style="left:${(m / max) * 100}%"></b>`).join('');
  return `<div class="res">${cells}${rare}</div><div class="gauge"><i style="width:${s.gauge}%"></i>${marks}<em>Réveil ${Math.floor(s.gauge)} %</em></div>`;
}

export function bannerText(s: GameState): string {
  const { shiver, quake, eye } = balance.gauge;
  const night = isNight(s) ? '🌙 Nuit de rêve · ' : '';
  if (s.gauge >= eye) return `${night}👁️ Un œil s’entrouvre…`;
  if (s.gauge >= quake) return `${night}🌋 Séismes ! La bête s’agite.`;
  if (s.gauge >= shiver) return `${night}〰️ La bête frémit…`;
  return `${night}${creature(s).name} dort 💤`;
}

function hint(s: GameState): string {
  if (s.hunt) return 'Vos héros se battent seuls. La jauge monte tant que le combat dure.';
  if (readyHeroes(s).length === 0) return 'Votre équipe est blessée : attendez, soignez-la ou changez de héros (onglet Équipe).';
  if (dreamReady(s)) return 'La bête rêve ! Affrontez son rêve pour des récompenses rares.';
  if (s.stardust >= summonCost(1)) return 'Vous avez de la poussière d’étoiles : ouvrez une capsule.';
  const canBuild = s.tiles.some(
    (t) => t.unlocked && (t.building ? canPay(s, buildingCost(t.building.type, t.building.level)) : canPay(s, buildingCost('forge', 0)) || canPay(s, buildingCost('infirmerie', 0))),
  );
  if (canBuild) return 'Vous pouvez construire ou améliorer (onglet Village).';
  return 'Plus vous êtes avide, plus vous récoltez… et plus la bête se réveille.';
}

function reportView(s: GameState): string {
  const r = s.report;
  if (!r || s.hunt) return '';
  const title = {
    victoire: '🏆 Boss vaincu !',
    retour: '🎒 Retour de chasse',
    defaite: '💫 Héros assommés (moitié du butin)',
    reve: '🌠 Rêve dissipé !',
    'reve-rate': '😵 Le rêve a résisté. Vous pourrez réessayer.',
  }[r.outcome];
  const extra = [r.stardust ? `✨ +${r.stardust}` : '', r.pearls ? `🔮 +${r.pearls}` : '', r.graft ? `${GRAFT_ICONS[r.graft]} greffe ${traits.grafts[r.graft].name}` : ''].filter(Boolean).join('  ');
  return `<p class="hint">${title}  ${gains(r.loot)}${extra ? `<br>${extra}` : ''}${r.newZone ? '<br>Nouvelle zone ouverte ▶' : ''}</p>`;
}

function forecast(s: GameState): string {
  if (buildingLevels(s, 'observatoire') === 0) return '';
  const hunts = (Object.keys(greeds) as Greed[]).map((g) => `${greeds[g].name} ${huntsBeforeWake(s, g)}`).join(' · ');
  const dream = dominantBuilding(s)!;
  const night = isNight(s) ? `fin de la nuit dans ${duration(nightChangeIn(s))}` : `nuit de rêve dans ${duration(nightChangeIn(s))}`;
  return `<p class="hint">🔭 Chasses avant le réveil : ${hunts}<br>Prochain rêve : ${enemies[`reve-${dream}`].name} (${enemies[`reve-${dream}`].desc})<br>${night}</p>`;
}

function huntView(s: GameState): string {
  const hunt = s.hunt;
  const harvester = harvesterBonus(readyHeroes(s).map((h) => h.id));
  const buttons = (Object.keys(greeds) as Greed[])
    .map((g) => {
      const { name, gauge } = greeds[g];
      const mult = (lootMultiplier(s, g, s.zone, harvester) / lootMultiplier(s, 'prudent', s.zone, harvester)).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
      const on = (hunt ? hunt.greed : s.greed) === g ? ' on' : '';
      return button('greed', `${name}<small>récolte ×${mult}</small><small>réveil +${Math.round(gauge * creature(s).gauge)}</small>`, { arg: g, cls: `greed${on}`, disabled: !!hunt });
    })
    .join('');
  const zone = zones[hunt ? hunt.zone : s.zone];
  const zoneRow = `<div class="row zone">${button('zone', '◀', { arg: '-1', disabled: !!hunt || s.zone === 0 })}<div>${zone.name}<small>Boss : ${zone.boss}</small></div>${button('zone', '▶', { arg: '1', disabled: !!hunt || s.zone >= s.zoneMax })}</div>`;
  let go: string;
  if (hunt) {
    const boss = hunt.enemies.find((e) => e.type === 'boss' || e.type.startsWith('reve-'));
    const bossName = boss ? ` · ${boss.type === 'boss' ? zones[hunt.zone].boss : enemies[boss.type].name} !` : '';
    const loot = RESOURCE_IDS.map((r) => `${resources[r].icon} ${Math.round(hunt.loot[r])}`).join('  ');
    go = button('', `${hunt.dream ? 'Combat de rêve' : 'Chasse en cours'} ${Math.max(0, Math.ceil(balance.hunt.duration - hunt.time))} s${bossName}<small>${loot}</small>`, { cls: 'go', disabled: true });
  } else {
    go = button('hunt', 'Partir à la chasse', { cls: 'go', disabled: readyHeroes(s).length === 0 });
  }
  let extras = '';
  if (!hunt && dreamReady(s)) {
    const type = dominantBuilding(s)!;
    extras += button('dream', `🌠 Affronter le rêve : ${enemies[`reve-${type}`].name}<small>${enemies[`reve-${type}`].desc} · né de votre ${buildings[type].name.toLowerCase()}</small>`, { cls: 'wide dream', disabled: readyHeroes(s).length === 0 });
  } else if (!hunt && dominantBuilding(s)) {
    extras += `<p class="hint">🌠 La bête rêvera dans ${huntsBeforeDream(s)} chasse(s).</p>`;
  }
  if (lullabyCalm(s) > 0) {
    const wait = s.lullabyCooldown > 0 ? ` (${Math.ceil(s.lullabyCooldown)} s)` : '';
    extras += button('sing', `🎵 Berceuse : réveil −${lullabyCalm(s)}${wait}<small>${resources.seve.icon} ${world.lullaby.seve}</small>`, { cls: 'wide', disabled: !canSing(s) });
  }
  return `<p class="hint">${hint(s)}</p><div class="row">${buttons}</div>${go}<div class="gap"></div>${reportView(s)}${extras}${zoneRow}${forecast(s)}`;
}

function villageView(s: GameState, ui: UiState): string {
  const tiles = s.tiles
    .map((t, i) => {
      const on = ui.tile === i ? ' on' : '';
      const label = !t.unlocked ? '🔒' : t.building ? `${buildings[t.building.type].name}<small>niv. ${t.building.level}</small>` : '＋<small>libre</small>';
      return button('tile', label, { arg: String(i), cls: `${t.unlocked ? '' : 'locked'}${on}` });
    })
    .join('');
  const tile = s.tiles[ui.tile];
  let actions: string;
  if (!tile.unlocked) {
    const cost = tileCost(s);
    actions = button('unlock', `Défricher cette case<small>${price(cost)}</small>`, { cls: 'wide', disabled: !canPay(s, cost) });
  } else {
    const types = tile.building ? [tile.building.type] : BUILDING_IDS;
    actions = types
      .map((type) => {
        const level = tile.building?.level ?? 0;
        const cost = buildingCost(type, level);
        const verb = level ? `Améliorer (niv. ${level + 1})` : 'Construire';
        return button('build', `${verb} : ${buildings[type].name} — ${price(cost)}<small>${buildings[type].effect}</small>`, { arg: type, cls: 'wide', disabled: !canPay(s, cost) });
      })
      .join('');
  }
  const dominant = dominantBuilding(s);
  const dream = dominant ? `<p class="hint">Le bâtiment dominant (${buildings[dominant].name}) décide du boss rêvé.</p>` : '';
  return `<div class="tiles">${tiles}</div>${actions}${dream}`;
}

function heroDetail(s: GameState, h: OwnedHero): string {
  const def = heroDef(h.id);
  const temper = traits.temperaments[def.temperament];
  const slots = h.grafts
    .map((g, i) => button('ungraft', `${GRAFT_ICONS[g]} ${traits.grafts[g].name} ✕`, { arg: `${h.id}:${i}`, disabled: !!s.hunt }))
    .join('');
  const add = GRAFT_IDS.map((g) =>
    button('graft', `+ ${GRAFT_ICONS[g]} ${traits.grafts[g].name} (${s.grafts[g]})<small>${traits.grafts[g].effect}</small>`, {
      arg: `${h.id}:${g}`,
      disabled: !!s.hunt || s.grafts[g] < 1 || h.grafts.length >= traits.overload.max,
    }),
  ).join('');
  const friends = s.heroes
    .filter((o) => o.id !== h.id && (s.bonds[bondKey(h.id, o.id)] ?? 0) >= traits.bond.hunts)
    .map((o) => heroDef(o.id).name);
  return `<div class="detail"><p class="hint"><b>${temper.name}</b> : ${temper.effect}.<br>Sort : ${def.spell.name}. ${friends.length ? `Duos : ${friends.join(', ')}.` : `Un duo naît après ${traits.bond.hunts} chasses ensemble.`}</p>
${slots ? `<div class="row wrap">${slots}</div>` : ''}<p class="hint">Greffes : ${h.grafts.length}/${traits.overload.stable} sans risque. ${overloaded(h.grafts) ? '⚠️ Surcharge : incontrôlable au combat !' : 'La 3e rend le héros incontrôlable.'}</p><div class="row">${add}</div></div>`;
}

function teamView(s: GameState, ui: UiState): string {
  const full = teamCount(s) >= teamSize(s);
  const list = [...s.heroes]
    .sort((a, b) => Number(b.inTeam) - Number(a.inTeam))
    .map((h) => {
      const def = heroDef(h.id);
      const { maxHp, atk } = heroStats(s, h.id);
      const fighter = s.hunt?.fighters.find((f) => f.id === h.id);
      const hp = fighter ? fighter.hp : h.hp * maxHp;
      const status = fighter ? 'au combat' : h.hp < balance.hunt.minHpToJoin ? 'blessé' : h.inTeam ? 'prêt' : 'en réserve';
      const grafts = h.grafts.map((g) => GRAFT_ICONS[g]).join('');
      const open = ui.hero === h.id;
      return `<div class="hero"><img src="${art[`hero-${h.id}`]}" alt=""><button class="info" data-act="hero" data-arg="${h.id}"><b class="${def.rarity}">${def.name}</b> <span class="stars">${stars(h.stars)}</span> ${grafts}<small>${ROLES[def.role]} · niv. ${heroLevel(s)} · ⚔️ ${Math.round(atk)} · ❤️ ${maxHp} · ${status}</small><span class="bar"><i style="width:${Math.round((hp / maxHp) * 100)}%"></i></span></button>${button('team', h.inTeam ? '✓' : '＋', { arg: h.id, cls: `pick${h.inTeam ? ' on' : ''}`, disabled: !!s.hunt || (!h.inTeam && full) || (h.inTeam && teamCount(s) <= 1) })}</div>${open ? heroDetail(s, h) : ''}`;
    })
    .join('');
  const cost = instantHealCost(s);
  const heal = button('heal', `Soigner tout le monde — ${resources.seve.icon} ${cost}`, { cls: 'wide', disabled: !!s.hunt || cost === 0 || s.resources.seve < cost });
  const craft = GRAFT_IDS.map((g) => button('craft', `${GRAFT_ICONS[g]} ${traits.grafts[g].name}<small>🔮 ${traits.graftPearls}</small>`, { arg: g, disabled: s.pearls < traits.graftPearls })).join('');
  return `<p class="hint">Équipe ${teamCount(s)}/${teamSize(s)} · touchez un héros pour ses greffes.</p>${heal}${list}<p class="hint">Fabriquer une greffe avec des perles de rêve :</p><div class="row">${craft}</div>`;
}

function capsuleView(s: GameState): string {
  const rates = RARITY_IDS.map((r) => {
    const names = heroes.filter((h) => h.gacha && h.rarity === r).map((h) => h.name).join(', ');
    return `<tr><th class="${r}">${gacha.rarities[r].name}</th><td>${percent(gacha.rarities[r].rate)}</td><td>${names}</td></tr>`;
  }).join('');
  const one = button('summon', `Ouvrir 1 capsule<small>✨ ${summonCost(1)}</small>`, { arg: '1', disabled: s.stardust < summonCost(1) });
  const ten = button('summon', `Ouvrir 10<small>✨ ${summonCost(10)}</small>`, { arg: '10', disabled: s.stardust < summonCost(10) });
  return `<p class="hint">☄️ Capsules météorites. La poussière d’étoiles se gagne en jouant (boss, rêves, réveils, absence). Aucun argent réel.</p><div class="row">${one}${ten}</div>
<p class="hint">Garanti : Rare ou mieux dans ${gacha.pity.rare - s.pity.rare} tirage(s), Épique ou mieux dans ${gacha.pity.epique - s.pity.epique}.<br>Un doublon donne une étoile (+${percent(gacha.statPerStar)}).</p><table class="rates">${rates}</table>`;
}

function moreView(s: GameState, ui: UiState): string {
  const here = creature(s);
  const foes = Object.entries(s.kills)
    .filter(([type]) => enemies[type])
    .map(([type, n]) => {
      const done = world.bestiary.milestones.filter((m) => n >= m).length;
      const next = world.bestiary.milestones[done];
      const name = type === 'boss' ? 'Boss de zone' : enemies[type].name;
      return `<div class="entry"><img src="${art[`enemy-${type}`]}" alt=""><span>${name}<small>${n} vaincu(s)${next ? ` · palier à ${next}` : ''}</small></span><b>${'★'.repeat(done)}</b></div>`;
    })
    .join('');
  const creatures = world.creatures
    .map((c) => (s.creaturesSeen.includes(c.id) ? `<div class="entry"><span>${c.name}${c.id === here.id ? ' (sous vos pieds)' : ''}<small>${c.rule}</small></span></div>` : '<div class="entry"><span>??? <small>À découvrir au prochain réveil.</small></span></div>'))
    .join('');
  return `<p class="hint">📖 Bestiaire : chaque étoile donne +${percent(world.bestiary.harvestPerStar)} de récolte (total +${percent(bestiaryStars(s) * world.bestiary.harvestPerStar)}).</p>${creatures}${foes}
<p class="hint">💾 La partie est enregistrée automatiquement sur cet appareil.</p>
<div class="row">${button('export', 'Exporter (fichier)')}${button('copy', 'Copier le texte')}</div>
<div class="row">${button('pick', 'Importer un fichier')}${button('paste', 'Importer le texte collé')}</div>
<textarea id="save-text" placeholder="Collez ici une sauvegarde"></textarea>
<p class="hint">${ui.message}</p>
${button('reset', ui.confirmReset ? 'Toucher encore pour tout effacer' : 'Nouvelle partie', { cls: 'wide' })}`;
}

export function panelView(s: GameState, ui: UiState): string {
  // Chaque onglet a son propre conteneur pour ne pas mélanger les éléments entre écrans.
  const views = { chasse: () => huntView(s), village: () => villageView(s, ui), equipe: () => teamView(s, ui), capsules: () => capsuleView(s), plus: () => moreView(s, ui) };
  return `<div data-tab="${ui.tab}">${views[ui.tab]()}</div>`;
}

export function tabsView(s: GameState, ui: UiState): string {
  const tabs: [Tab, string][] = [['chasse', '⚔️<small>Chasse</small>'], ['village', '🏠<small>Village</small>'], ['equipe', '🧑‍🤝‍🧑<small>Équipe</small>'], ['capsules', '☄️<small>Capsules</small>'], ['plus', '📖<small>Plus</small>']];
  return tabs.map(([id, label]) => button('tab', label, { arg: id, cls: `${ui.tab === id ? 'on' : ''}${id === 'capsules' && s.stardust >= summonCost(1) ? ' dot' : ''}` })).join('');
}

/** Fenêtre à afficher par-dessus le jeu, ou chaîne vide. */
export function modalView(s: GameState, ui: UiState): string {
  if (s.awakening) {
    const a = s.awakening;
    const lost = RESOURCE_IDS.map((r) => `${resources[r].icon} ${a.lostResources[r]}`).join('  ');
    const c = creature(s);
    return `<div class="card"><h2>🌌 La bête s’est réveillée !</h2>
<p>Le village a tremblé : ${a.lostLevels} niveau(x) perdus, dont ${a.lostBuildings} bâtiment(s) détruit(s).<br>Ressources emportées : ${lost}</p>
<p>Vos héros sont sains et saufs. Vous repartez sur <b>${c.name}</b>. ${c.rule}</p>
<p>Bonus permanent : <b>récolte +${percent(s.awakenings * balance.awakening.harvestBonus)}</b> · ✨ +${a.stardust}<br>Parasites : +${percent(s.awakenings * balance.awakening.enemyHpBonus)} de vie</p>
${button('close', 'Reconstruire', { cls: 'go' })}</div>`;
  }
  if (s.offline) {
    const o = s.offline;
    return `<div class="card"><h2>🛌 Pendant votre absence</h2><p>${duration(o.seconds)} comptées (8 h au maximum)</p>
<p><b>${gains(o.loot)}  ✨ +${o.stardust}</b><br>Réveil : ${Math.floor(o.gaugeBefore)} % → ${Math.floor(o.gaugeAfter)} %</p>
<p>${o.events.join('<br>')}</p>${button('close', 'Super', { cls: 'go' })}</div>`;
  }
  if (ui.pulls.length) {
    const cards = ui.pulls
      .map((p) => `<div class="pull ${p.rarity}"><img src="${art[`hero-${p.id}`]}" alt=""><b>${heroDef(p.id).name}</b><small>${gacha.rarities[p.rarity].name}</small><small>${{ nouveau: 'Nouveau !', 'étoile': '+1 ★', 'poussière': `✨ +${gacha.refund}` }[p.result]}</small></div>`)
      .join('');
    return `<div class="card"><h2>☄️ Capsules ouvertes</h2><div class="pulls">${cards}</div>${button('close', 'Continuer', { cls: 'go' })}</div>`;
  }
  return '';
}
