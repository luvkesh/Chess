"""The other army's picture for a part painted from its picture (a knight's head, Shape.free) in
a set whose two armies share one design with their colours swapped: the drawing's gilt (or its
white porcelain) turned to another colour (Cocoa & Gilt's light army: glossy cocoa; Ruby &
Pearl's dark army: ruby lacquer), its shading and highlights kept.
  /opt/bv/bin/python tools/model/recolour.py IN.jpg MASK.png OUT.jpg B,G,R [gilt|white]
Only that colour changes (gilt: yellow, or light and warm; white: light and colourless); look
at the result beside the drawing."""
import sys

import cv2
import numpy as np

src, mpath, out = sys.argv[1:4]
cocoa = np.array([float(x) for x in sys.argv[4].split(',')], np.float32)     # the new colour
img = cv2.imread(src)
m = cv2.imread(mpath, 0) > 127
lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
white = (sys.argv[5] if len(sys.argv) > 5 else 'gilt') == 'white'
if white:
    C = np.hypot(A, B)                             # porcelain: colourless and light (the grey backdrop is
    gold = m & (((C < 16) & (L > 150)) | ((C < 26) & (L > 165)))   # 137), or a light cream in its glaze
else:
    gold = m & ((B > 20) | ((L > 90) & (B > 12)))  # gilt: yellow, or light and warm (cocoa is dark, b* low)
cl = cv2.cvtColor(cocoa.reshape(1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32)[0, 0]
Lc, Ac, Bc = cl[0], cl[1] - 128, cl[2] - 128
Lg = float(np.median(L[gold]))
# soften the hard gold/cocoa edge: a weight that fades over a few pixels
w = cv2.GaussianBlur(gold.astype(np.float32), (0, 0), 1.2)
d = L - Lg
# the drawing's lighter gilt (a mane, a rim) stays dark in the new colour, only the brightest
# glints stay light (a warm glaze): a pale part reads silver under the room's lights
if white:
    # porcelain's shading is soft (light greys): carried over almost whole, its glints kept
    hi = np.clip((d - 12) / 20, 0, 1)
    L2 = np.clip(Lc + d * 0.85 + hi * 40, 0, 255)
else:
    hi = np.clip((d - 40) / 40, 0, 1)
    L2 = np.clip(Lc + np.where(d > 0, d * 0.3, d * 0.55) + hi * 45, 0, 255)
A2 = Ac * (1 - 0.5 * hi)
B2 = Bc * (1 - 0.5 * hi)
new = np.dstack([L2, A2 + 128, B2 + 128])
res = lab * (1 - w[..., None]) + new * w[..., None]
o = cv2.cvtColor(np.clip(res, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
o[~m] = img[~m]
cv2.imwrite(out, o, [cv2.IMWRITE_JPEG_QUALITY, 95])
print('gold px', int(gold.sum()), 'Lg', Lg, 'cocoa Lab', Lc, Ac, Bc)
