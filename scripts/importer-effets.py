"""Assemble les effets de sorts (CC0, voir src/assets/fx/CREDITS.md) en bandes horizontales.
Usage : python3 scripts/importer-effets.py <dossier des .zip décompressés>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'src/assets/fx'
CASE = 192

def serie(motif, debut, fin, largeur=2):
    return [motif.format(str(i).zfill(largeur)) for i in range(debut, fin + 1)]

# nom : (images, couleur à appliquer aux effets blancs ou None, images par seconde, emploi)
EFFETS = {
    'frappe': (serie('Pure_Projectile_Effect/Files/Pure_{}.png', 16, 20), (255, 200, 60), 16, 'Frappe filante : part de la fée vers la cible, vers la droite'),
    'impact': (serie('LightEffects/LightEffect_{}.png', 6, 10), (255, 240, 200), 20, 'coup reçu par un mob'),
    'explosion': (serie('Pure_Projectile_Effect/Files/Pure_{}.png', 21, 25), (255, 120, 200), 18, 'mort d’un boss, attaque spéciale'),
    'soin': (serie('LightEffects/LightEffect_{}.png', 11, 15), (110, 240, 150), 12, 'soin sur une fée'),
    'pluie': (serie('Nature_Magic_Effect/1-{}.png', 1, 7, 1), None, 12, 'Pluie de sève, sur l’équipe'),
    'bouclier': (serie('Water_Effect/05/Water__{}.png', 1, 5), (150, 235, 255), 10, 'Rempart, autour du tank (boucler sur les 2 dernières)'),
    'filet': (serie('Water_Effect/04/Water__{}.png', 1, 5), (255, 215, 90), 14, 'Grand filet, sur les mobs'),
    'sommeil': (serie('Arcane_Effect/06/Arcane_Effect_{}.png', 1, 7, 1), None, 12, 'sommeil, boss de rêve'),
    'invocation': (serie('LightEffects/LightEffect_{}.png', 16, 20), (255, 225, 130), 10, 'apparition d’une fée'),
}

def teinter(im, couleur):
    a = np.array(im).astype(np.float32)
    lum = a[..., :3].max(-1) / 255
    alpha = a[..., 3] / 255
    coeur = (alpha * lum) ** 4 * 0.75  # le centre reste presque blanc
    rgb = np.array(couleur) + (255 - np.array(couleur)) * coeur[..., None]
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).clip(0, 255).astype(np.uint8), 'RGBA')

manifeste = {}
for nom, (images, couleur, ips, emploi) in EFFETS.items():
    frames = [Image.open(SRC / f).convert('RGBA') for f in images]
    cote = max(max(f.size) for f in frames)
    bande = Image.new('RGBA', (CASE * len(frames), CASE))
    for i, f in enumerate(frames):
        case = Image.new('RGBA', (cote, cote))
        case.paste(f, ((cote - f.width) // 2, (cote - f.height) // 2))
        if couleur:
            case = teinter(case, couleur)
            if nom == 'bouclier':  # traits fins : les renforcer
                case.putalpha(case.getchannel('A').point(lambda v: min(255, int(v * 1.9))))
        elif nom == 'pluie':  # vert d'origine trop sombre sur le pelage
            a = np.array(case).astype(np.float32)
            a[..., :3] = np.clip(a[..., :3] * 1.9 + 20, 0, 255)
            case = Image.fromarray(a.astype(np.uint8), 'RGBA')
        bande.paste(case.resize((CASE, CASE), Image.LANCZOS), (CASE * i, 0))
    bande.save(OUT / f'{nom}.webp', quality=88, method=6)
    manifeste[nom] = {'images': len(frames), 'case': CASE, 'ips': ips, 'emploi': emploi}
(OUT / 'effets.json').write_text(json.dumps(manifeste, ensure_ascii=False, indent=2) + '\n')
print(len(manifeste), 'effets')
