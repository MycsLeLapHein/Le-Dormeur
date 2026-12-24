"""Prépare des images générées en 1024×1024 et les écrit en src/assets/v2/<nom>.webp.
Usage : python3 scripts/importer-images.py nom=image.png [...]
Noms : hero-<id>, beast, beast-tortue, beast-dragon, village-fond, village-poils, grain."""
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

def fee(im):
    im = detourer(im)
    gauche, haut, droite, bas = boite(im)
    milieu = im.width / 2
    echelle = min(ECHELLE * 1024 / im.width, (W / 2 - 2) / max(milieu - gauche, droite - milieu), (SOL - 4) / (bas - haut))
    petit = im.resize((round(im.width * echelle), round(im.height * echelle)), Image.LANCZOS)
    toile = Image.new('RGBA', (W, H))
    toile.paste(petit, (round(W / 2 - milieu * echelle), round(SOL - bas * echelle)))
    return toile

def boite(im):
    return im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()

# Cadrage commun aux trois bêtes (en pixels de l'image 1024×1024), pour qu'elles se superposent.
BETE = (40, 150, 984, 880)

def bete(im):
    coupe = detourer(im).crop(BETE)
    echelle = min(1024 / coupe.width, 768 / coupe.height)
    petit = coupe.resize((round(coupe.width * echelle), round(coupe.height * echelle)), Image.LANCZOS)
    toile = Image.new('RGBA', (1024, 768))
    toile.paste(petit, ((1024 - petit.width) // 2, 768 - petit.height))
    return toile

def village_fond(im):
    marge = round((im.width - im.height * 390 / 420) / 2)
    return im.convert('RGB').crop((marge, 0, im.width - marge, im.height)).resize((780, 840), Image.LANCZOS)

def village_poils(im):
    # Agrandi puis rogné : le cadre ne doit pas recouvrir les emplacements.
    return detourer(im).crop((112, 112, 912, 912)).resize((780, 840), Image.LANCZOS)

def grain(im):
    # Ne garde qu'un halo doux autour de l'étoile : le disque d'origine est trop dur.
    a = np.array(im.convert('RGB').resize((1024, 1024))).astype(np.float32)
    y, x = np.mgrid[0:1024, 0:1024]
    r = np.hypot(x - 512, y - 512)
    halo = np.clip(1 - r / 200, 0, 1) ** 1.6
    coeur = np.exp(-(r / 26) ** 2)
    etoile = np.clip((a[..., 0] - a[..., 2] - 70) / 80, 0, 1) * (r < 70)
    alpha = np.clip(halo + coeur + etoile, 0, 1)
    rgb = np.array([255, 244, 214]) + (np.array([255, 255, 255]) - np.array([255, 244, 214])) * coeur[..., None]
    rgb = rgb * (1 - etoile[..., None]) + np.array([255, 214, 110]) * etoile[..., None]
    out = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, 'RGBA').crop((312, 312, 712, 712)).resize((192, 192), Image.LANCZOS)

TRAITEMENTS = {'village-fond': village_fond, 'village-poils': village_poils, 'grain': grain}

for arg in sys.argv[1:]:
    nom, source = arg.split('=', 1)
    traiter = TRAITEMENTS.get(nom) or (bete if nom.startswith('beast') else fee)
    if traiter is fee and not nom.startswith('hero-'):
        sys.exit(f'Nom non géré : {nom}')
    traiter(Image.open(source)).save(OUT / f'{nom}.webp', quality=88, method=6)
    (OUT / f'{nom}.svg').unlink(missing_ok=True)
    print(nom)
