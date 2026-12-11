"""Cut a hero picture again by colour alone, for a drawing on a flat grey backdrop that Segment
Anything cut badly (Cocoa & Gilt C's king lost half its dark column). Optionally mirror one half
of the outline about the foot's middle (a turned piece whose drawing has a glitch on one side).
  /opt/bv/bin/python tools/model/remask.py DRAWING.png OUT_PREFIX [right|left] [dc,dl]
writes OUT_PREFIX.jpg (the figure on 128 grey), OUT_PREFIX-mask.png and OUT_PREFIX-check.jpg
(the outline drawn on the drawing: look at it). dc, dl: how far in colour and lightness from the
backdrop a pixel must be to count as the figure (default 9,22)."""
import sys

import cv2
import numpy as np
from scipy.ndimage import binary_fill_holes, gaussian_filter1d

src, out = sys.argv[1], sys.argv[2]
half = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] in ('right', 'left') else None
th = sys.argv[4] if len(sys.argv) > 4 else '9,22'
tc, tl = (float(x) for x in th.split(','))
img = cv2.imread(src)
h, w = img.shape[:2]
lab = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 1.0), cv2.COLOR_BGR2LAB).astype(np.float32)
m = 24
L = gaussian_filter1d(np.median(lab[:, :m], axis=1), 5, axis=0)
R = gaussian_filter1d(np.median(lab[:, -m:], axis=1), 5, axis=0)
t = np.linspace(0, 1, w, dtype=np.float32)[None, :, None]
bg = L[:, None, :] * (1 - t) + R[:, None, :] * t
d = lab - bg
dc = np.hypot(d[..., 1], d[..., 2])
dl = d[..., 0]
core = (dc > tc) | (dl > tl) | (dl < -tl)
core = cv2.morphologyEx(core.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lb, st, _ = cv2.connectedComponentsWithStats(core)
k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
mask = binary_fill_holes(lb == k)
# drop the soft floor shadow: rows below the foot's last solid row of the slab
ys, xs = np.nonzero(mask)
if half:
    # the axis: the middle of the foot slab (its widest rows near the bottom)
    rows = [r for r in range(ys.max() - 40, ys.max() + 1) if mask[r].any()]
    cs = []
    for r in rows:
        c = np.nonzero(mask[r])[0]
        cs.append((c.min() + c.max()) / 2)
    ax = float(np.median(cs))
    xx = np.arange(w)
    m2 = np.zeros_like(mask)
    for r in range(h):
        row = mask[r]
        if half == 'right':
            right = row & (xx >= ax)
            c = np.nonzero(right)[0]
            if len(c):
                e = c.max() - ax
                m2[r] = np.abs(xx - ax) <= e
        else:
            left = row & (xx <= ax)
            c = np.nonzero(left)[0]
            if len(c):
                e = ax - c.min()
                m2[r] = np.abs(xx - ax) <= e
    mask = m2
    print('axis', ax)
mk = mask.astype(np.uint8) * 255
flat = np.full_like(img, 128)
flat[mask] = img[mask]
cv2.imwrite(out + '.jpg', flat, [cv2.IMWRITE_JPEG_QUALITY, 95])
cv2.imwrite(out + '-mask.png', mk)
e = cv2.Canny(mk, 50, 150)
o = img.copy()
o[e > 0] = (0, 0, 255)
cv2.imwrite(out + '-check.jpg', o)
print('mask', mask.sum(), 'rows', ys.min(), ys.max())
