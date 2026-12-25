"""The picture over the piano: a troika races home through the snow on a winter's evening.
    /opt/bv/bin/python rooms/winter/painting.py OUT ART SAMPLES SCALE      -> OUT/troika.png (ART as for far.py)"""
import math, os, sys
import numpy as np
from PIL import Image
import bpy
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import church
import dancers as D
import folk
import far                                                            # its materials
import town as T
import vista as W
from fronts import M, repeat
from vista import Kit, mesh, spun, tube, f32, TAU

VIEW, SIZE = (-23.0, 23.0, -11.0, 17.0), (1280, 800)
AZ, UP = math.radians(58), math.radians(9)
S_ = {}
SUN = (math.sin(AZ) * math.cos(UP), math.sin(UP), -math.cos(AZ) * math.cos(UP))


def put(me, x, z, turn=0.0, size=1.0, y=0.0):
    return W.put(me, (x, y, z), turn, size, (0, 0), 'art')


def troika():
    """as town.sleigh, for the eye close by: horses with manes, faces, furs, a rug of bearskin"""
    k, e = Kit(M), T.sleigh(0, 'red', people=False, horses=())
    for j, (x, coat, hair) in enumerate(((-.98, (.27, .095, .035), (.040, .022, .014)), (0, (.62, .60, .57), (.40, .38, .36)), (.98, (.030, .024, .024), (.014, .012, .012)))):
        H = folk.steed('trot' if j == 1 else 'gallop', j, .020)
        P = [(*H['body'], M['hide'], dict(smooth=True, col=np.broadcast_to(np.array(coat, float), H['body'][0].shape))), (*H['dark'], M['black'], dict(smooth=True)), (*H['hair'], M['hide'], dict(smooth=True, col=np.broadcast_to(np.array(hair, float), H['hair'][0].shape)))]
        loop = lambda c, a, b, tilt, r, stuff: P.append((*tube([(a * math.cos(q), c[1] + b * math.sin(q), c[2] + tilt * math.sin(q)) for q in np.linspace(0, TAU, 25)], r, 7), M[stuff], dict(smooth=True)))
        loop((0, 1.50, .72), .205, .34, -.16, .050, 'red')            # the collar with its gilt studs, the girth, the straps
        P.append((*repeat(T.BALL[0] * .024, T.BALL[1], [(.255 * math.cos(q), 1.50 + .39 * math.sin(q), .745 - .18 * math.sin(q)) for q in np.linspace(0, TAU, 19)[:-1]]), M['gold'], dict(smooth=True)))
        loop((0, 1.23, .06), .285, .325, 0, .022, 'red')
        loop((0, 1.22, -.42), .285, .335, 0, .020, 'red')
        loop((0, 1.80, 1.30), .092, .085, .075, .012, 'red')          # the bridle
        for s in (-1, 1):
            P.append((*tube([(s * .092, 1.76, 1.32), (s * .100, 1.96, 1.08), (s * .062, 2.08, 1.02)], .012, 5), M['red'], dict(smooth=True)))
            P.append((*tube([(s * .25, 1.32, .66), (s * .30, 1.24, 0), (s * .29, 1.22, -.60), (s * .30, 1.10, -1.4), (s * .30, .85, -2.3)], .018, 5), M['wood'], dict(smooth=True)))
            P.append((*tube([(s * .092, 1.76, 1.33), (s * .26, 1.62, .4), (s * .20, 1.72, -.6), (s * .10 - x * .5, 1.86, -2.3)], .010, 4), M['black'], dict(smooth=True)))
        P.append((*T.at((T.BALL[0] * [.045, .13, .045], T.BALL[1]), 0, 2.26, .98), M['red'], dict(smooth=True)))      # a plume
        k.more += W.turned(P, (-.20, 0, .20)[j], (x, 0, 2.75 + (.18 if j == 1 else 0)), 1.0)
    for r_, s_, c in ((.075, 0, 'red'), (.030, .06, 'gold'), (.030, -.06, 'gold')):      # the bow over the middle one, painted, with bells
        k.shape(c, *tube([(.46 * math.cos(q) * (1 + .12 * math.sin(q)), 1.36 + 1.42 * math.sin(q) ** .8, 3.62 + s_) for q in np.linspace(.02, math.pi - .02, 27)], r_, 8))
    k.shape('gold', *repeat(T.BALL[0] * .062, T.BALL[1], [(q, 2.42 - abs(q) * .5, 3.64) for q in (-.22, 0, .22)]))
    # those in the sleigh: a lady in white furs, an officer in a fur cap, the coachman with his reins
    who = lambda parts, skip, turn, at_: W.turned([(v, f, S_[s], o) for n, (v, f, s, o) in enumerate(parts) if n not in skip], turn, at_, 1.0)
    man = D.gent((((-.30, 1.16, .16), (-.12, 1.10, .46)), ((.30, 1.16, .16), (.12, 1.10, .46))), 'blue', 41, .018)
    k.more += who(man, (1, 2), 0, (0, .10, .30))
    k.more += who(D.gent('rest', 'white', 42, .018), (1, 2), -.15, (.30, -.02, -1.02)) + who(D.lady('rest', (.80, .78, .74), 43, .018), (4,), .18, (-.30, .04, -1.02))
    FUR = spun([(.02, .20), (.08, .20), (.112, .15), (.120, .05), (.100, -.02)], 20)
    cap = lambda x, y, z, s, stuff: k.shape(stuff, *T.at((np.asarray(FUR[0]) * s, FUR[1]), x, y, z))
    cap(0, 1.80, .31, 1.0, 'red'), cap(.30, 1.68, -1.02, 1.0, 'fur'), cap(-.30, 1.625, -1.02, .95, 'fur3')
    for x, y, z, stuff in ((0, 1.57, .32, 'fur'), (.30, 1.46, -1.0, 'fur'), (-.30, 1.42, -1.0, 'fur3')):
        k.shape(stuff, *repeat(T.BALL[0] * [.075, .062, .075], T.BALL[1], [(x + .135 * math.cos(q), y + .02 * math.sin(3 * q), z + .11 * math.sin(q)) for q in np.linspace(0, TAU, 13)[:-1]]))
    k.shape('beard', *T.at((T.BALL[0] * [.075, .12, .07], T.BALL[1]), 0, 1.66, .385))
    k.shape('fur3', *T.at((T.BALL[0] * [.15, .10, .10], T.BALL[1]), -.27, 1.08, -.76))
    k.shape('fur', *repeat(T.BALL[0] * [.10, .085, .10], T.BALL[1], [(x, .98 - .10 * abs(z + .75) - .06 * x * x + .02 * math.sin(x * 21 + z * 17), z) for x in np.linspace(-.60, .60, 13) for z in np.linspace(-1.02, -.35, 7)]))
    return mesh('troika', k.parts()), e


def ground(x, z):
    """a white plain with a track across it"""
    road = np.abs((z + 9.3) * .80 + (x - 1.2) * .62)
    return .35 * np.sin(x * .11 + 1) * np.sin(z * .07) * np.clip((-z - 12) / 30, 0, 1) + .05 * np.sin(x * 1.3 + z * .4) * np.clip(road / 3, 0, 1) - .10 * np.exp(-(((road - .62) / .13) ** 2)) + .30 * np.clip((road - 1.6) / 2, 0, 1) * (1 + .4 * np.sin(x * .9 + z * .7))


def birch(seed, h):
    r, k = np.random.default_rng(seed), Kit(M)
    y = np.linspace(0, h, 46)
    X = np.cumsum(r.normal(0, .018, 46)) + .05 * np.sin(y * .7 + seed)
    P = np.stack([X, y, np.cumsum(r.normal(0, .015, 46))], 1)
    V, F = tube(P, .125 * (1 - y / h) ** .8 + .012, 9)
    dark = (np.repeat(r.random(46), 9) < .30) & (r.random(len(V)) < .62) | (V[:, 1] < .5)
    k.shape('paint', V, F, col=np.where(dark[:, None], (.05, .045, .045), (.74, .71, .69)))
    for i in range(34):                                               # boughs that hang, hoarfrost on every twig
        t = .28 + .68 * (i / 33) ** .85
        a, l = r.uniform(0, TAU), h * (.26 * (1.12 - t) + .04)
        o = np.array([np.interp(t * h, y, P[:, 0]), t * h, np.interp(t * h, y, P[:, 2])])
        q = np.linspace(0, 1, 7)[:, None]
        d = np.array([math.cos(a), 0, math.sin(a)])
        B = o + d * l * q ** .9 + np.array([0, 1, 0]) * (l * .75 * q - l * .70 * q ** 2.4)
        k.shape('bark', *tube(B, .022 * (1.15 - q[:, 0]), 4))
        for j in range(13):
            b = B[1 + r.integers(6)] + r.normal(0, .03, 3)
            g = r.uniform(.35, .95) * (.5 + .5 * (1 - t))
            k.shape('rime', *tube([b, b + d * g * .35 + (r.normal(0, .1), -.25 * g, r.normal(0, .1)), b + d * g * .5 + (r.normal(0, .14), -g, r.normal(0, .14))], [.013, .011, .004], 3))
    return k.mesh('birch')


def izba(seed):
    """a house of logs under a thick white roof"""
    r, k = np.random.default_rng(seed), Kit(M)
    for i in range(11):
        k.shape('wood', *tube([(-2.7, .15 + i * .26, 2.0), (2.7, .15 + i * .26, 2.0)], .14, 6)).shape('wood', *tube([(2.5, .15 + i * .26, 2.2), (2.5, .15 + i * .26, -4.2)], .14, 6)).shape('wood', *tube([(-2.5, .15 + i * .26, 2.2), (-2.5, .15 + i * .26, -4.2)], .14, 6))
    V = np.array([(-3.1, 2.75, 2.5), (0, 5.3, 2.5), (3.1, 2.75, 2.5), (-3.1, 2.75, -4.5), (0, 5.3, -4.5), (3.1, 2.75, -4.5)])
    k.shape('wood', V, np.array([(0, 2, 1)]), False)
    for e in (0, .32):
        q = V + (0, e, 0)
        q[[0, 2, 3, 5], 0] *= 1 + e * .15
        k.shape('snow', q, np.array([(1, 0, 3, 4), (1, 4, 5, 2)]), False)
    k.shape('snow', *tube([(-3.2, 2.90, 2.5), (0, 5.48, 2.5), (3.2, 2.90, 2.5)], .19, 7))
    for x in (-1.45, 0, 1.45):
        k.add('glow', (x - .32, x + .32, 1.15, 2.05, 2.13, 2.16)).add('blue', (x - .50, x - .34, 1.05, 2.15, 2.12, 2.22), (x + .34, x + .50, 1.05, 2.15, 2.12, 2.22)).add('white', (x - .55, x + .55, 2.10, 2.28, 2.12, 2.26), (x - .55, x + .55, .98, 1.10, 2.12, 2.26), (x - .03, x + .03, 1.15, 2.05, 2.16, 2.2))
    k.add('brick', (.9, 1.5, 4.0, 6.3, -1.4, -.8)).add('snow', (.85, 1.55, 6.3, 6.5, -1.45, -.75))
    return k.mesh('izba')


def chapel():
    k = Kit(M)
    k.add('white', (-4.2, 4.2, 0, 7.6, -9, 0), (-2.4, 2.4, 0, 12.5, 0, 4.8), (-2.9, 2.9, 5.4, 5.9, -.1, 5.2), (-2.8, 2.8, 12.4, 12.9, -.3, 5.1), (-4.6, 4.6, 7.4, 8.0, -9.3, .1)).add('snow', (-4.4, 4.4, 8.0, 8.4, -9.2, 0), (-2.7, 2.7, 12.9, 13.2, -.2, 5.0))
    for x, z, y, r in ((0, -4.5, 8.4, 1.8), (0, 2.4, 13.0, 1.35)):
        k.shape('white', *T.at(spun([(r, 0), (r, 2.6), (r * 1.15, 2.7), (r * 1.15, 2.95), (r * .8, 3.1)], 24), x, y, z))
        church.onion(k, r * 1.45, y + 3.0, church.studs(((.05, .16, .52), (.85, .62, .22))), at=(x, z), rows=50, seg=90)
        church.cross(k, y + 3.0 + r * 3.9, r * 1.5, (x, z))
    for x, y, w, h in ((-1.25, 2.0, .62, 2.6), (1.25, 2.0, .62, 2.6), (-.95, 7.4, .72, 3.6), (.95, 7.4, .72, 3.6)):      # narrow lit windows with white frames
        line = np.asarray(W.arched(w, h, h - w / 2, 'round', 12)) + (x, 0)
        k.shape('glow', *T.at(W.filled(line, 4.83), 0, y, 0), smooth=False).shape('white', *T.at(W.framed(line, .16, 4.8, 4.98), 0, y, 0), smooth=False)
    return k.mesh('chapel')


def build():
    k = Kit(M)
    xs, zs = np.concatenate([np.linspace(-140, -16, 50), np.linspace(-15.5, 15.5, 320), np.linspace(16, 140, 50)]), -np.concatenate([np.linspace(1.5, 20, 260), np.linspace(20.4, 60, 90), np.geomspace(62, 420, 40)])
    V, F = W.grid(xs, zs, ground)
    k.shape('snow', V, F[:, ::-1])
    W.put(k.mesh('ground'), layer='art')
    for me in troika():
        put(me, 1.55, -10.1, -.92, 1.0, -.02)
    r = np.random.default_rng(5)                                      # snow thrown up by the hooves and runners
    n = 15000
    c, s = math.cos(-.92), math.sin(-.92)
    u = r.random(n)
    puff = r.integers(0, 60, n)                                       # in puffs behind the hooves and along the runners
    at_ = np.stack([r.normal(0, .5, 60) + np.sign(r.random(60) - .5) * .6, .10 + .62 * r.random(60) ** 1.6, 4.0 - 7.2 * r.random(60)], 1)
    q = at_[puff] + r.normal(0, 1, (n, 3)) * (.24, .17, .30) * (.4 + .9 * u[:, None])
    p = np.stack([1.55 + q[:, 0] * c + q[:, 2] * s, np.abs(q[:, 1]) - .02, -10.1 - q[:, 0] * s + q[:, 2] * c], 1)
    one = mesh('flake', [(*spun([(.02, -.8), (.8, 0), (.02, .8)], 6), M['flake'], {'smooth': True})])
    W.scatter(one, p, 0.0, .006 + .026 * r.random(n) ** 4, layer='art')
    firs = [T.fir(6.5 + i, 40 + i) for i in range(4)]
    for x, z, i, q in ((-7.2, -15, 0, 1.0), (9.6, -13.2, 1, 1.05), (11.6, -17.5, 3, 1.2), (-9.8, -19, 2, 1.15), (14.2, -23, 0, 1.3), (-15, -27, 3, 1.2), (6.6, -31, 1, 1.1), (18, -34, 2, 1.3)):
        put(firs[i], x, z, r.uniform(0, TAU), q, float(ground(np.array(x), np.array(z))) - .1)
    for x, z, h in ((-5.0, -11.8, 8.6), (6.9, -10.8, 9.2), (-8.6, -13.5, 9.6), (8.3, -16, 9.0), (-12, -22, 9.5), (4.9, -22, 8.6)):
        put(birch(int(h * 10 + x), h), x, z, r.uniform(0, TAU), 1.0, -.1)
    for i in range(130):                                              # the forest's edge far off
        x, z = r.uniform(-120, 120), r.uniform(-150, -95)
        if not -40 < x < 6:
            put(firs[i % 4], x, z, r.uniform(0, TAU), r.uniform(1.3, 1.9), -.5)
    for x, z, t, i in ((-21, -66, .5, 1), (-12.5, -72, .2, 2), (-29, -60, .8, 3), (-41, -70, .8, 4), (-34, -72, .6, 5)):
        put(izba(i), x, z, t, 1.15, -.2)
    put(chapel(), -5.6, -92, .30, 1.10, -.2)


def heaven(w, h):
    """a frosty sky after sunset, rose and gold low down, small clouds lit from below"""
    r = np.random.default_rng(3)
    b, e = np.meshgrid(np.linspace(VIEW[0], VIEW[1], w), np.linspace(VIEW[3], VIEW[2], h))
    t = np.clip(e / 17, 0, 1)[..., None]
    c = np.array((1.75, .86, .40)) * np.exp(-t * 6) + np.array((1.02, .56, .52)) * np.exp(-((t - .22) / .20) ** 2) + np.array((.30, .42, .66)) * np.clip(t * 1.5, 0, 1)
    f = np.zeros((h, w))
    for n, a in ((5, 1.0), (10, .5), (20, .28), (40, .15), (80, .08)):
        g = Image.fromarray(r.normal(0, 1, (n, n * 2)).astype(f32)).resize((w, h), Image.BICUBIC)
        f += np.asarray(g) * a
    m = np.clip((f - .35) / 1.0, 0, 1)[..., None] * np.clip((e - 2) / 5, 0, 1)[..., None] * .8
    lit = np.array((1.65, .78, .52)) * (1 - t) + np.array((.62, .50, .62)) * t
    return (c * (1 - m) + lit * m).astype(f32)


def oils(c, r=4):
    """a picture as a brush would leave it: every dot takes the calmest of eight sectors round it, strokes run along the edges"""
    h, w, _ = c.shape
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    d, a = np.hypot(x, y), np.arctan2(y, x)
    fft = lambda k: np.fft.rfft2(np.roll(np.pad(k, ((0, h - 2 * r - 1), (0, w - 2 * r - 1))), (-r, -r), (0, 1)))
    C, Q = [np.fft.rfft2(c[..., i]) for i in range(3)], [np.fft.rfft2(c[..., i] ** 2) for i in range(3)]
    out, sum_ = np.zeros_like(c), np.zeros((h, w, 1))
    for i in range(8):
        k = np.maximum(0, np.cos((a - i * TAU / 8 + math.pi) % TAU - math.pi)) ** 3 * np.exp(-(d / r) ** 2 * 1.4) + .06 * (d < 1.5)
        k = fft(k / k.sum())
        m = np.stack([np.fft.irfft2(v * k, (h, w)) for v in C], -1)
        v = sum(np.maximum(np.fft.irfft2(q * k, (h, w)) - m[..., j] ** 2, 0) for j, q in enumerate(Q))
        g = (1 / (1e-3 + np.sqrt(v)) ** 4)[..., None]
        out, sum_ = out + m * g, sum_ + g
    out /= sum_
    l = out.mean(-1)
    gy, gx = np.gradient(l)
    k = fft(np.exp(-(d / r) ** 2 * 2))
    J = [np.fft.irfft2(np.fft.rfft2(v) * k, (h, w)) for v in (gx * gx, gy * gy, gx * gy)]
    t = .5 * np.arctan2(2 * J[2], J[0] - J[1]) + math.pi / 2
    n, acc = np.random.default_rng(1).random((h, w)), np.zeros((h, w))
    Y, X = np.mgrid[0:h, 0:w].astype(f32)
    for e in (-1, 1):
        px, py, dx, dy = X.copy(), Y.copy(), e * np.cos(t), e * np.sin(t)
        for _ in range(9):
            i, j = np.clip(py + .5, 0, h - 1).astype(int), np.clip(px + .5, 0, w - 1).astype(int)
            acc += n[i, j]
            a, b = np.cos(t[i, j]), np.sin(t[i, j])
            f = np.where(a * dx + b * dy < 0, -1, 1)
            dx, dy = a * f, b * f
            px, py = px + dx, py + dy
    acc = (acc - acc.mean()) / acc.std()
    return np.clip(out * (1 + .035 * np.clip(acc, -2.2, 2.2))[..., None], 0, 1)


def main(out, art, samples, scale):
    W.begin('winter', (0, 1.75, 0), SUN, haze=(620, (.62, .50, .60), (1.35, .78, .50)))
    W.LAYERS = {'art': {'f': list(VIEW), 'size': list(SIZE)}}
    W.WHERE['art'] = bpy.data.collections.new('art')
    bpy.context.scene.collection.children.link(W.WHERE['art'])
    far.stuffs(art)
    m = W.material
    M.update({'hide': m('hide', None, .38), 'fur3': m('fur3', (.78, .75, .70), .95, noise=.2, scale=14, bump=.02), 'beard': m('beard', (.20, .13, .08), .9, noise=.3, scale=14, bump=.02), 'snow': m('snow', (.80, .83, .88), .8, noise=.05, scale=2.5, bump=.03), 'flake': m('flake', (.88, .90, .94), .9, thin=.4)})
    S_.update({'cloth': m('coat', None, .85), 'silk': m('silk', None, .4), 'skin': m('face', (.66, .38, .28), .6), 'hair': m('locks', None, .6), 'leather': m('leather', None, .25), 'linen': m('gloves', (.70, .66, .58), .7), 'gold': M['gold'], 'gem': m('gem', (.8, .85, .9), .1, 1)})
    build()
    up = np.linspace(0, 1, 16)[:, None, None]
    sky = (np.array((.34, .42, .70)) * (1 - up) + np.array((.95, .56, .50)) * up) * np.ones((16, 32, 1))
    W.light(sky.astype(f32), 5.2, (1.0, .56, .28), .02)
    os.makedirs(out, exist_ok=True)
    W.render(out, 'art', samples, scale)
    a = np.load(os.path.join(out, 'art-0.npz'))['a'].astype(f32)
    c, k = a[..., :3], np.clip(a[..., 3:4], 0, 1)
    c = c + heaven(a.shape[1], a.shape[0]) * (1 - k)
    c = c * .62
    c = np.clip(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0, 1)      # laid on canvas
    c = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
    Image.fromarray((oils(c) * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'troika.png'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]))
