# Dessins du Dormeur (v2)

Tous originaux, en SVG, générés par `node scripts/generate-assets.mjs` (modifier les scripts `scripts/assets-*.mjs`, pas les SVG).
Une image importée (`scripts/importer-images.py`, `.webp`) remplace le SVG du même nom ; le générateur la laisse en place.
Tailles = `viewBox` logique. Noms et ancrages du contrat avec le code du jeu.

| Fichiers | Taille | Ancrage et usage |
|---|---|---|
| `hero-<id>` (24 fées) | 64×78 | pieds en bas au centre |
| `enemy-<id>` (10 mobs) | 64×64 | en bas au centre, regardent vers la gauche |
| `enemy-boss-1..5`, `enemy-reve-<bâtiment>` | ratio 1:1, à afficher en 96×96 | en bas au centre |
| `building-<id>-<1..3>` (10 bâtiments) | 96×96 | base à 93 % de la hauteur |
| `beast`, `beast-tortue`, `beast-dragon` | 400×300 | bas au centre ; yeux à 75 % de la hauteur |
| `eyes-closed`, `eyes-half`, `eyes-open` | 180×50 | centre |
| `village-fond`, `village-poils` (+ `-tortue`, `-dragon`) | 390×420 | fond, puis touffes par-dessus les bâtiments |
| `slot-libre`, `slot-ferme`, `slot-selected`, `slot-valid`, `slot-invalid` | 80×50 | centre de l'emplacement ; les 3 derniers servent au déplacement |
| `fur-tuft` (112×40), `fur-wisp` (48×40), + variantes | | ancrage bas, devant un bâtiment pour l'enfoncer dans les poils |
| `grain` | 64×64 | grain blanc doré de l'invocation |
| `summon-dust-<rareté>` | 64×64 | grain teinté selon la rareté |
| `summon-trail-<rareté>` | 48×200 | traînée, ancrage bas sur le grain |
| `summon-burst-<rareté>` | 200×200 | éclat, centre |
| `summon-nest-back`, `summon-nest-front` | 240×120 | nid de poils : arrière, fée, avant (même position) |
| `summon-puff` | 160×100 | poils soulevés à l'impact, ancrage bas |
| `frame-<rareté>` | 96×120 | cadre de carte de fée |
| `icon-<nom>` | 48×48 | ressources et actions de gestion |

Raretés : `commun`, `rare`, `epique`, `legendaire`.

## Invocation conseillée (environ 2 s)
1. `village-fond`, `summon-nest-back` et `summon-nest-front` au centre.
2. Le grain tombe avec sa traînée (0 à 0,9 s, accélération).
3. Impact : `summon-puff` grandit et s'efface, `summon-burst` tourne lentement.
4. La fée monte du nid (entre l'arrière et l'avant), avec un petit rebond.
