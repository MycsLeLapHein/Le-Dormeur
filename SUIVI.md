# Suivi du Dormeur

## Fait
Phase 1, idées 1 à 16 de la liste (prototype jouable).
- Chasse automatique (40 s), 3 zones avec boss, 4 rôles, sorts automatiques.
- 3 ressources, 3 niveaux d'avidité, jauge de réveil, signes à 50 / 75 / 90 %.
- Grand réveil, forge, caserne, infirmerie, 8 cases, écran mobile vertical.
- Sauvegarde automatique, export et import.
- Tests de la simulation, publication automatique sur GitHub Pages.

## En cours
- En ligne sur https://mycslelaphein.github.io/Le-Dormeur/
- Essai de Mycs sur téléphone (critère : en 5 minutes, comprendre sans explication et hésiter à monter l'avidité).

## À faire
- Ajuster l'équilibrage après l'essai.
- Phase 2 (idées 17 à 31) : seulement après l'accord de Mycs.
- Phase 3 (habillage, sons, tutoriel, PC), puis phase 4 (en ligne) seulement sur demande.

## Décisions
- PixiJS pour le rendu (léger, la simulation reste à part) ; menus en HTML.
- 4 héros au départ, 5e et 6e débloqués par la caserne (niveaux 2 et 4).
- Au réveil : niveaux de bâtiments et ressources divisés par deux, héros et cases gardés.
- Les chasses se relancent à la main. La zone suivante s'ouvre après le boss, au choix.
- Le jeu est en pause quand la page est en arrière-plan (les gains hors ligne sont en phase 2).
- Publication à chaque mise à jour de `main` (branche créée à la demande de Mycs).
