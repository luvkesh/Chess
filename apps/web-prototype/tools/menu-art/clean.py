"""Clean cut-outs: a hard object shape (no glow halo kept), an anti-aliased edge drawn at the
enlarged size, and edge colours taken from inside the object so no orange or dark fringe shows.

    python3 clean.py <folder with the reference pictures> [name ...]

Per-icon threshold in crops.TUNE (how far a pixel must differ from the fitted ground)."""
import sys, os
import numpy as np, cv2
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from crops import CROPS
import cut as C
try:
    from crops import TUNE
except ImportError:
    TUNE = {}

def fill_holes(m):
    h, w = m.shape
    ff = np.pad((1 - m).astype(np.uint8), 1, constant_values=1)
    mask = np.zeros((h + 4, w + 4), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    return (m | (ff[1:-1, 1:-1] == 1)).astype(np.uint8)

def clean(img, t=40, scale=3, opn=1, circle=False):
    img = img.astype(np.float32)
    g = C.ground(img)
    d = np.sqrt(((img - g) ** 2).sum(-1))
    core = (d > t).astype(np.uint8)
    if opn: core = cv2.morphologyEx(core, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * opn + 1, 2 * opn + 1)))
    core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    core = fill_holes(core)
    if circle:   # a round medal: its whole disc belongs to it, whatever its rim's colour
        gray = cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
        hh, ww = gray.shape
        cs = cv2.HoughCircles(cv2.GaussianBlur(gray, (5, 5), 1.5), cv2.HOUGH_GRADIENT, 1.2, hh, param1=80, param2=30, minRadius=int(min(hh, ww) * 0.3), maxRadius=int(min(hh, ww) * 0.55))
        if cs is not None:
            x, y, r = cs[0][0]
            cv2.circle(core, (int(round(x)), int(round(y))), int(round(r)) + 1, 1, -1)
    # GrabCut refines the shape from colour: dark pieces on the dark ground, glow left out
    gc = np.full(core.shape, cv2.GC_PR_BGD, np.uint8)
    gc[cv2.dilate(core, np.ones((3, 3), np.uint8)) > 0] = cv2.GC_PR_FGD
    gc[cv2.erode(core, np.ones((7, 7), np.uint8)) > 0] = cv2.GC_FGD
    sure = core.copy() if circle else None
    gc[:3] = gc[-3:] = cv2.GC_BGD; gc[:, :3] = gc[:, -3:] = cv2.GC_BGD
    u8 = np.clip(img, 0, 255).astype(np.uint8)
    bm, fm = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(u8, gc, None, bm, fm, 6, cv2.GC_INIT_WITH_MASK)
    core = ((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)).astype(np.uint8)
    if sure is not None: core |= sure
    core = fill_holes(core)
    n, lab, st, _ = cv2.connectedComponentsWithStats(core, 8)
    if n > 1:
        top = st[1:, cv2.CC_STAT_AREA].max()
        keep = np.zeros_like(core)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] >= top * 0.03: keep[lab == i] = 1
        core = keep
    h, w = core.shape
    H, W = h * scale, w * scale
    rgb = cv2.resize(img, (W, H), interpolation=cv2.INTER_LANCZOS4)
    blur = cv2.GaussianBlur(rgb, (0, 0), 1.4)
    rgb = np.clip(rgb * 1.4 - blur * 0.4, 0, 255)
    a = cv2.resize(core.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
    a = cv2.GaussianBlur(a, (0, 0), 0.5 * scale)
    a = np.clip((a - 0.5) * 2.2 + 0.5, 0, 1)
    # edge colours: carry the object's own colours outward over the soft edge
    inner = (cv2.erode((a > 0.99).astype(np.uint8), np.ones((2 * scale + 1, 2 * scale + 1), np.uint8))).astype(np.float32)
    num = cv2.GaussianBlur(rgb * inner[..., None], (0, 0), 2.5 * scale)
    den = cv2.GaussianBlur(inner, (0, 0), 2.5 * scale)[..., None]
    fill = num / np.maximum(den, 1e-4)
    rgb = np.where(inner[..., None] > 0, rgb, fill)
    out = np.dstack([rgb, a * 255])
    out = np.clip(out, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(out[..., 3] > 8)
    if len(xs): out = out[max(0, ys.min() - 4):ys.max() + 5, max(0, xs.min() - 4):xs.max() + 5]
    return out

if __name__ == '__main__':
    ref = sys.argv[1]
    names = sys.argv[2:] or list(CROPS)
    for n in names:
        f, b = CROPS[n]
        bgr = cv2.imread(os.path.join(ref, f))[b[1]:b[3], b[0]:b[2]]
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        o = clean(rgb, *TUNE.get(n, ()))
        cv2.imwrite(os.path.join(here, 'masters', n + '.png'), cv2.cvtColor(o, cv2.COLOR_RGBA2BGRA))
        print(n, o.shape)
