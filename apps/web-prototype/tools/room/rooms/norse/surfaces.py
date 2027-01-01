"""What the Norse Fireside is made of: python3 rooms/norse/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.93, .62, .25], f32)
STUFFS = ['oak', 'birch', 'cut', 'rope', 'iron', 'fur', 'bronze', 'bone', 'gold', 'silver', 'red', 'ochre', 'apple', 'soot', 'wool', 'leather']      # as in ../norse.js; the hound of Stonehenge wears fields 5 and 13


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def cured(N, seed, dark='#2c190e', light='#8a5a34', W=None, along=9):
    """oak that has hung in hearth smoke, its grain along x: colour and height"""
    W = W or N
    g, f, h = field(N, 2, 16, 1.3, along, 1, seed, W), field(N, 8, 60, 1.0, along * 1.6, 1, seed + 1, W), field(N, 90, 500, .4, along * 2.6, 1, seed + 2, W)
    crack = np.exp(-np.abs(field(N, 2, 22, 1.1, along * 1.5, 1, seed + 3, W) + .10 * h) * 30) * ss(.5, 1.6, field(N, 1, 7, 1.2, 1.4, 1, seed + 4, W))
    c = mix(flat(N, dark, W), lin(light), np.clip(.44 + .17 * g + .12 * f + .07 * h, 0, 1)) * (1 - .62 * crack)[..., None]
    return c, g * .5 + f * .6 + h * .34 - crack * 3.0, crack


def wood():
    """boards split and dressed with an axe, standing or lying side by side: they run down the picture, four abreast"""
    N, W = 1024, 256
    y, x = np.mgrid[0:N, 0:N].astype(f32)
    r = np.random.default_rng(21)
    c, h, k = cured(N, 31)
    c2, h2, _ = cured(N, 41)
    C, H = np.zeros((N, N, 3), f32), np.zeros((N, N), f32)
    for i in range(4):
        s, d, e = np.s_[i * W:(i + 1) * W], int(r.integers(0, N)), int(r.integers(0, N))
        a, b = (c, h) if i % 2 else (c2, h2)
        q = np.roll(np.roll(a, d, 1), e, 0)[:W].transpose(1, 0, 2) * r.uniform(.78, 1.22)
        C[:, s], H[:, s] = q, np.roll(np.roll(b, d, 1), e, 0)[:W].T
    # knots: the grain runs round them
    for _ in range(9):
        i, ky, kx = int(r.integers(0, 4)), r.uniform(0, N), r.uniform(.25, .75)
        dx, dy = x - (i + kx) * W, (y - ky + N / 2) % N - N / 2
        q = np.hypot(dx, dy * .62) / r.uniform(11, 21)
        m = ss(1.25, .85, q)
        C = mix(C, lin('#1f1009') * (1 + .8 * (np.sin(q * 15) * .5 + .5))[..., None], m * .85)
        C *= (1 - .32 * np.exp(-((q - 1.25) / .30) ** 2))[..., None]
        H = H - 1.6 * m + 1.2 * np.exp(-((q - 1.4) / .5) ** 2)
    # the axe's flat bites, one row beside the other
    cell_y = y + r.uniform(0, 128, 4).astype(f32)[np.floor(x / W).astype(int)] + 22 * np.sin(np.pi * np.mod(x, W) / W) + 9 * field(N, 2, 10, 1.2, 1, 1, 51)
    bite = np.mod(cell_y, 128) / 128
    H += (np.sin(np.pi * bite) - .6) * 2.6 * (1 + .3 * field(N, 1, 6, 1, 1, 1, 52))
    C *= (1 + .10 * (np.sin(np.pi * bite) - .5))[..., None]
    e = np.minimum(np.mod(x, W), W - np.mod(x, W)) + 1.6 * field(N, 2, 20, 1.2, .3, 1, 53)
    seam = ss(7, 1.5, e)
    H = H - 9 * ss(10, 1, e)
    soot = ss(-.6, 1.8, field(N, 1, 5, 1.5, 1, 1, 54))
    C = C * (1 - .86 * seam)[..., None] * (1 - .16 * soot)[..., None]
    save('wood', np.clip(C, 0, 1), H, .75, np.clip(.62 + .05 * field(N, 8, 60, 1, 1, 1, 55) + .22 * seam, 0, 1), np.clip(1 - .6 * seam, 0, 1), half=1)


def art():
    """carved oak, painted with ochre, red lead, chalk, soot and blue woad; the paint is worn from what stands proud. Woven wool"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2, n3 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532), field(N, 80, 600, .5, 1, 1, 533)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    wool = at(0, 672, 2048, 352) | at(760, 1528, 600, 520)
    boards = at(0, 1200, 1920, 320)
    g, gh, crack = cured(N, 541)
    g = np.where(boards[..., None], g.transpose(1, 0, 2), g)                                              # the shields' boards stand upright
    gh = np.where(boards, gh.T, gh)
    black, deep = like(p, '#17100c', .0055), like(p, '#2c190d', .012)
    timber = np.maximum(np.maximum(like(p, '#4a2c18', .03), deep), like(p, '#6a4122', .03)) * (1 - black)
    leaf = ss(.10, .05, np.abs(p - lin('#f0c050')).max(-1)) * ~wool
    iron = like(p, '#4a4a4e', .03) * boards
    q = blur(proud, 1.4) * .55 + blur(proud, 4.2) * .45
    h = np.where(wool, 0, q * 7.5) - blur(cut, 1.0) * np.where(wool, 0, 3.4) - blur(sunk, 1.6) * 4.5 + np.where(wool, 0, gh * .55)
    rim = np.clip(h - blur(h, 5), 0, None)
    worn = np.clip(ss(.7, 2.2, n2 + .55 * n1 + .35 * rim) * .85 + ss(1.6, 2.6, n3 + .5 * n2) * .35, 0, 1) * (~wool) * (1 - leaf)
    thick = p * (1 + .07 * n1 + .05 * n2 + .03 * n3)[..., None] * (.90 + .10 * np.clip(g.mean(-1) / g.mean(), .3, 1.6))[..., None]
    c = mix(thick, g * (1.1 - .72 * deep)[..., None], np.clip(np.maximum(timber, worn * .72), 0, 1))
    c = mix(c, GILT * (1 + .06 * n2 + .05 * n1)[..., None], leaf * (1 - .5 * ss(1.4, 2.4, n2)))
    # wool: warp and weft, a thread is two dots wide
    warp = np.sin(np.pi * x / 2.0) * np.where(y // 2 % 2 == 0, 1, -1)
    c = np.where(wool[..., None], p * (1 + .10 * n1 + .10 * n3 + .10 * warp)[..., None] * (1 - .16 * ss(.6, 2.2, n1 + .3 * n2))[..., None], c)
    h = np.where(wool, warp * .7 + n3 * .35, h)
    low = np.clip((blur(h, 8) - h) * .075, 0, .6) * ~wool
    c = c * (1 - low)[..., None]
    r = np.where(wool, .93, .60 + .08 * worn + .04 * n2.clip(-1, 1) - .32 * leaf + .10 * timber)
    r = np.where(iron > .5, .42, r)
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), np.clip(leaf * (1 - .4 * ss(1.2, 2.4, n2)) + iron * .8, 0, 1), half=1)


def table():
    """one oak of four hundred years, planed, waxed with bees' wax by a thousand sleeves"""
    p, (sunk, proud, cut) = paint('table'), worked('table')
    N = len(p)
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, 631), field(N, 8, 90, 1.0, 1, 1, 632), field(N, 60, 500, .5, 1, 1, 633)
    a, ah, ak = cured(N, 641, '#5a3218', '#b67b45', None, 7)
    b, bh, bk = cured(N, 651, '#4b2914', '#9c6638', None, 7)
    y = np.arange(N)
    U = N / 11.5
    planks = np.array([0, 1.42, 2.95, 4.35, 5.80, 7.15, 9.4]) * U
    i = np.clip(np.searchsorted(planks, y, 'right') - 1, 0, 5)
    r = np.random.default_rng(5)
    c, h, crack = np.zeros((N, N, 3), f32), np.zeros((N, N), f32), np.zeros((N, N), f32)
    for j in range(6):
        s, d, t = i == j, int(r.integers(0, N)), r.uniform(.86, 1.14)
        A, H, K = (a, ah, ak) if j % 2 else (b, bh, bk)
        c[s], h[s], crack[s] = np.roll(A, d, 1)[s] * t, np.roll(H, d, 1)[s], np.roll(K, d, 1)[s]
    plain = np.maximum(like(p, '#7a4e2a', .02), like(p, '#6a4122', .02))
    deep = like(p, '#2c190d', .012)
    leaf = ss(.10, .05, np.abs(p - lin('#f0c050')).max(-1))
    iron = like(p, '#4a4a4e', .02)
    q = blur(proud, 1.2) * .55 + blur(proud, 3.4) * .45
    H = q * 5.5 - blur(cut, .9) * 2.8 - blur(sunk, 1.4) * 3.6 + h * .30 * plain
    worn = ss(.9, 2.3, n2 + .5 * n1 + .25 * np.clip(H - blur(H, 5), 0, None)) * (1 - leaf) * (1 - plain)
    k = mix(p * (1 + .07 * n1 + .05 * n2 + .03 * n3)[..., None], c * .85, np.clip(worn * .65 + deep * .5, 0, 1))
    k = mix(k, c * (p.mean(-1) / lin('#70482a').mean()).clip(.55, 1.15)[..., None], plain)
    k = mix(k, GILT * (1 + .06 * n2)[..., None], leaf)
    k *= (1 - np.clip((blur(H, 7) - H) * .08, 0, .55))[..., None] * (1 - .10 * ss(.8, 2.2, n1))[..., None]
    rough = np.where(plain > .5, .40 + .06 * n2.clip(-1, 1) + .05 * h.clip(-2, 2) + .10 * ss(.8, 2.0, n1), .50 + .08 * worn) - .22 * leaf
    save('table', np.clip(k, 0, 1), H, 1.0, np.clip(rough, .08, 1), np.clip(leaf * .95 + iron * .8, 0, 1), half=1)


# ---- hides ----------------------------------------------------------------------------------------------------------------
# A hide is four sheets one above the other, each with fewer hairs: OUT/fur holds two of them side by side, a reindeer's
# and a bear's, their sheets from left to right in 4 x 2 fields of 384 dots.
M = 384


def hide(seed, colour, long):
    """hair combed from the spine down to the sides and back to the tail, seen from above; four sheets (colour, cover)"""
    v, u = (np.mgrid[0:M, 0:M].astype(f32) + .5) / M * 2 - 1                                              # u across, v from the neck (-1) to the tail (1)
    A = np.arctan2(u, -v)
    # its outline: neck, four legs spread, a stub of a tail
    bump = lambda a, w: np.exp(-((np.angle(np.exp(1j * (A - a)))) / w) ** 2)
    R = .60 + .22 * bump(0, .26) + .32 * (bump(.80, .17) + bump(-.80, .17)) + .30 * (bump(2.42, .17) + bump(-2.42, .17)) + .20 * bump(np.pi, .12) + .02 * np.sin(A * 7 + seed) + .012 * np.sin(A * 17 + 2 * seed)
    d = R - np.hypot(u, v)                                                                              # how far inside
    fx, fy = u * .9 + .06 * np.sin(v * 9 + seed), .55 + .25 * np.abs(v)
    n1, n2 = field(M, 2, 9, 1.3, 1, 1, seed), field(M, 9, 40, 1.0, 1, 1, seed + 1)
    fx, fy = fx + .20 * n1, fy + .16 * n2
    l = np.hypot(fx, fy) + 1e-6
    fx, fy = fx / l, fy / l
    rg = np.random.default_rng(seed)
    dots = rg.random((M, M)).astype(f32)
    y, x = np.mgrid[0:M, 0:M].astype(f32)
    # each hair is smeared along the way it lies
    acc, wt, X, Y, dd = np.zeros((M, M), f32), 0, x.copy(), y.copy(), np.zeros((M, M), f32)
    for i in range(long):
        a, b = np.round(Y).astype(int) % M, np.round(X).astype(int) % M
        k = 1 - i / long
        acc += dots[a, b] * k
        dd = np.maximum(dd, d[a, b] * 0 + 0)
        wt += k
        X, Y = X - fx[a, b], Y - fy[a, b]
    hair = acc / wt
    hair = (hair - hair.mean()) / hair.std()
    root = d[np.round(Y + fy * long * .5).astype(int) % M, np.round(X + fx * long * .5).astype(int) % M]        # a hair is there if its root is on the hide
    tufts = field(M, 5, 26, .9, 1, 1, seed + 3)
    out = []
    for j, (lim, grow) in enumerate([(-9, .012), (-.35, .020), (.30, .026), (.95, .032)]):
        cover = np.where(j == 0, ss(-.004, .010, d), ss(lim - .25, lim + .25, hair + .30 * tufts)) * ss(-.006 - .4 * grow, .006, root + .3 * grow)
        c = colour(u, v, hair, n1, n2, R, d) * (.38 + .24 * j)
        out.append((c, cover))
    return out


def fur():
    def deer(u, v, h, n1, n2, R, d):          # brown back, a paler mane and sides, white towards the belly
        t = np.clip(np.abs(u) * 1.25 + .16 * n1 + .05 * h, 0, 1)
        c = mix(flat(M, '#4e3826') * (1 + .16 * h)[..., None], lin('#a48a6c'), ss(.18, .52, t))
        c = mix(c, lin('#e9dfcb') * (1 + .10 * h)[..., None], ss(.50, .74, t))
        return mix(c, lin('#d8cbb2') * (1 + .12 * h)[..., None], ss(-.42, -.80, v + .08 * n1) * .8)

    def bear(u, v, h, n1, n2, R, d):
        return mix(flat(M, '#2a1a10'), lin('#8a5c34'), np.clip(.34 + .20 * h + .16 * n1 + .10 * n2, 0, 1))
    C, K = np.zeros((2 * M, 4 * M, 3), f32), np.zeros((2 * M, 4 * M), f32)
    for i, a in enumerate((hide(11, deer, 15), hide(23, bear, 20))):
        for j, (c, k) in enumerate(a):
            s = np.s_[i * M:(i + 1) * M, j * M:(j + 1) * M]
            C[s], K[s] = c, k
    a = np.concatenate([np.clip(S.srgb(np.clip(C, 0, 1)), 0, 1), K[..., None]], -1)
    Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA').save(f'{OUT}/fur.png')
    stuffs.cutouts(f'{OUT}/fur.png', 'fur', OUT, .88)


def snow():
    """the slope before the gate: snow a day old, blown off the stones and the frozen grass here and there. Twelve units"""
    N = 1024
    n1, n2, n3, n4 = field(N, 1, 6, 1.6, 1, 1, 701), field(N, 6, 40, 1.2, 1, 1, 702), field(N, 40, 200, .6, 1, 1, 703), field(N, 150, 500, .2, 1, 1, 704)
    drift = field(N, 3, 22, 1.3, 1, 3.2, 705)
    bare = ss(.75, 1.25, n1 * .8 + n2 * .7)
    blades = np.clip(field(N, 60, 400, .3, 1, 6, 706) * .5 + .5, 0, 1)
    ground = mix(flat(N, '#2a2418'), lin('#8a7a4e'), blades * .75) * (1 + .2 * n3)[..., None]
    rocks = ss(.9, 1.1, field(N, 5, 16, .8, 1, 1, 707)) * bare
    ground = mix(ground, lin('#6c6c70') * (1 + .14 * n3 + .08 * n4)[..., None], rocks)
    c = mix(lin('#e4ebf4') * (1 + .03 * drift + .025 * n4)[..., None], ground, bare)
    h = (1 - bare) * (3.5 + drift * 1.1 + n2 * 1.0) + n4 * .25 + rocks * 4 + bare * blades * 1.2
    low = np.clip((blur(h, 8) - h) * .06, 0, .4)
    save('snow', np.clip(c * (1 - low)[..., None], 0, 1), h, 1.0, np.clip(np.where(bare > .5, .92, .62 + .06 * n4), 0, 1), 1 - low, half=1)


def mist():
    """smoke that hangs under the roof: how dense it is; repeats sideways"""
    H, W = 256, 1024
    y = (np.arange(H, dtype=f32) / H)[:, None]
    a, b = field(W, 2, 9, 1.6, 2.6, 1, 1)[:H], field(W, 5, 40, 1.4, 2.6, 1, 2)[:H]
    d = ss(0, .35, y) * ss(0, .35, 1 - y) * np.clip(.50 + .26 * a + .14 * b, 0, 1)
    save('mist', None, None, 1, np.clip(d, 0, 1).astype(f32), np.zeros((H, W), f32))


def ripple():
    """the fjord on a still night: a slow swell, small crossed waves on it"""
    N = 256
    h = field(N, 1, 5, .8, 1, 2.2, 391) * 1.6 + field(N, 4, 18, 1.0, 1, 1.6, 392) * .9 + field(N, 16, 70, 1.1, 1, 1, 393) * .35
    save('ripple', None, h, 1.0)


def plants():
    stuffs.cutouts(f'{ART}/plants.png', 'plants', OUT, .80)


def things():
    n1, n2, n3, x, y, Q, T = stuffs.n1, stuffs.n2, stuffs.n3, stuffs.x, stuffs.y, stuffs.M, stuffs.S
    dull = lambda c, d, r=.7, k=.5: lambda: (mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * k) * (1 + .05 * n2 + .04 * n3)[..., None], n1 * .5 + n2 * .4 + n3 * .3, r, 0)
    T['oak'] = lambda: stuffs.grain('#33200f', '#7d5330', 6, 21, .62)
    T['birch'] = lambda: stuffs.grain('#b9935f', '#e6cb98', 7, 25, .55)

    def cut():          # the end of a log: rings, and cracks from its heart
        d, a = np.hypot(x - .5, y - .5) * 2 + .02 * n1, np.arctan2(y - .5, x - .5)
        crack = sum(np.exp(-np.abs(np.angle(np.exp(1j * (a - b)))) * 40 * np.maximum(d, .1)) * ss(.75, .1, d) for b in (.4, 2.3, 4.4))
        ring = np.sin(6.2832 * d * 14)
        return mix(mix(flat(Q, '#8a6238'), lin('#c79a62'), ring * .5 + .5), lin('#2a1a10'), np.clip(ss(.84, .98, d) + crack * .8, 0, 1)) * (1 + .05 * n2)[..., None], ring * .8 + n2 * 1.2 - crack * 4, .8, 0
    T['cut'] = cut

    def coat():
        f = field(Q, 16, 120, .4, 1, 5, 73)
        return mix(flat(Q, '#4a3a2c'), lin('#a08a6c'), np.clip(.45 + .28 * f, 0, 1)) * (1 + .06 * n1)[..., None], f * 1.4, .9, 0
    T['fur'] = coat
    T['bone'] = dull('#e2d3b2', '#b39a70', .45, .7)

    def worn(c, d):     # paint on carved oak, rubbed through here and there
        def f():
            g, gh, gr, _ = stuffs.grain('#33200f', '#7d5330', 6, 21, .62)
            k = ss(1.0, 1.9, n2 + .6 * n1 + .3 * n3)
            return mix(mix(flat(Q, c), lin(d), ss(-1.2, 1.6, n1) * .6) * (1 + .05 * n3)[..., None], g, k * .85), gh * .5 + n3 * .3 - k * 1.2, .60 + .06 * k, 0
        return f
    T['red'], T['ochre'] = worn('#a8321e', '#7c2214'), worn('#d8a23c', '#b57c26')
    T['apple'] = lambda: (mix(mix(flat(Q, '#c9b54a'), lin('#b5301f'), ss(-1.1, .9, field(Q, 1, 4, 1.4, 1, 1, 88))), lin('#ecd88a'), ss(1.6, 2.4, n3) * .5), n2 * .1, .28, 0)
    T['wool'] = lambda: stuffs.woven('#dccfb2', 40)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('wood', 'art', 'table', 'snow', 'fur', 'mist', 'ripple', 'plants', 'things'):
        globals()[n]()
