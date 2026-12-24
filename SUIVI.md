# Suivi du Dormeur

## Fait
- Phase 1 (idées 1 à 16) et phase 2 (idées 17 à 31).
- Thème féerique (demande du 24/12) : 24 fées, invocation par un grain de poussière dans les poils,
  10 mobs, 5 zones, arbre des talents, objectifs, village de gestion (16 cases, déplacer, démolir,
  niveaux 1 à 10, production), dessins définitifs (`src/assets/v2/`), musiques et sons (`src/audio/`).
- Les sauvegardes précédentes sont reprises.
- Combats ×2 après le premier réveil ; jeu installable depuis le navigateur, jouable sans réseau ;
  message « Mise à jour disponible » avec bouton Redémarrer après chaque publication.
- Effets visuels des sorts (`src/assets/fx/`, sources CC0 listées dans CREDITS.md).
- En ligne sur https://mycslelaphein.github.io/Le-Dormeur/

## En cours
- Essai par Mycs sur téléphone.

## À faire
- Ajuster l'équilibrage après l'essai.
- Reste de la phase 3 : tutoriel, version PC, rythme (idées 34 à 36).
- Phase 4 (en ligne) seulement sur demande.

## Décisions
- PixiJS pour le rendu (léger, la simulation reste à part) ; menus en HTML.
- 4 héros au départ, 5e et 6e débloqués par la caserne (niveaux 2 et 4).
- Au réveil : niveaux de bâtiments et ressources divisés par deux, héros et cases gardés.
- Les chasses se relancent à la main. La zone suivante s'ouvre après le boss, au choix.
- Une absence de plus d'une minute (page fermée ou en arrière-plan) donne les gains hors ligne.
- Invocation : poussière d'étoiles gagnée en jeu (boss 30, rêve 150, réveil 150, absence 20/h). Aucun argent réel.
- Garanties : Rare ou mieux en 10 tirages, Épique ou mieux en 30.
- Greffes : 2 sans risque, la 3e rend le héros incontrôlable. La 1re victoire contre un boss en donne une.
- Rêve disponible toutes les 5 chasses ; nuit de rêve 2 min toutes les 10 min de jeu.
- Publication à chaque mise à jour de `main` (branche créée à la demande de Mycs).
- Talents : 1 point toutes les 8 chasses, 1 au premier boss de chaque zone, 2 par réveil, plus les objectifs.
- Démolir rend la moitié des ressources dépensées ; déplacer est gratuit.
- Bâtiments débloqués au fil du jeu : forge, caserne, infirmerie au départ ; mine, atelier, verger après 3, 5, 8 chasses ;
  berceuse à 50 % de réveil ; lanterne et fontaine aux zones 2 et 3 ; observatoire après le premier réveil.
  Un bâtiment posé ou débloqué le reste.
- Audit du 24/12 (`tools/audit.test.ts`) : la jauge redescend désormais de 1 toutes les 100 s (au lieu de 10 s),
  et de 4 par heure d'absence en prudent (au lieu de 20). Puis, avec l'accord de Mycs :
  3 victoires sur le boss pour ouvrir une zone, 12 poussières par boss, berceuse toutes les 3 min, jauge +2 / +4 / +8.
