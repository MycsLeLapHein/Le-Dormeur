// Les écrans du panneau du bas et les fenêtres, en HTML. Aucune règle de jeu ici.
import changelog from '../data/changelog.json';
import { balance, curve, buildings, enemies, gacha, greeds, heroDef, heroes, maxBuildingLevel, milestone, talents, traits, world, zoneInfo, BUILDING_IDS, GRAFT_IDS, RARITY_IDS, RESOURCE_IDS, resources } from '../sim/data';
import {
  bestiaryStars, bondKey, priceOf, levelCap, buildingLevels, canPay, canSing, creature, dominantBuilding, dreamReady, harvesterBonus, heroLevel,
  heroStats, huntsBeforeDream, huntsBeforeWake, instantHealCost, isNight, lootMultiplier, lullabyCalm, nightChangeIn, overloaded,
  readyHeroes, summonCost, teamCount, teamSize, tileCost, type Pull,
  enemyPowerOf, toughGroup, assist, resting, buildingTotal, canLearn, challenge, teamPower, wakesSoon, milestones, groupsBeforeWake, fastUnlocked, isAvailable, demolishGain, harvestBonus, openQuests, questProgress,
} from '../sim/game';
import type { QuestDef } from '../sim/data';
import { sound } from '../sound';
import { installState } from '../install';
import type { BuildingType, GameState, GraftType, Greed, OwnedHero, Resources } from '../sim/types';
import { art, buildingArt } from '../render/art';

export type Tab = 'chasse' | 'village' | 'equipe' | 'talents' | 'capsules' | 'plus';
export interface UiState {
  tab: Tab;
  tile: number;
  hero: string;
  pulls: Pull[];
  confirmReset: boolean;
  /** Case dont le bâtiment attend une destination. */
  moving: number | null;
  confirmDemolish: boolean;
  /** Résultat de la dernière recherche de mise à jour. */
  update: string;
  message: string;
  /** Ressource dont la fiche est ouverte. */
  info: string;
}

const fx = import.meta.glob('../assets/fx/invocation.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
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
  const icon = (name: string) => `<img src="${art[`icon-${name}`]}" alt="">`;
  const cell = (id: string, img: string, value: number, name: string) => button('info', `${icon(img)} ${value}<small>${name}</small>`, { arg: id });
  const cells = RESOURCE_IDS.map((r) => cell(r, r, Math.floor(s.resources[r]), resources[r].name)).join('');
  const rare = cell('poussiere', 'poussiere', s.stardust, 'Poussière') + cell('perle', 'perle', s.pearls, 'Perles');
  const { shiver, quake, eye, max } = balance.gauge;
  const marks = [shiver, quake, eye].map((m) => `<b style="left:${(m / max) * 100}%"></b>`).join('');
  return `<div class="res">${cells}${rare}</div><button class="gauge" data-act="info" data-arg="reveil"><i style="width:${s.gauge}%"></i>${marks}<em>Réveil ${Math.floor(s.gauge)} %</em></button>`;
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
  if (s.hunt) return s.auto ? 'La chasse continue toute seule. Arrêtez-la pour changer d’équipe.' : 'Vos fées se battent seules. La jauge monte tant que le combat dure.';
  if (readyHeroes(s).length === 0) return 'Votre équipe est blessée : attendez, soignez-la ou changez de fées (onglet Fées).';
  if (dreamReady(s)) return 'La bête rêve ! Affrontez son rêve pour des récompenses rares.';
  if (s.stardust >= summonCost(s, 1)) return 'Vous avez de la poussière d’étoiles : semez un grain (onglet Invoquer).';
  const canBuild = s.tiles.some(
    (t) => t.unlocked && (t.building ? t.building.level < levelCap(s) && canPay(s, priceOf(s, t.building.type, t.building.level)) : (['forge', 'infirmerie'] as const).some((type) => buildingLevels(s, type) === 0 && canPay(s, priceOf(s, type, 0)))),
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
    defaite: '💫 Fées assommées (moitié du butin)',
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
      return button('greed', `${name}<small>récolte ×${mult}</small><small>réveil +${(gauge * creature(s).gauge).toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</small>`, { arg: g, cls: `greed${on}`, disabled: !!hunt && !s.auto });
    })
    .join('');
  const zoneIndex = hunt ? hunt.zone : s.zone;
  const zone = zoneInfo(zoneIndex);
  const greed = hunt ? hunt.greed : s.greed;
  const level = challenge(s, zoneIndex, greed);
  const tune = assist(s) === 1 ? '' : ` · difficulté ${assist(s) > 1 ? '+' : '−'}${Math.round(Math.abs(assist(s) - 1) * 100)} %`;
  const meter = `<p class="hint power">⚔️ Puissance ${teamPower(s)} · ennemis ${enemyPowerOf(s, zoneIndex, greed)} <b class="${level}">${level}</b>${tune}</p>`;
  const zoneRow = `<div class="row zone">${button('zone', '◀', { arg: '-1', disabled: !!hunt || s.zone === 0 })}<div>${zone.name}<small>Boss : ${zone.boss}${zoneIndex === s.zoneMax ? ` · vaincu ${s.zoneWins ?? 0}/${balance.hunt.bossWinsPerZone} pour ouvrir la suite` : ''}</small></div>${button('zone', '▶', { arg: '1', disabled: !!hunt || s.zone >= s.zoneMax })}</div>`;
  let go: string;
  if (s.auto) {
    const left = hunt ? Math.max(0, balance.hunt.wave - (hunt.spawned ?? 0)) + hunt.enemies.length + (hunt.bossSpawned ? 0 : 1) : 0;
    const status = hunt ? (hunt.dream ? 'combat de rêve' : `${toughGroup(s) && !hunt.dream ? 'groupe coriace · ' : ''}${left} à vaincre`) : resting(s) ? 'les fées se reposent' : 'prochain groupe dans un instant';
    const loot = hunt ? RESOURCE_IDS.map((r) => `${resources[r].icon} ${Math.round(hunt.loot[r])}`).join('  ') : '';
    const warn = s.gauge >= balance.gauge.shiver ? `<small>⏰ réveil dans ${groupsBeforeWake(s)} groupe(s)</small>` : '';
    go = button('stop', `⏹ Arrêter la chasse<small>${status} ${loot}</small>${warn}`, { cls: 'go' });
  } else if (hunt) {
    const boss = hunt.enemies.find((e) => e.type === 'boss' || e.type.startsWith('reve-'));
    const bossName = boss ? ` · ${boss.type === 'boss' ? zoneInfo(hunt.zone).boss : enemies[boss.type].name} !` : '';
    const loot = RESOURCE_IDS.map((r) => `${resources[r].icon} ${Math.round(hunt.loot[r])}`).join('  ');
    go = button('', `${hunt.dream ? 'Combat de rêve' : `Chasse en cours · ${Math.max(0, balance.hunt.wave - (hunt.spawned ?? 0)) + hunt.enemies.length + (hunt.bossSpawned ? 0 : 1)} à vaincre`}${bossName}<small>${loot}</small>`, { cls: 'go', disabled: true });
  } else {
    go = button('hunt', `Partir à la chasse<small>${wakesSoon(s) ? '⚠️ la bête se réveillera pendant ce groupe' : 'en continu'}</small>`, { cls: 'go', disabled: readyHeroes(s).length === 0 });
  }
  let extras = '';
  if ((!hunt || s.auto) && dreamReady(s)) {
    const type = dominantBuilding(s)!;
    extras += button('dream', `${s.dreamQueued ? '✓ Rêve prévu après ce groupe' : '🌠 Affronter le rêve'} : ${enemies[`reve-${type}`].name}<small>${enemies[`reve-${type}`].desc} · né de votre ${buildings[type].name.toLowerCase()}</small>`, { cls: 'wide dream', disabled: readyHeroes(s).length === 0 });
  } else if (!hunt && dominantBuilding(s)) {
    extras += `<p class="hint">🌠 La bête rêvera dans ${huntsBeforeDream(s)} chasse(s).</p>`;
  }
  if (lullabyCalm(s) > 0) {
    const wait = s.lullabyCooldown > 0 ? ` (${Math.ceil(s.lullabyCooldown)} s)` : '';
    extras += button('sing', `🎵 Berceuse : réveil −${lullabyCalm(s)}${wait}<small>${resources.seve.icon} ${world.lullaby.seve}</small>`, { cls: 'wide', disabled: !canSing(s) });
  }
  const next = openQuests(s)[0];
  const speed = fastUnlocked(s)
    ? button('fast', s.fast ? '⏩ ×2' : '▶ ×1', { cls: `speed${s.fast ? ' on' : ''}` })
    : button('', '🔒 ×2<small>1er réveil</small>', { cls: 'speed', disabled: true });
  return `<p class="hint">${hint(s)}</p><div class="row">${buttons}</div><div class="row go-row">${go}${speed}</div>${meter}${reportView(s)}${next ? questRow(s, next) : ''}${extras}${zoneRow}${forecast(s)}`;
}

function villageView(s: GameState, ui: UiState): string {
  const tile = s.tiles[ui.tile];
  const production = RESOURCE_IDS.map((r) => ({ r, n: buildingTotal(s, (t) => buildings[t].produces?.[r] ?? 0) * harvestBonus(s) })).filter((p) => p.n > 0);
  const dust = buildingTotal(s, (t) => buildings[t].stardustPerHour ?? 0);
  const made = [...production.map((p) => `${resources[p.r].icon} ${p.n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}/min`), ...(dust ? [`✨ ${dust}/h`] : [])].join('  ');
  const head = `<p class="hint">${ui.moving !== null ? 'Touchez la case d’arrivée.' : 'Touchez une case. Glissez un bâtiment pour le déplacer.'}${made ? `<br>Production : ${made}` : ''}</p>`;
  if (!tile.unlocked) {
    const cost = tileCost(s);
    return head + button('unlock', `Démêler ce coin de pelage<small>${price(cost)}</small>`, { cls: 'wide', disabled: !canPay(s, cost) });
  }
  if (!tile.building) {
    // Les bâtiments disponibles d'abord, puis ceux à débloquer avec leur condition.
    const choices = BUILDING_IDS.filter((type) => buildingLevels(s, type) === 0).sort((a, b) => Number(isAvailable(s, b)) - Number(isAvailable(s, a))).map((type) => {
      if (!isAvailable(s, type)) {
        return button('', `<img src="${art[buildingArt(type, 1)]}" alt=""><span>🔒 ${buildings[type].name}<small>Se débloque ${buildings[type].unlock!.text}</small></span>`, { cls: 'card-build', disabled: true });
      }
      const cost = priceOf(s, type, 0);
      return button('build', `<img src="${art[buildingArt(type, 1)]}" alt=""><span>${buildings[type].name}<small>${buildings[type].effect}</small><small>${price(cost)}</small></span>`, { arg: type, cls: 'card-build', disabled: !canPay(s, cost) });
    }).join('');
    return head + (choices || '<p class="hint">Tous les bâtiments sont construits : améliorez-les.</p>');
  }
  const { type, level } = tile.building;
  const def = buildings[type];
  const cost = priceOf(s, type, level);
  const upgrade =
    level >= levelCap(s)
      ? button('', levelCap(s) < maxBuildingLevel ? 'Niveau maximum pour le moment<small>Ouvrez de nouvelles zones pour monter plus haut</small>' : 'Niveau maximum atteint', { cls: 'wide', disabled: true })
      : button('build', `Améliorer au niveau ${level + 1} — ${price(cost)}<small>${def.effect} de plus</small>`, { arg: type, cls: 'wide', disabled: !canPay(s, cost) });
  const move = button('moving', ui.moving !== null ? 'Annuler' : '✋ Déplacer');
  const remove = button('demolish', ui.confirmDemolish ? `Confirmer<small>rend ${price(demolishGain(s, ui.tile))}</small>` : '🧹 Démolir');
  return `${head}<div class="entry"><img src="${art[buildingArt(type, level)]}" alt=""><span>${def.name} <b>niv. ${level}</b><small>${def.effect} par niveau</small><small>${milestoneText(def, level)}</small></span></div>${upgrade}<div class="row">${move}${remove}</div>`;
}

function milestoneText(def: (typeof buildings)[BuildingType], level: number): string {
  const bonus = def.produces || def.stardustPerHour ? `production ×${milestone.production}` : `effet +${percent(milestone.effect)}`;
  const reached = milestones(level);
  const next = (reached + 1) * milestone.every;
  const done = reached ? `⭐ ${reached} palier(s) atteint(s). ` : '';
  return next > maxBuildingLevel ? done : `${done}Palier au niveau ${next} : ${bonus}`;
}

function talentView(s: GameState): string {
  const branches = talents.branches
    .map((b) => {
      const nodes = b.nodes
        .map((n) => {
          const rank = s.talents[n.id] ?? 0;
          const locked = n.requires && !(s.talents[n.requires] ?? 0);
          return button('learn', `${locked ? '🔒 ' : ''}${n.name}<small>${n.effect}</small>${n.excludes ? '<small>au choix</small>' : ''}<b>${'●'.repeat(rank)}${'○'.repeat((n.maxRank ?? talents.maxRank) - rank)}</b>`, { arg: n.id, cls: `node${rank ? ' on' : ''}`, disabled: !canLearn(s, n) });
        })
        .join('');
      return `<div class="branch"><h3>${b.name}</h3>${nodes}</div>`;
    })
    .join('');
  return `<p class="hint">🌳 Points de talent : <b>${s.talentPoints}</b>. Un point toutes les ${talents.huntsPerPoint} chasses, au premier boss de chaque zone, aux réveils et par les objectifs.</p><div class="branches">${branches}</div>${button('respec', 'Reprendre tous les points', { cls: 'wide', disabled: !!s.hunt || Object.keys(s.talents).length === 0 })}`;
}

function questRow(s: GameState, q: QuestDef): string {
  const n = questProgress(s, q);
  const reward = [price(q.reward), q.reward.stardust ? `✨ ${q.reward.stardust}` : '', q.reward.talent ? `🌳 ${q.reward.talent}` : ''].filter(Boolean).join('  ');
  const done = n >= q.goal;
  return button('claim', `${done ? '🎁 ' : '🎯 '}${q.text} (${n}/${q.goal})<small>${done ? 'Toucher pour recevoir : ' : 'Récompense : '}${reward}</small>`, { arg: q.id, cls: `wide quest${done ? ' done' : ''}`, disabled: !done });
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
${slots ? `<div class="row wrap">${slots}</div>` : ''}<p class="hint">Greffes : ${h.grafts.length}/${traits.overload.stable} sans risque. ${overloaded(h.grafts) ? '⚠️ Surcharge : incontrôlable au combat !' : 'La 3e rend la fée incontrôlable.'}</p><div class="row">${add}</div></div>`;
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
  return `<p class="hint">Équipe ${teamCount(s)}/${teamSize(s)} · touchez une fée pour ses greffes.</p>${heal}${list}<p class="hint">Fabriquer une greffe avec des perles de rêve :</p><div class="row">${craft}</div>`;
}

function capsuleView(s: GameState): string {
  const rates = RARITY_IDS.map((r) => {
    const names = heroes.filter((h) => h.gacha && h.rarity === r).map((h) => h.name).join(', ');
    return `<tr><th class="${r}">${gacha.rarities[r].name}</th><td>${percent(gacha.rarities[r].rate)}</td><td>${names}</td></tr>`;
  }).join('');
  const one = button('summon', `Semer 1 grain<small>✨ ${summonCost(s, 1)}</small>`, { arg: '1', disabled: s.stardust < summonCost(s, 1) });
  const ten = button('summon', `Semer 10 grains<small>✨ ${summonCost(s, 10)}</small>`, { arg: '10', disabled: s.stardust < summonCost(s, 10) });
  return `<p class="hint">✨ Semez un grain de poussière d’étoiles dans les poils de la bête : une fée en éclot. La poussière se gagne en jouant. Aucun argent réel.</p><div class="row">${one}${ten}</div>
<p class="hint">Garanti : Rare ou mieux dans ${gacha.pity.rare - s.pity.rare} tirage(s), Épique ou mieux dans ${gacha.pity.epique - s.pity.epique}.<br>Un doublon donne une étoile (+${percent(gacha.statPerStar)}).</p><table class="rates">${rates}</table>`;
}

function versionView(): string {
  const entry = (v: (typeof changelog)[number]) =>
    `<p class="hint"><b>Version ${v.version}</b> · ${v.date}</p><ul class="hint changes">${v.changes.map((c) => `<li>${c}</li>`).join('')}</ul>`;
  const [latest, ...older] = changelog;
  return `${entry(latest)}<details><summary class="hint">Versions précédentes</summary>${older.map(entry).join('')}</details>`;
}

function moreView(s: GameState, ui: UiState): string {
  const here = creature(s);
  const foes = Object.entries(s.kills)
    .filter(([type]) => enemies[type])
    .map(([type, n]) => {
      const done = world.bestiary.milestones.filter((m) => n >= m).length;
      const next = world.bestiary.milestones[done];
      const name = enemies[type].name;
      return `<div class="entry"><img src="${art[type === 'boss' ? 'enemy-boss-1' : `enemy-${type}`]}" alt=""><span>${name}<small>${n} vaincu(s)${next ? ` · palier à ${next}` : ''}</small></span><b>${'★'.repeat(done)}</b></div>`;
    })
    .join('');
  const creatures = world.creatures
    .map((c) => (s.creaturesSeen.includes(c.id) ? `<div class="entry"><span>${c.name}${c.id === here.id ? ' (sous vos pieds)' : ''}<small>${c.rule}</small></span></div>` : '<div class="entry"><span>??? <small>À découvrir au prochain réveil.</small></span></div>'))
    .join('');
  const goals = openQuests(s).map((q) => questRow(s, q)).join('');
  const mute = sound.available ? button('mute', sound.isMuted() ? '🔇 Son coupé' : '🔊 Son activé', { cls: 'wide' }) : '';
  const installed = installState();
  const install =
    installed === 'prompt'
      ? button('install', '📲 Installer le jeu', { cls: 'go' }) + '<div class="gap"></div>'
      : installed === 'manual'
        ? '<p class="hint">📲 Pour installer : menu du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil » (sur iPhone : bouton Partager). Sur iPhone, exportez d’abord votre partie.</p>'
        : '';
  return `${install}${mute}<p class="hint">🎯 Objectifs (${s.claimed.length} accomplis)</p>${goals}<p class="hint">📖 Bestiaire : chaque étoile donne +${percent(world.bestiary.harvestPerStar)} de récolte (total +${percent(bestiaryStars(s) * world.bestiary.harvestPerStar)}).</p>${creatures}${foes}
<p class="hint">💾 La partie est enregistrée automatiquement sur cet appareil.</p>
<div class="row">${button('export', 'Exporter (fichier)')}${button('copy', 'Copier le texte')}</div>
<div class="row">${button('pick', 'Importer un fichier')}${button('paste', 'Importer le texte collé')}</div>
<textarea id="save-text" placeholder="Collez ici une sauvegarde"></textarea>
<p class="hint">${ui.message}</p>
${button('check', '🔄 Rechercher une mise à jour', { cls: 'wide' })}
<p class="hint">${ui.update}</p>
${button('reset', ui.confirmReset ? 'Toucher encore pour tout effacer' : 'Nouvelle partie', { cls: 'wide' })}
${versionView()}`;
}

export function panelView(s: GameState, ui: UiState): string {
  // Chaque onglet a son propre conteneur pour ne pas mélanger les éléments entre écrans.
  const views = { chasse: () => huntView(s), village: () => villageView(s, ui), equipe: () => teamView(s, ui), talents: () => talentView(s), capsules: () => capsuleView(s), plus: () => moreView(s, ui) };
  return `<div data-tab="${ui.tab}">${views[ui.tab]()}</div>`;
}

export function tabsView(s: GameState, ui: UiState): string {
  const tabs: [Tab, string][] = [['chasse', '⚔️<small>Chasse</small>'], ['village', '🏠<small>Village</small>'], ['equipe', '🧚<small>Fées</small>'], ['talents', '🌳<small>Talents</small>'], ['capsules', '✨<small>Invoquer</small>'], ['plus', '📖<small>Plus</small>']];
  return tabs.map(([id, label]) => button('tab', label, { arg: id, cls: `${ui.tab === id ? 'on' : ''}${(id === 'capsules' && s.stardust >= summonCost(s, 1)) || (id === 'talents' && s.talentPoints > 0) ? ' dot' : ''}` })).join('');
}

/** La fiche d'une ressource : à quoi elle sert et comment l'obtenir. */
function infoCard(id: string): string {
  const res = RESOURCE_IDS.find((r) => r === id);
  let name: string;
  let use: string;
  let ways: string[];
  if (res) {
    name = resources[res].name;
    const built = BUILDING_IDS.filter((b) => buildings[b].cost[res]).map((b) => buildings[b].name);
    const extra = { cristaux: ' Démêler de nouvelles cases du village.', ecailles: '', seve: ' Soigner tout de suite les fées et chanter la berceuse.' }[res];
    use = `Construire et améliorer : ${built.join(', ')}.${extra}`;
    const foes = Object.entries(enemies).filter(([id, e]) => e.loot[res] && !id.startsWith('reve-')).map(([, e]) => e);
    const producers = BUILDING_IDS.filter((b) => buildings[b].produces?.[res]).map((b) => buildings[b].name);
    ways = [`Chasses : ${foes.map((e) => e.name).join(', ')}`, `Le bâtiment ${producers.join(', ')}`, 'Les rêves, les objectifs et le temps passé hors du jeu'];
  } else if (id === 'poussiere') {
    name = 'Poussière d’étoiles';
    use = 'Semer des grains pour faire venir de nouvelles fées (onglet Invoquer).';
    ways = ['Battre les boss (le double la nuit)', 'Dissiper un rêve', 'Chaque grand réveil', 'Le bâtiment Fontaine féerique', 'Les objectifs et le temps passé hors du jeu', 'Une fée déjà à 5 étoiles qui revient'];
  } else if (id === 'perle') {
    name = 'Perles';
    use = `Fabriquer une greffe (${traits.graftPearls} perles) pour renforcer une fée (onglet Fées).`;
    ways = ['Battre un boss pendant la nuit de rêve', 'Dissiper un rêve', 'Le talent Perlières'];
  } else {
    name = 'Jauge de réveil';
    use = 'À 100 %, la bête se réveille : une partie du village et des ressources est perdue, mais vos fées deviennent plus fortes.';
    ways = ['Elle monte à chaque chasse (davantage en Normal et en Goinfre)', 'Elle redescend doucement au repos', 'La berceuse la fait baisser'];
  }
  const title = id === 'reveil' ? 'Comment elle bouge' : 'Comment l’obtenir';
  return `<div class="card info"><h2>${name}</h2><p>${use}</p><p><b>${title}</b></p><ul>${ways.map((w) => `<li>${w}</li>`).join('')}</ul>${button('close', 'Compris', { cls: 'go' })}</div>`;
}

/** Fenêtre à afficher par-dessus le jeu, ou chaîne vide. */
export function modalView(s: GameState, ui: UiState): string {
  if (s.awakening) {
    const a = s.awakening;
    const lost = RESOURCE_IDS.map((r) => `${resources[r].icon} ${a.lostResources[r]}`).join('  ');
    const c = creature(s);
    return `<div class="card"><h2>🌌 La bête s’est réveillée !</h2>
<p>Le village a tremblé : ${a.lostLevels} niveau(x) perdus, dont ${a.lostBuildings} bâtiment(s) détruit(s).<br>Ressources emportées : ${lost}</p>
<p>Vos fées sont saines et sauves. Vous repartez sur <b>${c.name}</b>. ${c.rule}</p>
<p>Bonus permanent : <b>récolte +${percent(s.awakenings * balance.awakening.harvestBonus)}</b> · ✨ +${a.stardust}<br>Parasites : +${percent(s.awakenings * curve.awakeningHeroBonus)} de force, comme vos fées</p>
${button('close', 'Reconstruire', { cls: 'go' })}</div>`;
  }
  if (s.offline) {
    const o = s.offline;
    return `<div class="card"><h2>🛌 Pendant votre absence</h2><p>${duration(o.seconds)} comptées (8 h au maximum)</p>
<p><b>${gains(o.loot)}  ✨ +${o.stardust}</b><br>Réveil : ${Math.floor(o.gaugeBefore)} % → ${Math.floor(o.gaugeAfter)} %</p>
<p>${o.events.join('<br>')}</p>${button('close', 'Super', { cls: 'go' })}</div>`;
  }
  if (ui.pulls.length) {
    const best = [...RARITY_IDS].reverse().find((r) => ui.pulls.some((p) => p.rarity === r))!;
    const star = ui.pulls.find((p) => p.rarity === best)!;
    const cards = ui.pulls
      .map((p, i) => `<div class="pull" style="background-image:url('${art[`frame-${p.rarity}`]}');animation-delay:${1.9 + i * 0.1}s"><img src="${art[`hero-${p.id}`]}" alt=""><b class="${p.rarity}">${heroDef(p.id).name}</b><small>${gacha.rarities[p.rarity].name}</small><small>${{ nouveau: 'Nouvelle !', 'étoile': '+1 ★', 'poussière': `✨ +${gacha.refund}` }[p.result]}</small></div>`)
      .join('');
    const layer = (cls: string, name: string) => `<img class="${cls}" src="${art[name]}" alt="">`;
    // Le grain tombe dans le nid de poils, puis la fée la plus rare en sort.
    const stage = [
      layer('nest', 'summon-nest-back'),
      layer('burst', `summon-burst-${best}`),
      layer('fairy', `hero-${star.id}`),
      layer('nest', 'summon-nest-front'),
      layer('trail', `summon-trail-${best}`),
      layer('speck', `summon-dust-${best}`),
      layer('puff', 'summon-puff'),
      `<i class="appear" style="background-image:url('${fx['../assets/fx/invocation.webp']}')"></i>`,
    ].join('');
    return `<div class="card summon" style="background-image:url('${art['village-fond']}')"><div class="sky">${stage}</div><div class="pulls">${cards}</div>${button('close', 'Continuer', { cls: 'go' })}</div>`;
  }
  if (ui.info) return infoCard(ui.info);
  return '';
}
