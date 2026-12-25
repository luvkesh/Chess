"""Surfaces a classical room is made of: wood, stone, silk, carpets, inlay. Each function leaves
OUT/<name>-c.png (colour), -n.png (which way it faces) and -r.png (roughness, metal or shade).
    python3 surfaces.py OUT wood parquet ...          TRIM and ORN folders are taken from the environment"""
import math, os, sys
import numpy as np
from PIL import Image
from relief import Relief, slopes, openness, blur as rblur, shrink, TAU
import trims

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
f32 = np.float32


def field(S, lo, hi, beta=1.0, ax=1.0, ay=1.0, seed=0, W=None):
    """soft noise that repeats: `lo` to `hi` waves a tile, stretched by ax, ay; spread 1"""
    W = W or S
    r = np.random.default_rng(seed)
    f = np.fft.rfft2(r.standard_normal((S, W)).astype(f32))
    ky, kx = np.fft.fftfreq(S)[:, None] * S * ay, np.fft.rfftfreq(W)[None] * W * ax
    k = np.sqrt(kx * kx + ky * ky)
    k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0) * (1 - np.exp(-(k / lo) ** 4))
    a[0, 0] = 0
    n = np.fft.irfft2(f * a, s=(S, W)).astype(f32)
    return n / (n.std() + 1e-9)


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], f32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(f32)


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def mix(a, b, t):
    t = np.asarray(t, f32)[..., None]
    return a * (1 - t) + b * t


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tiled_blur(a, s):
    f = np.fft.rfft2(a)
    ky, kx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(f * np.exp(-2 * (np.pi * s) ** 2 * (kx * kx + ky * ky)), s=a.shape).astype(f32)


def flat(S, c, W=None):
    return np.broadcast_to(np.asarray(c if not isinstance(c, str) else lin(c), f32), (S, W or S, 3)).copy()


def albedo(col, want):
    return col * (np.asarray(want, f32) / col.reshape(-1, 3).mean(0))


def save(name, col=None, h=None, k=1.0, rough=None, second=None, normal=None, half=0):
    """h: heights in dots, wrapping; rows run down the picture"""
    if col is not None:
        Image.fromarray((srgb(col) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}-c.png')
        print(name, 'gives back', col.reshape(-1, 3).mean(0).round(3), flush=True)
    if h is not None:
        dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * k
        l = 1 / np.sqrt(dx * dx + dy * dy + 1)
        normal = (-dx * l, dy * l)
    if normal is not None:
        n = np.stack([normal[0] * .5 + .5, normal[1] * .5 + .5, np.zeros_like(normal[0])], -1)
        Image.fromarray((np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}-n.png')
    if rough is not None:
        b = np.zeros_like(rough) if second is None else second
        r = np.stack([rough, b, np.zeros_like(rough)], -1)
        for _ in range(half):
            r = (r[0::2, 0::2] + r[1::2, 0::2] + r[0::2, 1::2] + r[1::2, 1::2]) / 4
        Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}-r.png')


# ---- wood ------------------------------------------------------------------------------------------
def timber(S, seed, W=None, ribbon=1.0, wave=1.0):
    """grain along x: shade about 0.5, and pores (0..1). Fine: a dot is about a millimetre"""
    W = W or S
    y = (np.arange(S, dtype=f32) / S)[:, None]
    bend = field(S, 1, 4, 1.8, 2.2, 1.0, seed, W) * .020 * wave
    rings = np.sin(TAU * (9 * y + bend * 16)) * .30 + np.sin(TAU * (23 * y + bend * 40 + .3)) * .22 + np.sin(TAU * (57 * y + bend * 90 + .6)) * .12
    fibre = field(S, 60, 512, .35, 26, 1, seed + 2, W)
    band = field(S, 1, 9, 1.3, 2.6, .8, seed + 3, W) * .85 + field(S, 2, 12, 1.0, .5, 2.6, seed + 6, W) * .30     # broad stripes, and a gleam across them
    pores = field(S, 160, 512, 0.0, 15, 1, seed + 4, W)
    return .5 + .10 * rings + .055 * fibre + .10 * ribbon * band, ss(1.7, 2.7, pores)


def wood():
    S = 1024
    s, p = timber(S, 3, ribbon=.6)
    col = mix(flat(S, '#3c140b'), lin('#7a3019'), ss(.12, .66, s))
    col = mix(col, lin('#a8562d'), ss(.52, .98, s) * .55)
    col *= (1 - .30 * p)[..., None]
    save('wood', albedo(col, [.100, .0335, .0150]), -p * .8 + field(S, 3, 14, 1.3, 5, 1, 9) * .35, .30, .30 + .04 * field(S, 2, 24, 1.2, 1, 1, 5).clip(-1.5, 1.5) + .14 * p, half=1)


def parquet():
    """one panel of a Versailles floor: boards round a woven lattice laid cornerwise"""
    S = 1024
    y, x = np.mgrid[0:S, 0:S].astype(f32) / S
    G, Pq = timber(1024, 41, ribbon=.8)
    rnd = np.random.default_rng(5).random((512, 3)).astype(f32)
    def board(key, al, ac, k=5.2):
        q = rnd[key % 512]
        a, b = np.mod((al + q[..., 0] * 7) * k * 190, 1024).astype(int), np.mod((ac + q[..., 1] * 5) * k * 190, 1024).astype(int)
        return G[b, a], Pq[b, a], q[..., 2]
    fr = .112                                               # the frame's boards
    ex, ey = np.minimum(x, 1 - x), np.minimum(y, 1 - y)
    a, b = (x + y - 1) / math.sqrt(2), (x - y) / math.sqrt(2)
    s = (1 - 2 * fr) * math.sqrt(2) / 6                     # from strip to strip of the weave
    w = s * .43
    ia, ib = np.round(a / s), np.round(b / s)
    da, db = np.abs(a - ia * s), np.abs(b - ib * s)
    onA, onB = db < w / 2, da < w / 2                      # A runs along a, B along b
    over = np.mod(ia + ib, 2) == 0
    A, B = onA & (~onB | over), onB & (~onA | ~over)
    frame = np.minimum(ex, ey) < fr
    side = ey < fr
    side = np.where((ex < fr) & (ey < fr), (np.mod((x > .5).astype(int) + (y > .5).astype(int), 2) == 0), side)
    # each board: which one, how far along, how far across, how far from its edge
    seg = np.where(A, np.floor((ia + ib) / 2), np.floor((ia - ib) / 2 + .5))
    key = np.where(A, 40 + ib * 9 + np.floor((ia + np.mod(ib, 2)) / 2) * 2, np.where(B, 140 + ia * 11 + np.floor((ib + np.mod(ia + 1, 2)) / 2) * 2, 260 + np.floor(a / s) * 17 + np.floor(b / s) * 3)).astype(int) + 200
    al, ac = np.where(A, a, np.where(B, b, a)), np.where(A, b, np.where(B, a, b))
    fa, fb = a / s - np.floor(a / s), b / s - np.floor(b / s)
    e = np.where(A, w / 2 - db, np.where(B, w / 2 - da, np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb)) * s - w / 2))
    run = np.where(A, np.where(onB, 9, da - w / 2), np.where(B, np.where(onA, 9, db - w / 2), 9))
    e = np.minimum(e, np.where((A & (np.mod(ia + ib, 2) != 0)) | (B & (np.mod(ia + ib, 2) == 0)), 9, 9))
    # frame
    key = np.where(frame, np.where(side, np.where(y < .5, 1, 2), np.where(x < .5, 3, 4)), key)
    al, ac = np.where(frame, np.where(side, x, y), al), np.where(frame, np.where(side, y, x), ac)
    ef = np.where(side, np.minimum(ey, fr - ey), np.minimum(ex, fr - ex))
    end = np.where(side, np.where((ex < fr) & (ey < fr), 9, 9), np.where(ey < fr, ey, np.abs(ey - fr)))
    e = np.where(frame, np.minimum(ef, np.where(side, 9, np.maximum(end, 0) + .0)), np.minimum(e, np.minimum(ex, ey) - fr))
    # joints where one strip dives under another
    under = (A & ~onB) | (B & ~onA)
    e = np.where(~frame & under & A, np.minimum(e, np.where(np.mod(ia + ib, 2) == 0, 9, da - w / 2)), e)
    e = np.where(~frame & under & B, np.minimum(e, np.where(np.mod(ia + ib, 2) != 0, 9, db - w / 2)), e)
    g, p, t = board(np.abs(key), al, ac)
    e = np.maximum(e, 0) * S
    gap, bev = ss(.3, 1.8, e), ss(0, 4.5, e)
    col = mix(flat(S, '#4f260e'), lin('#935628'), ss(.10, .64, g))
    col = mix(col, lin('#c08546'), ss(.50, .98, g) * .55)
    col *= ((.80 + .38 * t) * (1 - .28 * p) * (.20 + .80 * gap))[..., None]
    save('parquet', albedo(col, [.200, .100, .044]), bev * 1.8 - p * .5 + g * .5, .40, .30 + .10 * t + .16 * p + .30 * (1 - gap), half=1)


# ---- stone, plaster, brick ---------------------------------------------------------------------------
def marble():
    S = 1024
    a, b = field(S, 1, 9, 1.9, 1, 1.5, 3), field(S, 2, 24, 1.7, 1, 1, 5)
    vein = np.exp(-np.abs(a + .30 * b) * 12) * ss(-.3, .9, field(S, 1, 5, 1.5, 1, 1, 9))
    hair = np.exp(-np.abs(b + .6 * field(S, 4, 30, 1.5, 1, 1, 11)) * 20) * .45
    cloud = field(S, 1, 8, 1.9, 1, 1, 13)
    col = mix(flat(S, '#efe9df'), lin('#cfc8bd'), np.clip(.22 + .26 * cloud, 0, 1) * .6)
    col = mix(col, lin('#8a8580'), np.clip(vein * .75 + hair * .30, 0, 1) * .62)
    col = mix(col, lin('#c09a62'), np.clip(vein * ss(.3, 1.4, cloud), 0, 1) * .40)
    save('marble', albedo(col, [.66, .62, .56]), rough=.22 + .03 * b.clip(-1.5, 1.5) + .05 * vein, half=2)


def darkmarble():
    S = 512
    a, b = field(S, 1, 7, 1.8, 1, 1.4, 23), field(S, 2, 20, 1.6, 1, 1, 25)
    v = (np.exp(-np.abs(a + .4 * b) * 15) + .35 * np.exp(-np.abs(b - .3 * a) * 11)) * ss(-.1, 1.3, field(S, 1, 5, 1.5, 1, 1, 29))
    col = mix(flat(S, '#1a100e'), lin('#4c2a1e'), np.clip(.30 + .30 * b, 0, 1))
    save('darkmarble', albedo(mix(col, lin('#9a7a58'), v * .50), [.044, .030, .024]))


def brick():
    S, R, C = 512, 8, 4
    y, x = np.mgrid[0:S, 0:S].astype(f32)
    r = np.floor(y / S * R)
    q = (x / S * C + (r % 2) * .5) % C
    c = np.floor(q)
    n = field(S, 6, 120, 1.0, 1, 1, 3)
    e = np.minimum(np.minimum(q - c, 1 - q + c) * 2.0, np.minimum(y / S * R - r, 1 - y / S * R + r))
    b = ss(.05, .15, e + .02 * n)
    t = np.random.default_rng(4).random((R, C))[r.astype(int), c.astype(int)]
    col = mix(flat(S, '#100a08'), lin('#6b3324'), b * (.42 + .58 * t)) * (1 + .18 * n)[..., None]
    save('brick', albedo(np.clip(col, 0, 1), [.060, .034, .026]), b * 4 + n * .8, .6)


# ---- silk and velvet ---------------------------------------------------------------------------------
def silkmask(W=5.0, px=205):
    """the figure woven into the silk, as a relief; repeats every W units, each other column half a step down"""
    from ornaments import spray
    big = Relief(W, W, wrap=True, px=px, ground=-9)
    def motif(c, x, y):
        for m in (-1, 1):
            at = lambda u, v: (x + m * u, y + v)
            A = lambda t: t if m > 0 else math.pi - t
            lf = lambda u, v, t, l, w, b, lobes=4: spray(c, at(u, v), A(t), l, w, .16, b * m, lobes, 0, 0)
            # the ogee: two stems that swing out and meet, dressed with acanthus
            P = trims.curve(*[at(u, v) for u, v in ((.0, -2.5), (.42, -2.12), (1.02, -1.30), (1.25, 0), (1.02, 1.30), (.42, 2.12), (.0, 2.5))], n=200)
            c.stroke(P, .040, .12, 'gouge')
            for f, q, l in ((.10, -1, .58), (.20, 1, .62), (.31, -1, .66), (.42, 1, .60), (.55, -1, .62), (.66, 1, .64), (.78, -1, .60), (.88, 1, .46)):
                i = int(f * (len(P) - 1))
                t = math.atan2(*(P[i + 2] - P[i - 2])[::-1])
                spray(c, P[i], t + q * m * .55, l, .135, .16, -q * m * 1.0, 4, 0, 0)
            # the palmette in the middle: leaves that open like a fan
            for u, v, t, l, w, b in ((.05, -.42, .10, .98, .19, 1.25), (.04, -.30, .55, 1.02, .19, .85), (.03, -.22, .98, 1.10, .19, .45), (.03, -.52, -.42, .74, .15, 1.2)):
                lf(u, v, t, l, w, b)
            # two scrolls under it, a flower in each, and a fall of leaves between
            S = spiral_at(at(.46, -1.18), .36, .09, A(math.pi * .62), -m * 1.25)
            c.stroke(S, [.052, .048, .032], .15, 'gouge')
            c.flower(*at(.46, -1.18), .155, .15, petals=6, layers=1, hub=.34)
            lf(.16, -.78, -1.0, .50, .11, .9); lf(.80, -1.05, .75, .42, .10, -.9)
            for u, v, t, l, w, b in ((.05, 1.22, 1.15, .44, .085, -.55), (.09, 1.20, .72, .44, .085, -.7)):
                lf(u, v, t, l, w, b, 0)
        c.leaf([(x, y - .30), (x, y + .35), (x, y + 1.10)], .20, .18, lobes=6, folds=.2)
        c.leaf([(x, y - .70), (x, y - 1.2), (x, y - 1.78)], .15, .16, lobes=5, folds=.2)
        c.dome(x, y - .46, .20, .16, .17)
        c.leaf([(x, y + 1.16), (x, y + 1.4), (x, y + 1.72)], .085, .14, rib=.5)
        c.dome(x, y + 1.17, .075, .06, .15)
        for v in (2.5, -2.5):
            c.flower(x, y + v, .27, .16, petals=8, layers=2, hub=.3)
        for m in (-1, 1):
            c.flower(x + m * 1.25, y, .21, .16, petals=6, layers=1, hub=.32)
    for cx, cy in ((W / 4, W / 2), (W * 3 / 4, 0), (W * 3 / 4, W)):
        motif(big, cx, cy)
    return big.z


def spiral_at(p, r0, r1, a0, turns, n=110):
    return trims.spiral(p[0], p[1], r0, r1, a0, turns, n)


def damask():
    S = 1024
    z = silkmask(5.0, S / 5.0)[:S, :S]
    px = S / 5.0
    on = (z > .012).astype(f32)
    nx, ny = slopes(np.where(z < -1, 0, z), px)
    lit = np.clip(.62 + 1.0 * (-nx * .45 + ny * .60) - .55 * np.clip(np.hypot(nx, ny) - .62, 0, 1), 0, 1)
    m = tiled_blur((on * (.22 + .78 * lit)).astype(f32), .6)[::-1]
    y, x = np.mgrid[0:S, 0:S]
    weft, warp = .5 + .5 * np.sin(y * TAU / 4 + x * TAU / 16), .5 + .5 * np.sin(x * TAU / 4)
    slub = field(S, 8, 400, .6, 20, 1, 4) * .035 + field(S, 2, 12, 1.2, 1, 1, 7) * .045
    col = mix(flat(S, [.112, .0118, .0150]), np.array([.232, .034, .037], f32), m) * (1 + slub)[..., None]
    save('damask', col, tiled_blur(m, 1.4) * 2.4 + np.where(m > .4, weft * .35, warp * .30), .45, .76 - .36 * m + .04 * field(S, 20, 300, .6, 1, 1, 8).clip(-1, 1), half=1)


def velvet():
    S = 512
    n, c = field(S, 40, 250, .3, 1, 1, 3), field(S, 2, 12, 1.4, 1, 1, 5)
    col = flat(S, [.165, .0120, .0240]) * (1 + .08 * n + .14 * c)[..., None]
    save('velvet', np.clip(col, 0, 1), n * .6, .32)


# ---- carpet ------------------------------------------------------------------------------------------
def yarn(z, px, colours, lit=(-.45, .55, .70), gain=1.0):
    """an ornament drawn in wool: its light and shade in a handful of dyed colours, dark to light"""
    nx, ny = slopes(np.where(z < -1, 0, z), px, False)
    nz = np.sqrt(np.maximum(0, 1 - nx * nx - ny * ny))
    s = np.clip(.5 + gain * (nx * lit[0] + ny * lit[1] + (nz - .8) * lit[2]), 0, .999)
    C = np.stack([lin(c) for c in colours])
    k = s * (len(C) - 1)
    i = np.floor(k).astype(int)
    f = np.clip((k - i - .5) * 3 + .5, 0, 1)[..., None]        # steps, a little softened
    return C[i] * (1 - f) + C[np.minimum(i + 1, len(C) - 1)] * f


GOLD = ['#3a2410', '#6d4a1e', '#a57a34', '#cfa758', '#ecd59a']
IVORY = ['#6b5a44', '#a08c6c', '#cdbb95', '#e6d8b6', '#f5ecd4']
ROSE = ['#4a0f18', '#85222f', '#b4505a', '#d68a88', '#efc3b8']
LEAF = ['#1c2a1a', '#34482a', '#566b3c', '#7f9156', '#aab57c']
BLUE = ['#1a2540', '#2f4568', '#547099', '#85a0bd', '#b7c8d6']


def blossom(c, x, y, R, seed=0):
    """a full rose seen from above"""
    r = np.random.default_rng(seed)
    for k, (n, q, w) in enumerate(((7, .66, .42), (6, .46, .36), (5, .28, .28), (3, .12, .20))):
        a0 = r.random() * TAU
        for i in range(n):
            a = a0 + i / n * TAU
            c.dome(x + math.cos(a) * R * q, y + math.sin(a) * R * q, R * w, R * w * .82, .10 * R * 3, 2.0, a, base=.05 * k * R * 3)


def rug():
    """a quarter of the Savonnerie carpet, from its middle (bottom left) to its corner; turned over for the other three"""
    from ornaments import spray, d
    S, W, H = 1536, 13.5, 12.25
    px = S / W
    C = flat(round(H * px), [0, 0, 0], S)
    HH = C.shape[0]
    Y, X = np.mgrid[0:HH, 0:S].astype(f32)
    X, Y = (X + .5) / px, (Y + .5) / px
    new = lambda: Relief(W, H, px=px, ground=-9)
    e = np.minimum(W - X, H - Y)                                  # from the edge inwards
    def lay(mask, colour):
        C[mask] = colour if not isinstance(colour, str) else lin(colour)
    def draw(c, cols, gain=1.25):
        m = c.z > -1
        C[m] = yarn(c.z, px, cols, gain=gain)[m]
        # a dark outline sets it off
        o = (rblur(m.astype(f32), 1.6, False) > .12) & ~m
        C[o] *= .55
    navy, wine = lin('#27397a'), lin('#86202f')
    lay(e < 99, navy)
    # the edge: a plain dark selvedge, a row of leaves, the broad border, a row of beads
    lay(e < 3.75, lin('#1a1213')); lay(e < 3.55, lin('#caa863')); lay(e < 3.47, wine); lay(e < .95, lin('#caa863')); lay(e < .87, navy); lay(e < .34, lin('#1a1213'))
    def runs(b, inset, cols, scale, flip=False, gain=1.25):
        """a band from the trims' library laid along both sides, mirrored where they meet the middle"""
        from PIL import Image as I
        h, w = round(b.z.shape[0] / b.px * scale * px), round(b.z.shape[1] / b.px * scale * px)
        z = np.asarray(I.fromarray(np.maximum(b.z, -.0)).resize((w, h), I.BILINEAR)) * scale
        z = z - z.min()
        z = np.tile(z, (1, 3))
        hb = h / px
        for side in (0, 1):
            L, D = (W, H) if side == 0 else (H, W)
            y0 = D - inset - hb
            n = round((L - inset) * px)
            j0 = round(y0 * px)
            zz = z[:, :n] if not flip else z[::-1, :n]
            m = zz > .015
            col = yarn(np.where(m, zz, 0), px, cols, gain=gain)
            if side == 0:
                T = C[j0:j0 + h, :n]
                keep = m & (np.arange(n)[None] / px < L - inset - (hb - np.arange(h)[:, None] / px) * 1.0)
            else:
                T = C[:n, j0:j0 + h].transpose(1, 0, 2)
                keep = m & (np.arange(n)[None] / px < L - inset - (hb - np.arange(h)[:, None] / px) * 1.0)
            T[keep] = col[keep]
    runs(trims.laurel(), .38, GOLD, .75)
    runs(trims.rinceau(), 1.02, GOLD, 1.90, gain=1.35)
    runs(trims.bead(), 3.56, IVORY, .66)
    # roses in the border's coils, and a square of its own at the corner
    lay((W - X < 3.47) & (H - Y < 3.47) & (e >= .95), navy)
    edge = ((np.abs(W - X - 3.47) < .05) & (H - Y < 3.47) & (e >= .95)) | ((np.abs(H - Y - 3.47) < .05) & (W - X < 3.47) & (e >= .95))
    lay(edge, lin('#caa863'))
    x, y = W - 2.21, H - 2.21
    c = new()
    for i in range(8):
        a = i / 8 * TAU
        c.leaf([(x + math.cos(a) * r, y + math.sin(a) * r) for r in (.2, .7, 1.16)], .30, .22, lobes=4, folds=.2, tip=.3)
    draw(c, IVORY)
    c = new()
    for i in range(8):
        a = (i + .5) / 8 * TAU
        c.leaf([(x + math.cos(a) * r, y + math.sin(a) * r) for r in (.2, .55, 1.02)], .16, .2, rib=.5)
    draw(c, GOLD)
    c = new(); blossom(c, x, y, .50, 3); draw(c, ROSE)
    # the field: a great medallion in the middle, a fan in the corner, scrolls and flowers between them
    FX, FY = W - 3.75, H - 3.75
    r = np.hypot(X, Y)
    lay(r < 5.35, lin('#caa863')); lay(r < 5.26, wine); lay(r < 4.05, lin('#caa863')); lay(r < 3.97, lin('#d9c9a0')); lay(r < 3.0, lin('#caa863')); lay(r < 2.92, navy)
    c = new()
    for i in range(0, 9):                                        # a wreath round the medallion
        a = i / 8 * TAU / 4
        for q in (-1, 1):
            p = np.array([math.cos(a), math.sin(a)]) * 4.65
            spray(c, p, a + q * 1.15, .80, .16, .2, -q * .9, 4)
    draw(c, GOLD)
    c = new()
    for i in range(0, 5):
        a = i / 4 * TAU / 4
        blossom(c, math.cos(a) * 4.65, math.sin(a) * 4.65, .36, i)
    draw(c, ROSE)
    c = new()
    for i in range(0, 13):
        a = i / 12 * TAU / 4
        c.leaf([(math.cos(a) * q, math.sin(a) * q) for q in (3.05, 3.45, 3.92)], .17, .2, rib=.5)
    draw(c, LEAF)
    c = new()
    for i in range(0, 7):
        a = i / 6 * TAU / 4
        c.leaf([(math.cos(a) * q, math.sin(a) * q) for q in (.5, 1.7, 2.85)], .42, .3, lobes=6, folds=.2)
    draw(c, IVORY)
    c = new(); blossom(c, 0, 0, .95, 9); draw(c, ROSE)
    q = np.hypot(X - FX, Y - FY)                                 # the corner fan
    inside = (X < FX) & (Y < FY)
    lay((q < 3.4) & inside, lin('#caa863')); lay((q < 3.31) & inside, wine); lay((q < 1.2) & inside, lin('#caa863')); lay((q < 1.12) & inside, navy)
    c = new()
    for i in range(0, 7):
        a = math.pi + i / 6 * TAU / 4
        c.leaf([(FX + math.cos(a) * k, FY + math.sin(a) * k) for k in (1.15, 2.2, 3.22)], .30, .26, lobes=5, folds=.2, tip=.3)
    c.z[~inside] = -9
    draw(c, GOLD)
    c = new(); blossom(c, FX - .42, FY - .42, .42, 4); c.z[~inside] = -9; draw(c, ROSE)
    # scrolls that leave the medallion's sides for the corners' fans
    for (p0, p1, p2, p3, s) in (((5.6, 1.0), (7.1, 1.7), (8.2, 2.7), (8.9, 4.0), 1), ((1.0, 5.6), (1.9, 6.6), (3.1, 7.4), (4.6, 7.9), -1)):
        c = new()
        P = trims.curve(p0, p1, p2, p3, n=120)
        c.stroke(P, [.05, .08, .07, .03], [.12, .16, .14, .08], 'gouge')
        for f, side, l in ((.12, 1, 1.1), (.30, -1, 1.2), (.48, 1, 1.15), (.66, -1, 1.05), (.84, 1, .85)):
            i = int(f * (len(P) - 1))
            t = math.atan2(*(P[min(i + 2, len(P) - 1)] - P[max(0, i - 2)])[::-1])
            spray(c, P[i], t + side * .7, l, .20, .22, -side * 1.2, 5)
        draw(c, GOLD)
        c = new()
        for f, side in ((.22, -1), (.58, 1), (.93, -1)):
            i = int(f * (len(P) - 1))
            t = math.atan2(*(P[min(i + 2, len(P) - 1)] - P[max(0, i - 2)])[::-1])
            b = P[i] + np.array([math.cos(t + side * 1.3), math.sin(t + side * 1.3)]) * .62
            for z in range(4):
                spray(c, b, t + z * 1.6, .55, .13, .15, .6, 0)
        c.z[(e < 3.75)] = -9
        draw(c, LEAF)
        c = new()
        for f, side in ((.22, -1), (.58, 1), (.93, -1)):
            i = int(f * (len(P) - 1))
            t = math.atan2(*(P[min(i + 2, len(P) - 1)] - P[max(0, i - 2)])[::-1])
            b = P[i] + np.array([math.cos(t + side * 1.3), math.sin(t + side * 1.3)]) * .62
            blossom(c, b[0], b[1], .30, int(f * 100))
        draw(c, ROSE)
    # wool: rows of knots, slow changes in the dye, a pile that leans here and there
    n1, ab, wear = field(S, 60, 700, .3, 1, 1, 3)[:HH], field(S, 1, 9, 1.2, .15, 1, 5)[:HH], field(S, 2, 14, 1.5, 1, 1, 8)[:HH]
    yy, xx = np.mgrid[0:HH, 0:S]
    knot = .5 + .5 * np.sin(xx * TAU / 4) * np.sin(yy * TAU / 4)
    C *= ((1 + .055 * ab) * (1 + .085 * n1) * (.86 + .20 * knot) * (1 + .05 * wear))[..., None]
    C = np.clip(C, 0, 1) * .62
    Image.fromarray((srgb(C[::-1]) * 255 + .5).astype(np.uint8)).resize((S, S), Image.LANCZOS).save(f'{OUT}/rug-c.png')
    print('rug gives back', C.reshape(-1, 3).mean(0).round(3), flush=True)


# ---- the table ----------------------------------------------------------------------------------------
def veneer():
    """a quarter of the round table's top, its middle bottom left: flame mahogany in wedges, a band of ebony
    inlaid with satinwood scrolls, brass lines and a cross-banded rim"""
    S = 1536
    y, x = np.mgrid[0:S, 0:S].astype(f32)
    x, y = (x + .5) / S, (y + .5) / S
    r, th = np.hypot(x, y), np.arctan2(y, x)
    G, Pq = timber(1024, 71, ribbon=1.6, wave=2.6)
    N = 24
    sec = np.floor(th / TAU * N)
    c = (sec + .5) / N * TAU
    u, v = x * np.cos(c) + y * np.sin(c), -x * np.sin(c) + y * np.cos(c)
    K = 760.
    flame = np.abs(v) * 1.5 + .55 * np.sqrt(np.maximum(u, 0))          # the grain feathers out from each wedge's spine
    g = G[np.mod(flame * K * .9 + 300, 1024).astype(int), np.mod((u - np.abs(v) * .9) * K * .55, 1024).astype(int)]
    p = Pq[np.mod(v * K + 300, 1024).astype(int), np.mod(u * K, 1024).astype(int)]
    A, B, D = '#42140b', '#8a3a1c', '#c4743a'
    col = mix(mix(flat(S, A), lin(B), ss(.10, .62, g)), lin(D), ss(.50, .98, g) * .75)
    col *= (.94 + .10 * (sec % 2))[..., None]
    joint = np.exp(-(np.abs(np.abs(v) - np.tan(TAU / N / 2) * u) * S / 1.2) ** 2)
    col *= (1 - .35 * joint)[..., None]
    rim = r > .905
    gg = G[np.mod(r * K * 1.7, 1024).astype(int), np.mod(th * 1700, 1024).astype(int)]
    gx = G[np.mod(th * 1500, 1024).astype(int), np.mod(r * K, 1024).astype(int)]
    col = np.where(rim[..., None], mix(flat(S, '#35100a'), lin('#8f4a22'), np.clip(gx * 1.15, 0, 1)), col)
    # the inlay: scrolls cut in satinwood, their folds drawn with fine dark lines
    b = trims.rinceau()
    z = np.maximum(b.z, 0)
    nx, ny = slopes(z, b.px)
    R0, R1 = .772, .892
    band = (r > R0) & (r < R1)
    n = 4                                                   # sheet widths round the whole circle: 8 units each
    zu, zv = np.mod(th / TAU * n, 1) * (z.shape[1] - 1), np.clip(((r - R0) / (R1 - R0) - .06) / .88, 0, 1) * (z.shape[0] - 1)
    zi, zj = zv.astype(int), zu.astype(int)
    on = (z[zi, zj] > .020) & band & (((r - R0) / (R1 - R0)) > .05) & (((r - R0) / (R1 - R0)) < .95)
    li = .5 + .42 * (-nx[zi, zj] * .5 + ny[zi, zj] * .6) - .5 * np.clip(np.hypot(nx[zi, zj], ny[zi, zj]) - .55, 0, 1)
    sat = mix(mix(flat(S, '#6d4016'), lin('#c08c44'), ss(.10, .50, li)), lin('#ecc884'), ss(.45, .95, li))
    sat *= (.92 + .16 * G[np.mod(zv * 2.1, 1024).astype(int), np.mod(zu * .6, 1024).astype(int)])[..., None]
    ebony = mix(flat(S, '#120a08'), lin('#2a1610'), np.clip(gg, 0, 1))
    cover = tiled_blur(on.astype(f32), .55)
    col = np.where(band[..., None], mix(ebony, sat, np.clip(cover * 1.4 - .2, 0, 1)), col)
    q = 1.0 / S
    brass = np.zeros((S, S), f32)
    for R, w in ((.899, .0036), (.766, .0036), (.744, .0015), (.968, .0018)):
        brass = np.maximum(brass, 1 - ss(w - q, w + q, np.abs(r - R)))
    col = mix(col, lin('#120907'), 1 - ss(.0036, .0036 + 2 * q, np.abs(r - .754)))
    col = mix(col, np.array([.78, .52, .20], f32), brass)
    ro = np.where(brass > .5, .26, .24 + .06 * p + .03 * field(S, 2, 24, 1.2, 1, 1, 5).clip(-1.5, 1.5))
    out = np.clip(col, 0, 1) * (1 - .22 * p * (1 - brass))[..., None]
    Image.fromarray((srgb(out[::-1]) * 255 + .5).astype(np.uint8)).save(f'{OUT}/veneer-c.png')
    rr = np.stack([ro, brass, np.zeros_like(ro)], -1)[::-1]
    rr = (rr[0::2, 0::2] + rr[1::2, 0::2] + rr[0::2, 1::2] + rr[1::2, 1::2]) / 4
    Image.fromarray((np.clip(rr, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/veneer-r.png')
    print('veneer gives back', out.reshape(-1, 3).mean(0).round(3), flush=True)


# ---- books, porcelain, the garden outside ---------------------------------------------------------------
def books():
    """sixteen bindings, 128 by 512 dots each; the titles come from words.png"""
    S = 1024
    words = np.asarray(Image.open(f'{OUT}/words.png').convert('L'), f32) / 255
    hide = ['#5e1717', '#1d2f52', '#2b4a30', '#a9773f', '#3a2015', '#7d1f2a', '#1f1614', '#8a5a2b', '#274550', '#cbb48a', '#6b2a18', '#4a1f3a', '#23385e', '#23385e', '#6e4a22', '#2f3d28']
    label = ['#1a1210', '#7a1c1c', '#7a1c1c', '#5a1518', '#7d1f2a', '#1a1210', '#7a1c1c', '#274a34', '#5a1518', '#7a1c1c', '#1a2440', '#1a1210', '#7a1c1c', '#7a1c1c', '#2a1410', '#7a1c1c']
    col, h, gilt = np.zeros((S, S, 3), f32), np.zeros((S, S), f32), np.zeros((S, S), f32)
    grain, wear = field(S, 60, 420, .4, 1, 1, 3), field(S, 2, 20, 1.3, 1, 1, 5)
    px = 128 / .30                                      # dots a unit
    y, x = np.mgrid[0:512, 0:128].astype(f32)
    u = (x - 63.5) / 64
    fl = [Relief(.30, .30, px=px, ground=0) for _ in range(4)]
    fl[0].flower(.15, .15, .085, .1, petals=8, layers=2, hub=.3)
    for a in range(4):
        t = a * TAU / 4
        fl[1].leaf([(.15 + math.cos(t) * r, .15 + math.sin(t) * r) for r in (.012, .05, .105)], .030, .1, rib=.6)
        fl[1].dome(.15 + math.cos(t + .785) * .055, .15 + math.sin(t + .785) * .055, .010, .010, .1)
        fl[2].stroke(trims.spiral(.15 + math.cos(t + .785) * .055, .15 + math.sin(t + .785) * .055, .040, .010, t, 1.2, 60), .0065, .1, 'round')
        fl[2].leaf([(.15 + math.cos(t) * r, .15 + math.sin(t) * r) for r in (.02, .06, .11)], .016, .1, rib=.5)
    for m in (-1, 1):
        fl[3].leaf(trims.curve((.15, .05), (.15 + m * .055, .09), (.15 + m * .085, .16)), .020, .1, rib=.5)
        fl[3].leaf(trims.curve((.15, .10), (.15 + m * .040, .15), (.15 + m * .055, .21)), .018, .1, rib=.5)
    fl[3].leaf([(.15, .05), (.15, .15), (.15, .25)], .022, .1, rib=.5)
    def cut(f):                                        # solid where it stands up, lines where it dips
        nx, ny = slopes(f.z, px, False)
        return np.clip(f.z * 60, 0, 1) * np.clip(1.5 - np.hypot(nx, ny) * 1.1, 0, 1)
    fl = [cut(f) for f in fl]
    for i in range(16):
        r0, c0 = (i // 8) * 512, (i % 8) * 128
        at = (slice(r0, r0 + 512), slice(c0, c0 + 128))
        C, H, G = flat(512, hide[i], 128), np.zeros((512, 128), f32), np.zeros((512, 128), f32)
        nb = (5, 4, 5, 5, 4, 5, 0, 5, 5, 4, 5, 5, 4, 4, 5, 5)[i]
        top, foot = 26, 486
        bands = [88, *np.linspace(188, foot - 74, nb - 1)] if nb else []
        line = lambda yy, w=1.3: np.exp(-((y - yy) / w) ** 4)
        for b in bands:                                  # cords under the leather
            H += 9 * np.maximum(0, 1 - ((y - b) / 8) ** 2) ** .5
            for q in (-13, 13):
                G = np.maximum(G, line(b + q))
        for b in (top - 12, top - 6, foot + 2, foot + 8):
            G = np.maximum(G, line(b))
        G = np.maximum(G, line(foot - 14, 1.2) + line(foot - 20, .9))
        w = words[at]
        L = ((y > 104) & (y < 172) & (np.abs(u) < .90)).astype(f32)
        C = mix(C, lin(label[i]), L * .92)
        for b in (106, 170):
            G = np.maximum(G, line(b, 1.5))
        H += L * 1.2
        rooms = [(a + b) / 2 for a, b in zip(bands[1:-1], bands[2:])] if nb else [250, 330, 410]
        f = fl[(i * 5 + i // 3) % 4]
        for m in rooms:
            m = round(m)
            if m < 200 or m > 470:
                continue
            z = f[::-1][:, :]
            a, b = z.shape
            y0, x0 = m - a // 2, 64 - b // 2
            G[y0:y0 + a, x0:x0 + b] = np.maximum(G[y0:y0 + a, x0:x0 + b], z)
        G = np.maximum(G, w)
        G = np.clip(G, 0, 1) * np.clip(.96 - .30 * np.clip(wear[at] - .4, 0, 2), .25, 1)
        C *= (1 + .07 * grain[at] + .10 * wear[at])[..., None] * (1 - .30 * np.abs(u) ** 3)[..., None]
        C = mix(C, C * 1.7 + .012, np.clip(H / 9, 0, 1) * .35)              # rubbed on the cords
        col[at] = mix(C, np.array([.80, .53, .20], f32), G)
        h[at], gilt[at] = H + grain[at] * .22 - G * .5, G
    ro = .52 + .05 * wear.clip(-1, 1) - .24 * gilt
    save('books', np.clip(col, 0, 1), h, .42, ro, gilt * .95, half=1)


def china():
    """painted porcelain, once round: garlands (0 to .5 up), blue with gilt scrolls (.5 to .75), a plate from rim to middle (.75 to 1)"""
    from ornaments import spray
    W, H = 1024, 512
    C = flat(H, [.80, .785, .75], W)
    def put(row, h, z, cols, px, gain=1.2):
        m = z > .012
        T = C[row:row + h]
        T[m] = yarn(np.where(m, z, 0), px, cols, gain=gain)[m]
    px = 256.
    line = lambda y, y0, w: np.abs(y - y0) < w
    yy = np.arange(H)[:, None] / px
    gold = lin('#c8963c')
    # garlands tied with ribbon
    B = {k: Relief(4.0, 1.0, wrap=True, px=px, ground=-9) for k in ('leaf', 'rose', 'bow')}
    rnd = np.random.default_rng(8)
    for i in range(4):
        x0 = i + .5
        for t in np.linspace(.10, .90, 22):
            x, y = i + t, .74 - .34 * math.sin(math.pi * t) ** 1.1
            a = -math.cos(math.pi * t) * .9
            for q in (-1, 1):
                spray(B['leaf'], (x, y), a + q * (1.0 + .5 * rnd.random()), .10 + .05 * rnd.random(), .024, .05, q * .4, 0)
        for t, r in ((.30, .050), (.42, .062), (.54, .068), (.66, .058), (.76, .045)):
            blossom(B['rose'], i + t, .74 - .34 * math.sin(math.pi * t) ** 1.1 + .012, r, i * 9 + int(t * 50))
        for m in (-1, 1):
            B['bow'].stroke(trims.curve((i, .78), (i + m * .055, .87), (i + m * .125, .85), (i + m * .10, .77), (i, .78), n=40), .013, .05, 'round')
            B['bow'].stroke(trims.curve((i, .77), (i + m * .03, .66), (i + m * .07, .58), (i + m * .05, .46), n=40), .011, .05, 'round')
    put(0, 256, B['leaf'].z, LEAF, px); put(0, 256, B['rose'].z, ROSE, px); put(0, 256, B['bow'].z, BLUE, px)
    # cobalt with a gilt scroll
    C[256:384] = lin('#16275c') * (1 + .10 * field(1024, 2, 30, 1.2, 1, 1, 4)[256:384, :, None])
    b = trims.rinceau()
    z = np.asarray(Image.fromarray(np.maximum(b.z, 0)).resize((1024, 112), Image.BILINEAR)) * .5
    m = z > .012
    T = C[264:376]
    T[m] = yarn(z, 128., ['#4a2f10', '#8f6424', '#c8963c', '#e8c878'], gain=1.2)[m]
    # the plate: gilt edge, a blue line, sprigs, white within
    P = {k: Relief(8.0, 1.0, wrap=True, px=128., ground=-9) for k in ('leaf', 'rose')}
    for i in range(12):
        x = (i + .5) * 8 / 12
        for a in (-.6, .0, .6, 2.5, 3.14, 3.7):
            spray(P['leaf'], (x, .62), a, .20, .045, .06, .3, 0)
        blossom(P['rose'], x, .62, .085, i)
    put(384, 128, P['leaf'].z, LEAF, 128.); put(384, 128, P['rose'].z, ROSE, 128.)
    for y0, w in ((.045, .030), (.93, .016), (.80 + .13, .012)):
        C[line(yy, y0, w)[:, 0] & (yy[:, 0] < 1)] = gold
    for y0, w, c in ((1.5 + .965, .035 * .5, gold), (1.5 + .92, .008, lin('#22408a')), (1.5 + .30 * .5, .006, gold)):
        k = np.abs(yy[:, 0] - (1.5 + (y0 - 1.5) * .5)) < w * .6
        C[k] = c
    Image.fromarray((srgb(np.clip(C, 0, 1)[::-1]) * 255 + .5).astype(np.uint8)).save(f'{OUT}/china-c.png')
    print('china', flush=True)


def garden():
    """the garden by moonlight that rooms/salon/garden.py renders, under a night sky with clouds, stars and the moon"""
    G = np.load(f'{OUT}/garden.npy').astype(f32)                   # colour times cover, and cover
    H, W = G.shape[:2]
    R = np.random.default_rng(11)
    Y, X = np.mgrid[0:H, 0:W].astype(f32)
    per = W / 150                                                  # picture dots a degree
    lat, lon = 28 - Y / per, X / per - 75
    t = np.clip(1 - lat / 28, 0, 1)
    stops = [(0, '#060d26'), (.45, '#122a5c'), (.80, '#2c4f8c'), (1, '#5f7fb4')]
    A = np.stack([np.interp(t, [q[0] for q in stops], [lin(q[1])[k] for q in stops]) for k in range(3)], -1).astype(f32)
    d = np.hypot(lon + 36, lat - 20) * per
    A += (np.exp(-(d / 60) ** 1.2) * .60 + np.exp(-d / 330) * .13)[..., None] * np.array([.75, .87, 1.0], f32)
    cl = field(2048, 2, 60, 1.55, 3.2, 1.0, 4)[:H]
    cl = np.clip((cl + .20) * .60, 0, 1) * ss(1, 12, lat) * ss(30, 22, lat)
    A = mix(A, A * .55 + np.array([.55, .66, .84], f32) * (.10 + .95 * np.exp(-d / 260))[..., None], cl * .80)
    st = np.zeros((H, W), f32)
    n = 520
    st[(R.random(n) ** 1.5 * H * .42).astype(int), (R.random(n) * W).astype(int)] = R.random(n) ** 2 * 5
    A += (rblur(st, .55) * 1.7 * (1 - cl) * ss(0, 6, lat))[..., None]
    A = np.where((d < 26)[..., None], np.array([1.7, 1.78, 1.9], f32) * (1 - .30 * np.clip(field(2048, 40, 260, 1.4, 1, 1, 6)[:H], 0, 1))[..., None], A)
    # the lamps' glow in the damp air
    c = G[..., :3] * 1.55
    hot = np.maximum(c - .9, 0)
    hot = np.minimum(hot, 6)
    c = c + sum(np.stack([rblur(hot[..., k], q, False) for k in range(3)], -1) * g for q, g in ((2, .30), (9, .55), (34, .50)))
    A = A * (1 - G[..., 3:]) + c
    A = np.where(A < .7, A, .7 + (1 - np.exp(-(A - .7) / .42)) * .30)          # bright things round off softly
    Image.fromarray((srgb(np.clip(A, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/garden-c.png')
    print('garden', flush=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[2:]:
        globals()[n]()
