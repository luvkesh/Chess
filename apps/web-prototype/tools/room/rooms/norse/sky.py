"""A night of northern lights over the fjord:   python3 rooms/norse/sky.py OUT WORK      (in place of ../../skies.py)
    OUT/dome.npy, OUT/sky.npy, WORK/sky.f32       as skies.py leaves them; everything is light times pi
The lights are curtains that hang between a hundred and three hundred kilometres up over winding lines on the map. Seen
from below, a curtain is brightest where one looks along it: each short piece of its line gives its light to the column of
the sky it stands in, so the folds draw themselves."""
import math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import skies
from skies import LOW, BEND

f32, TAU = np.float32, math.tau
WIDE = 2560
GAIN = 1.25
ROOM = [2.6, 2.6, 2.6]                                # how much brighter than out of doors an eye used to the dark hall sees it
# lines on the map, in hundreds of kilometres, north up: from, to, how each winds [size, waves on its way, start], how bright, how tall its rays
CURTAINS = [
    dict(a=(-8.6, 4.6), b=(10.5, 12.5), bend=[(1.55, 2.3, .3), (.72, 5.6, 1.2), (.24, 13, 2.0), (.07, 37, 0)], k=1.0, tall=1.25),
    dict(a=(-17, 12.5), b=(16, 10.8), bend=[(1.7, 3.1, 1.0), (.62, 7.4, .5), (.20, 17, 0), (.05, 45, 1)], k=.55, tall=1.1),
    dict(a=(1.6, 3.4), b=(15, 7.2), bend=[(.95, 2.7, 2.2), (.42, 6.3, .4), (.14, 15, 1), (.04, 40, 0)], k=.42, tall=1.25),
    dict(a=(-6.5, 1.0), b=(7.5, 3.1), bend=[(.70, 2.4, .8), (.30, 6.1, 2.9), (.10, 14, 0), (.03, 37, 2)], k=.30, tall=1.1),
    dict(a=(-6, -2.4), b=(5.5, -1.1), bend=[(.60, 2.2, 1.7), (.26, 5.7, .1), (.08, 13, 0)], k=.24, tall=1.0),
]


def blur(a, sy, sx):
    """softened by so many rows and columns; the columns run round"""
    def along(v, s, ax, wrap):
        n = v.shape[ax]
        p = 0 if wrap else int(3 * s) + 1
        if p:
            v = np.concatenate([np.repeat(v.take([0], ax), p, ax), v, np.repeat(v.take([-1], ax), p, ax)], ax)
        f = np.fft.rfftfreq(v.shape[ax])
        g = np.exp(-2 * (math.pi * f * s) ** 2).reshape([-1 if i == ax else 1 for i in range(v.ndim)])
        v = np.fft.irfft(np.fft.rfft(v, axis=ax) * g, v.shape[ax], axis=ax)
        return v.take(range(p, p + n), ax) if p else v
    return along(along(a, sx, 1, True), sy, 0, False).astype(f32)


def noise1(n, lo, hi, beta, seed):
    r = np.random.default_rng(seed)
    f = np.fft.rfftfreq(n, 1 / n)
    a = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -beta, 0) * np.exp(TAU * 1j * r.random(len(f)))
    v = np.fft.irfft(a, n)
    return (v / v.std()).astype(f32)


def height(h, tall):
    """its colours up along a ray: a rose hem, green, and violet where the air is thinnest"""
    up = lambda a, b: np.clip((h - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((h - a) / (b - a), 0, 1))
    green = up(.95, 1.10) * np.exp(-np.maximum(h - 1.10, 0) / (.36 * tall))
    hem = np.exp(-((h - .975) / .045) ** 2)
    violet = up(1.25, 2.0) * np.exp(-np.maximum(h - 1.9, 0) / (.55 * tall))
    return green, hem, violet


def lights(el, wide):
    """el: how high each row looks, in degrees"""
    out = np.zeros((len(el), wide, 3), f32)
    tan = np.tan(np.radians(np.clip(el, .2, 89.5)))
    for j, c in enumerate(CURTAINS):
        n = 60000
        t = np.linspace(0, 1, n)
        A, B = np.array(c['a'], float), np.array(c['b'], float)
        long = np.hypot(*(B - A))
        out_ = sum(m * np.sin(TAU * f * t + p) for m, f, p in c['bend'])
        X = A[0] + (B[0] - A[0]) * t - (B[1] - A[1]) / long * out_
        Z = A[1] + (B[1] - A[1]) * t + (B[0] - A[0]) / long * out_
        ds = np.hypot(np.gradient(X), np.gradient(Z))
        r = np.maximum(np.hypot(X, Z), .25)
        az = np.degrees(np.arctan2(X, Z))
        beam = np.exp(.55 * noise1(n, long * .2, long * 1.4, .8, 11 + j) + .34 * noise1(n, long * 5, long * 26, .35, 31 + j))
        ends = np.clip(np.minimum(np.arange(n), n - 1 - np.arange(n)) / n / .16, 0, 1) ** 1.5
        E = c['k'] * beam * ends * ds / r
        tall = (c['tall'] * np.exp(.38 * noise1(n, long * .5, long * 9, .6, 51 + j))).astype(f32)
        col = (az / 360 + .5) * wide - .5
        i0 = np.floor(col).astype(np.int64)
        w1 = (col - i0).astype(f32)
        i0, i1 = i0 % wide, (i0 + 1) % wide
        k = wide / TAU * .018
        for row, up in enumerate(tan):
            if el[row] < .4:
                continue
            h = r * up
            on = (h > .85) & (h < 5)
            if not on.any():
                continue
            g, hem, v = height(h[on], tall[on])
            e = E[on] * k
            for ch, val in enumerate((.09 * g + .32 * hem + .34 * v, 1.0 * g + .16 * hem + .10 * v, .34 * g + .22 * hem + .54 * v)):
                out[row, :, ch] += np.bincount(i0[on], e * val * (1 - w1[on]), wide) + np.bincount(i1[on], e * val * w1[on], wide)
    return out


def stars(el, wide, seed=5):
    r = np.random.default_rng(seed)
    out = np.zeros((len(el), wide, 3), f32)
    n = 2600
    up, az = np.degrees(np.arcsin(r.random(n))), r.random(n) * wide
    big = np.minimum(.05 * (1 - r.random(n)) ** -.85, 1.6)
    tint = np.stack([1 + .25 * r.random(n), np.ones(n), 1 + .35 * r.random(n)], 1)
    order = np.argsort(el)
    row = np.interp(up, np.asarray(el)[order], order.astype(float))
    for a, b, k, t in zip(row, az, big, tint):
        y0, x0 = int(a), int(b)
        for y in (y0, y0 + 1):
            for x in (x0, x0 + 1):
                if y < len(el):
                    out[y, x % wide] += t * k * max(0, 1 - abs(a - y)) * max(0, 1 - abs(b - x))
    return out


def air(el, wide):
    """the sky behind: deep blue, the paler band low over the hills, a green breath under the curtains"""
    el = np.asarray(el, f32)
    q = np.array([[-90, .012, .020, .034], [-1, .022, .040, .064], [0, .070, .165, .215], [4, .060, .150, .215], [10, .044, .104, .190], [22, .030, .066, .150], [45, .020, .042, .108], [90, .013, .028, .080]], f32)
    base = np.stack([np.interp(el, q[:, 0], q[:, c + 1]) for c in range(3)], 1)[:, None]
    az = (np.arange(wide) + .5) / wide * 360 - 180
    k = .74 + .36 * np.exp(-(az / 62) ** 2)
    return (base * k[None, :, None]).astype(f32)


def whole(el, wide, deg):
    """deg: how many rows a degree has near the horizon"""
    a = np.maximum(lights(el, wide), 0)
    px = wide / 360
    soft = blur(a, deg * .16, px * .16)
    wide_ = blur(a, deg * 3.0, px * 5.5)
    glow = soft * .9 + wide_ * .55
    glow = np.maximum(glow, 0)
    m = glow.max(-1, keepdims=True)
    glow = glow / np.maximum(m, 1e-6) * GAIN * (m / .10) ** .72                 # the eye sees the faint folds nearly as well as the bright ones
    glow = glow / (1 + .22 * glow.max(-1, keepdims=True))
    veil = 1 / (1 + 2.2 * glow[..., 1:2])
    return air(el, wide) + glow + stars(el, wide) * veil * np.clip(np.asarray(el, f32)[:, None, None] / 6, 0, 1)


def main(out, work):
    os.makedirs(out, exist_ok=True)
    wide = 1024 if os.environ.get('SKY_SMALL') else WIDE
    n = wide // 4
    el = LOW + (90 - LOW) * ((np.arange(n)[::-1] + .5) / n) ** BEND
    dome = whole(el, wide, n / 94 * 1.9)
    np.save(os.path.join(out, 'dome.npy'), dome.astype(f32))
    el = 90 - (np.arange(512) + .5) / 512 * 180
    full = whole(el, 1024, 512 / 180).astype(f32)
    np.save(os.path.join(out, 'sky.npy'), full)
    skies.light({'room': ROOM}, full, work)


if __name__ == '__main__':
    main(*sys.argv[1:3])
