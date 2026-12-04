"""Rooky for the 360 Trainer medallion (Section II): the game's own portrait of him, lifted off its ground.

The medallion on the page draws its own red-gold disc, and Rooky's head rises out of the top of it,
so he is needed without the dark red ground of his portrait. This cuts him out of the same portrait the
game and the rest of the site use (apps/web-prototype/src/art/avatar-horse.webp, taken from the
18 Nov character sheet), the way the icons were cut: fit the ground, paint him out of it with a
normalised blur, threshold the distance from it, fill the holes, then feather the edge and take the
ground's colour back out of the half-covered pixels so no dark red fringe is left on the hair.

    python3 apps/website/tools/cut-rooky.py      # writes apps/website/img/t360-rooky.webp
"""
import pathlib

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

here = pathlib.Path(__file__).parent
root = here.parent.parent.parent
SRC = root / 'apps/web-prototype/src/art/avatar-horse.webp'
OUT = here.parent / 'img' / 't360-rooky.webp'
SIZE = 400

im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float64) / 255.0
H, W, _ = im.shape
yy, xx = np.mgrid[0:H, 0:W]
r = np.hypot(xx - (W - 1) / 2, yy - (H - 1) / 2)
inside = r < W / 2 - 2           # the portrait's own gold ring sits just outside this circle

R, G, B = im[..., 0], im[..., 1], im[..., 2]
lum = 0.3 * R + 0.59 * G + 0.11 * B


def blur(a, s):
    return ndi.gaussian_filter(a, s, mode='nearest')


# 1. the ground: dark, red, and far less green than the mane's browns (whose green is about half their red)
seed = inside & (lum < 0.26) & (G < 0.36 * R + 0.02) & (B < 0.5 * R + 0.03) & (R > 0.12)
seed = ndi.binary_opening(seed, iterations=2)
for _ in range(3):
    w = blur(seed.astype(float), 22) + 1e-6
    ground = np.stack([blur(im[..., c] * seed, 22) / w for c in range(3)], -1)
    d = np.sqrt(((im - ground) ** 2 * np.array([1.0, 1.6, 1.2])).sum(-1))
    seed = inside & (d < 0.07) & (lum < 0.32)

# 2. Rooky: whatever stands clearly off the ground, in one piece, without holes
fg = inside & (d > 0.11)
fg = ndi.binary_opening(fg, iterations=1)
lab, n = ndi.label(fg)
sizes = ndi.sum(fg, lab, range(1, n + 1))
fg = np.isin(lab, 1 + np.flatnonzero(sizes > 0.02 * fg.sum()))
# holes: ground not reachable from the top, left and right of the circle (his body runs off the bottom)
bg = inside & ~fg
edge = bg & (r > W / 2 - 6) & (yy < H * 0.8)
lab, _ = ndi.label(bg)
outside = np.isin(lab, np.unique(lab[edge & (lab > 0)]))
fg = inside & ~outside
fg = ndi.binary_closing(fg, iterations=2) & inside

# 3. a soft edge: the distance from the ground sets the cover in a thin band round the cut
soft = np.clip((d - 0.06) / 0.12, 0, 1)
band_in = ndi.binary_erosion(fg, iterations=2)
band_out = ndi.binary_dilation(fg, iterations=2)
alpha = np.where(band_in, 1.0, np.where(band_out, soft, 0.0))
alpha = np.where(fg & ~band_in, np.maximum(alpha, 0.35), alpha)
alpha = blur(alpha, 0.7) * inside
alpha[alpha < 0.03] = 0

# 4. take the dark red back out of the half-covered pixels
a = np.clip(alpha, 0.04, 1)[..., None]
col = np.clip(ground + (im - ground) / a, 0, 1)
col = np.where(alpha[..., None] > 0.97, im, col)

ys, xs = np.nonzero(alpha > 0)
box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
rgba = np.dstack([col, alpha])
out = Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA')
print('box in the 480 portrait', box)
# the medal draws him at most about 170 px wide (340 on a 2x screen): 400 px is plenty
out = out.resize((SIZE, SIZE), Image.LANCZOS)
out.save(OUT, 'WEBP', quality=86, method=6, exact=False)
print(OUT, out.size, OUT.stat().st_size, 'bytes')
