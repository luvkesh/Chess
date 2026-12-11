"""Quick look at a set module's modelled pieces (turn.py), no build: each piece's front view
(depth-shaded, in its materials; grey where it is painted from its picture) beside its hero
picture and the two outlines laid over each other (red: the model only, blue: the picture
only), with the outline match (IoU). Under a minute a set.
  /opt/bv/bin/python tools/model/peek.py MODULE OUT.jpg [types] [side]      (from apps/web-prototype)"""
import importlib
import os
import sys

import cv2
import numpy as np

M = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, M)
os.chdir(os.path.dirname(M))
mod = importlib.import_module('sets.' + sys.argv[1])
import turn  # noqa: E402
out = sys.argv[2]
types = sys.argv[3] if len(sys.argv) > 3 else ''.join(t for t in 'kqbnrp' if t in mod.MODELS)
side = sys.argv[4] if len(sys.argv) > 4 else 'b'
refs = mod.refs()
mats = mod.MATERIALS[side]
tiles = []
for t in types:
    fn = mod.MODELS.get(side + t) or mod.MODELS.get(t)
    if not fn:
        continue
    r = refs[getattr(mod, 'SHAPE_FROM', {}).get(side, side)][t]
    S = fn(r)
    occ = S.inside                              # (depth, up, across)
    nd = occ.shape[0]
    # the first inside cell seen from the front (+depth)
    rev = occ[::-1]
    hit = rev.any(0)
    first = np.argmax(rev, 0)                   # (up, across)
    di = nd - 1 - first
    ui, ai = np.meshgrid(np.arange(occ.shape[1]), np.arange(occ.shape[2]), indexing='ij')
    lab = S.label[di, ui, ai]
    depth = np.where(hit, first, nd).astype(np.float32)
    # shading from the depth's slope (a light from the upper left)
    gy, gx = np.gradient(cv2.GaussianBlur(depth, (0, 0), 1.0))
    nrm = np.dstack([gx, -gy, np.full_like(gx, 1.5)])
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    L = np.array([-0.5, 0.6, 0.8])
    L /= np.linalg.norm(L)
    sh = np.clip((nrm * L).sum(2), 0, 1) * 0.75 + 0.35
    col = np.array([m['colour'] for m in mats], np.float32)[np.clip(lab, 0, len(mats) - 1)]
    col[lab == turn.PICTURE] = (150, 170, 190)    # painted from the picture (Shape.free)
    img = np.clip(col * sh[..., None], 0, 255)
    img[~hit] = 128
    # up is the grid's axis 1, increasing upward: flip for a picture. Across: as the picture's x
    img = img[::-1].astype(np.uint8)
    sil = hit[::-1]
    # the hero picture's cut-out at the same scale: piece height in cells = S.n
    ys, xs = np.nonzero(sil)
    top, bot = ys.min(), ys.max()
    pic = r.crop
    pm = r.mask > 127
    pys, pxs = np.nonzero(pm)
    sc = (bot - top) / (pys.max() - pys.min())
    pw, ph = int(pic.shape[1] * sc), int(pic.shape[0] * sc)
    pic2 = cv2.resize(pic, (pw, ph))
    pm2 = cv2.resize(pm.astype(np.uint8), (pw, ph), interpolation=cv2.INTER_NEAREST) > 0
    # put the picture's foot centre on the model's foot centre
    canvas = np.full_like(img, 128)
    cm = np.zeros(sil.shape, bool)
    fy = int(pys.max() * sc)
    fx = int(r.axis * sc)
    oy, ox = bot - fy, int(sil.shape[1] / 2) - fx
    y0, x0 = max(0, oy), max(0, ox)
    y1, x1 = min(canvas.shape[0], oy + ph), min(canvas.shape[1], ox + pw)
    canvas[y0:y1, x0:x1] = pic2[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    cm[y0:y1, x0:x1] = pm2[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    iou = (sil & cm).sum() / max((sil | cm).sum(), 1)
    ov = canvas.copy()
    ov[sil & ~cm] = (0, 0, 255)
    ov[cm & ~sil] = (255, 0, 0)
    tile = np.hstack([canvas, img, ov])
    cv2.putText(tile, '%s IoU %.3f' % (t, iou), (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    h = 520
    tiles.append(cv2.resize(tile, (int(tile.shape[1] * h / tile.shape[0]), h)))
    print(t, 'IoU %.3f' % iou, 'grid', occ.shape, flush=True)
    del S
W = max(x.shape[1] for x in tiles)
tiles = [np.hstack([x, np.full((x.shape[0], W - x.shape[1], 3), 40, np.uint8)]) for x in tiles]
cv2.imwrite(out, np.vstack(tiles), [cv2.IMWRITE_JPEG_QUALITY, 88])
print(out)
