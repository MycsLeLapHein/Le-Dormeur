# Le Dormeur (titre provisoire)

Jeu idle / gacha / RPG sur navigateur : un village vit sur le dos d'une bête cosmique endormie.

Jouer : https://mycslelaphein.github.io/Le-Dormeur/

```bash
npm install
npm run dev     # jouer en local
npm test        # tester la simulation
npm run build   # version à publier (dossier dist/)
```

| Dossier | Contenu |
|---|---|
| `src/sim/` | Règles du jeu, sans affichage, testées dans `tests/` |
| `src/data/` | Équilibrage en JSON : héros, capsules, greffes, ennemis, bâtiments, créatures, absence |
| `src/render/` | Affichage PixiJS |
| `src/ui/` | Menus en HTML |
| `src/assets/` | Dessins SVG provisoires : remplacer un fichier du même nom suffit |

Suivi du projet : [SUIVI.md](SUIVI.md).
