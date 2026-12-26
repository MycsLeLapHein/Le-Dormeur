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

## 25/12 : difficulté et progression (réglages dans `src/data/curve.json`)
- Zones sans fin : les 5 paysages reviennent (II, III…), ennemis et butin montent selon une courbe.
- Ajustement automatique : 2 défaites de suite −8 % (au plus −24 %), 3 victoires faciles +5 % (au plus +15 %, butin augmenté).
- Puissance d'équipe et puissance conseillée affichées sur l'écran de chasse.
- Soin et bouclier suivent niveau, étoiles et réveils, comme les attaques.
- Réveil : fées +10 % définitifs, ennemis +8 % de vie (au lieu de 20 %), 60 % des zones ouvertes conservées.
- Bâtiments jusqu'au niveau 25 (prix adoucis après 10).
- Simulation 8 h (prudent/normal) : zone 10 vers 45 min, 20 vers 2 h 30, 30 vers 6 h.
- À voir : vrais objets d'équipement (non faits).
- À chaque mise en ligne : ajouter la version et les correctifs en tête de `src/data/changelog.json` (affichés dans « Plus »).

## 26/12 (0.9.0)
- Un seul bâtiment par type ; niveau max 100, plafond 10 + 5 toutes les 4 zones ; prix ×1,12 par niveau après 10.
- Chasse : 10 monstres puis le boss, fin dès que tout est vaincu (limite cachée 60 s). Le réveil annoncé par chasse reste compté entier.
- Réveil : 80 % des zones conservées.

## 26/12 (0.10.0)
- Berceuse : de 8 vers 30 au plus (+ talent). Infirmerie : soins ×5 au plus.
- Production des mines, atelier et verger × racine du butin de la plus haute zone ouverte.
- Puissance conseillée × racine (créature × réveils).

## 26/12 (0.11.0)
- Arbre : 40 talents (Combat, Récolte, Sommeil, Fées, Village) ; les deux derniers de chaque branche s'excluent (1 rang). Validé par Mycs ; fées et mobs en plus : pas encore.
- 0.12.0 : toucher une ressource ou la jauge ouvre une fiche (à quoi elle sert, comment l’obtenir).

## 26/12 (0.13.0)
- Chasse en continu (pause 6 s, repos sous 60 % de vie, recul d'une zone après 2 défaites, retour après 5 victoires). Rêve à toucher à la main ; arrêt automatique au réveil.
- Réveil (inchangé : pertes et gains) ; les ennemis prennent le même +10 % (vie et dégâts) que les fées par réveil. Berceuse : −15 % d’effet à chaque chant (au moins 25 %), remis à zéro au réveil.
- Jauge : Prudent 1,5, Normal 3, Goinfre 6 par chasse ; la chasse en continu s’arrête avant un groupe qui réveillerait la bête (réveil inchangé ; choix en attente auprès de Mycs) ; −1 par amélioration de bâtiment.
- Berceuse : attente 90 s (vers 60 s avec niveaux), calme 6 à 20.
- Ennemis = courbe de zone × (puissance équipe / puissance Prudent de la zone)^0,85 si > 1 ; la puissance compte tous les bonus de combat. Butin suit. 1 groupe sur 5 : +15 %, butin ×1,5.
- « Rechercher une mise à jour » dans « Plus ».

## 26/12 (0.14.0)
- Paliers tous les 25 niveaux (buildings.json, `milestone`) : production ×2, autres effets +20 %. Les ennemis suivent via la puissance d'équipe.

## 26/12 (0.14.1) : trop dur (retour de Mycs)
- Mesuré : équipe en retard sur sa zone, 30 à 90 % de défaites ; après réglage, 1 à 19 %.
- Zones 1+0,24n+0,014n² ; suivi des ennemis 0,6 ; groupe coriace +8 % ; aide jusqu’à −30 %, durcissement +5 % au plus.
- Rêves (la « pieuvre » = Méduse fiévreuse) : boss à 80 %, force Prudent, régénération 0,4 %/s. Avant : 0 à 65 % de victoires ; après : 45 à 100 %.
- Fées pas montées (retour de Mycs) : sous la puissance de la zone, les ennemis baissent aussi (puissance^0,7, au moins 55 %).
