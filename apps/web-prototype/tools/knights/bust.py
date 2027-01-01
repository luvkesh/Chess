"""bust.py DESIGN.png OUT.png [keep] [plinth top row]: a knight's design picture cut out of its plain background.

OUT.png is the sculpted part alone (above the plinth, with `keep` rows of the plinth's drum, default
14), RGBA, for the sculptor; OUT-full.png the whole piece, RGBA; OUT.json the outline's rows: top,
foot, the plinth's top (where the outline widens into a drum with straight sides), the plinth's axis
column (mid) and the width of the outline in every row (knight.py turns the plinth from it).
Run with the painter's Python (it needs OpenCV); cutout.py is the jewel-cast one."""
import sys, json, os
import cv2
import numpy as np
sys.path.insert(0, '/tmp/w/cast')
from cutout import cut

im = cv2.imread(sys.argv[1])
a = cut(im, int(os.environ.get('KEEP', 1)))
if os.environ.get('KEEP'):  # a piece that the cutter split into bands: join the bands across thin seams
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (1, 61)))
m = a > .5
rows = np.nonzero(m.sum(1) > 2)[0]
top, foot = int(rows[0]), int(rows[-1])
w = np.array([(np.nonzero(r)[0][-1] - np.nonzero(r)[0][0] + 1) if r.any() else 0 for r in m])
c = np.array([(np.nonzero(r)[0][-1] + np.nonzero(r)[0][0] + 1) / 2 if r.any() else 0 for r in m])
H = foot - top
pt = int(sys.argv[4]) if len(sys.argv) > 4 else None
for y in (range(top + int(.45 * H), foot - 40) if pt is None else []):
    seg = w[y + 8:y + 40]
    if w[y + 8] > w[y] * 1.06 and seg.max() - seg.min() <= 3:
        pt = y + 8
        break
if pt is None and len(sys.argv) <= 4:
    # a plinth seen from above has no straight sides: its top is where the outline, coming down,
    # widens to 80 % of the plinth's widest ring and stays that wide to the bottom
    sm = cv2.medianBlur(w.astype(np.float32).reshape(-1, 1), 5).ravel()
    lo, hi = top + int(.55 * H), foot - int(.03 * H)
    base = sm[top + int(.7 * H):hi].max()
    wide = sm[lo:hi] >= 0.8 * base
    if wide[-1]:
        k = len(wide) - 1
        while k > 0 and wide[k - 1]:
            k -= 1
        pt = lo + k if k > 0 else None
if pt is None:
    raise SystemExit('no plinth found: give the plinth top by hand')
# the foot: where the outline, below the plinth top, falls to under 70 % of the plinth's width (a cast
# shadow or a reflection under the piece is not the piece)
ref = w[pt:pt + 30].max()
for y in range(pt + 10, foot + 1):
    if w[y] < 0.7 * ref:
        foot = y - 1
        break
a[foot + 1:] = 0
# the ground: the camera looks down a little, so the plinth's bottom edge is an arc below its widest
# ring; the plinth is turned down to the last row that is still about as wide as the widest, and
# the piece stands there
low = cv2.medianBlur(w[pt:foot + 1].astype(np.float32).reshape(-1, 1), 5).ravel()
widest = low.max()
ground = pt + int(np.nonzero(low >= 0.95 * widest)[0][-1])
# below it the outline is the bottom edge's arc, which half hides the plinth's last band: the plinth
# goes on, as wide as at the widest ring, half way down that arc
arc = ground + (foot - ground) // 2
w[ground:arc + 1] = w[ground]
ground = arc
keep = int(sys.argv[3]) if len(sys.argv) > 3 else 14
mid = float(np.median(c[pt:foot - 2]))
a2 = a.copy()
a2[pt + keep:] = 0
o = sys.argv[2][:-4]
cv2.imwrite(sys.argv[2], np.dstack([im, (a2 * 255).astype(np.uint8)]))
cv2.imwrite(o + '-full.png', np.dstack([im, (a * 255).astype(np.uint8)]))
json.dump(dict(top=top, foot=ground, shadow_foot=foot, plinth_top=int(pt), mid=mid, bust_top=top, bust_foot=int(pt + keep), width=w.tolist()), open(o + '.json', 'w'))
print(top, foot, pt, mid)
