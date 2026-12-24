"""Détoure des fées générées en 1024×1024 et les écrit en src/assets/v2/hero-<nom>.webp.
Usage : python3 scripts/importer-fees.py nom=image.png [nom=image.png ...]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'src/assets/v2'
W, H, SOL = 256, 312, 300  # ratio 64×78, pieds à 96 % de la hauteur
ECHELLE = 0.32             # la même pour toutes, pour garder les proportions

def detourer(im):
    a = np.array(im.convert('RGBA')).astype(np.float32)
    rgb, coin = a[..., :3], a[2, 2]
    if coin[3] > 250:  # fond uni magenta ou vert
        dist = np.sqrt(((rgb - coin[:3]) ** 2).sum(-1))
        alpha = np.clip((dist - 60) / 90, 0, 1)
        # Retire le reflet du fond sur les bords.
        if coin[1] > coin[0]:
            limite = np.maximum(rgb[..., 0], rgb[..., 2])
            reflet = (alpha < 1) | (rgb[..., 1] > limite + 40)
            rgb[..., 1] = np.where(reflet, np.minimum(rgb[..., 1], limite), rgb[..., 1])
        else:
            exces = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, None) * (alpha < 1)
            rgb[..., 0] -= exces
            rgb[..., 2] -= exces
        a[..., 3] = alpha * a[..., 3]
    a[..., 3] = np.where(a[..., 3] < 8, 0, a[..., 3])
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')

for arg in sys.argv[1:]:
    nom, source = arg.split('=', 1)
    im = detourer(Image.open(source))
    gauche, haut, droite, bas = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    milieu = im.width / 2
    echelle = min(ECHELLE * 1024 / im.width, (W / 2 - 2) / max(milieu - gauche, droite - milieu), (SOL - 4) / (bas - haut))
    petit = im.resize((round(im.width * echelle), round(im.height * echelle)), Image.LANCZOS)
    toile = Image.new('RGBA', (W, H))
    toile.paste(petit, (round(W / 2 - milieu * echelle), round(SOL - bas * echelle)))
    toile.save(OUT / f'hero-{nom}.webp', quality=92, method=6)
    (OUT / f'hero-{nom}.svg').unlink(missing_ok=True)
    print(nom, f'échelle {echelle:.3f}')
