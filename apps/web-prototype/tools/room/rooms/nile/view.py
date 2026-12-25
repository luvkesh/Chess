"""What lies beyond the terrace, as the pictures the game shows: python3 rooms/nile/view.py FAR OUT
FAR holds bank.npy and sand.npy (far.py). OUT gets
    sky-c      the whole sky, low dunes all round standing on its foot
    sand-c     dunes and pyramids, bank-c what stands along the far bank: colour only, clean past its edges
    far-r      where the bank (red) and the land (green) cover what is behind them
    ripple-n   the ripples of the river, repeating
Colours are light / PEAK, coded like any picture."""
import math, os, sys
import numpy as np
from PIL import Image
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')]
import sky

PEAK = 3.4
LATE = np.array([1.06, .94, .76, 1], np.float32)      # a last hour of the day over what was drawn in the afternoon
BANK, SAND = (80, -7.5, 12.8), (80, -3.2, 12.8)      # far.py's LAYERS
rng = np.random.default_rng(3)


def coded(x):
    x = np.clip(x / PEAK, 0, 1)
    return ((np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255) + rng.random(x.shape, np.float32)).clip(0, 255).astype(np.uint8)


def clean(a):
    """colour without its cover, running on past the edges: from ever broader averages, the finest first"""
    c, k = a[..., :3], a[..., 3:]
    out, have = c / np.maximum(k, 1e-3), np.clip(k * 40, 0, 1)
    levels = [(c, k)]
    while min(levels[-1][0].shape[:2]) > 3:
        c, k = levels[-1]
        c, k = (np.pad(x, ((0, x.shape[0] % 2), (0, x.shape[1] % 2), (0, 0)), 'edge') for x in (c, k))
        levels.append(tuple((x[0::2, 0::2] + x[1::2, 0::2] + x[0::2, 1::2] + x[1::2, 1::2]) / 4 for x in (c, k)))
    fill = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for c, k in levels[-2::-1]:
        fill = fill.repeat(2, 0).repeat(2, 1)[:c.shape[0], :c.shape[1]]
        w = np.clip(k * 4, 0, 1)
        fill = fill * (1 - w) + c / np.maximum(k, 1e-6) * w
    return out * have + fill * (1 - have)


def wave(az, n, seed):
    """soft noise round the horizon, n swells in a full turn, about -1 to 1"""
    r = np.random.default_rng(seed)
    v = 0
    for k in range(1, 7):
        v = v + np.sin(np.radians(az) * round(n * k * r.uniform(.6, 1.1)) + r.random() * 6.28) / k ** 1.1
    return v / 1.7


def land(S, az, el):
    """two lines of far dunes under the sky S, paler the farther, and level sand below them"""
    side = np.cos(np.radians(az - math.degrees(math.atan2(sky.SUN[0], -sky.SUN[2]))))     # 1: toward the sun
    haze = S[np.abs(el - 1.2).argmin()][None]
    sand = np.array([2.05, .95, .37], np.float32) * (.88 - .22 * side)[None, :, None]
    for h, clear, seed in ((1.15 + .30 * wave(az, 7, 5) + .10 * wave(az, 31, 6), .34, 1), (.35 + .30 * wave(az, 11, 7) + .10 * wave(az, 47, 8), .62, 2)):
        lit = 1 + .13 * wave(az, 60, 10 + seed)[None] * np.exp(-np.maximum(h[None] - el[:, None], 0) * 2.2) + .05 * wave(az + el[:, None] * 6, 160, 20 + seed)
        c = haze * (1 - clear) + sand * clear * lit[..., None]
        k = np.clip((h[None] - el[:, None]) / .05 + .5, 0, 1)[..., None]
        S = S * (1 - k) + c * k
    k = np.clip((.2 - el) / 2.5, 0, 1)[:, None, None]
    return S * (1 - k * .6) + sand * k * .6


def rows(a, f, el):
    """the picture a, spanning f, read at the heights el"""
    y = (f[2] - el) / (f[2] - f[1]) * a.shape[0] - .5
    j = np.clip(np.floor(y).astype(int), 0, a.shape[0] - 2)
    v = np.clip(y - j, 0, 1)[:, None, None]
    inside = ((y > -.5) & (y < a.shape[0] - .5))[:, None, None]
    return (a[j] * (1 - v) + a[j + 1] * v) * inside


def ripples(S=512):
    """short waves in every direction, a little more across the wind"""
    r = np.random.default_rng(12)
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S * 2 * math.pi
    h = np.zeros((S, S), np.float32)
    for _ in range(150):
        k = 3 * (14 ** r.random())
        a = r.normal(math.pi / 2, .75)
        kx, ky = round(k * math.cos(a)), round(k * math.sin(a))
        if kx or ky:
            p = kx * x + ky * y + r.random() * 6.28
            h += np.exp(.8 * (np.sin(p) - 1)) / math.hypot(kx, ky) ** 1.25           # crests sharper than troughs
    dx, dy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
    s = .36 / np.sqrt((dx * dx + dy * dy).mean())
    return np.stack([np.clip(-dx * s * .5 + .5, 0, 1), np.clip(-dy * s * .5 + .5, 0, 1), np.zeros_like(dx)], -1)


def main(far, out):
    bank, sand = (np.load(f'{far}/{n}.npy') * LATE for n in ('bank', 'sand'))
    W, H = 4096, 1024
    t = (np.arange(H)[::-1] + .5) / H
    el = sky.LOW + (90 - sky.LOW) * t ** sky.BEND
    az = ((np.arange(W) + .5) / W - .5) * 360
    S = land(sky.Sky()(sky.dirs(az, el[:, None])), az, el)
    save = lambda n, a: Image.fromarray(a).save(f'{out}/{n}.png')
    save('sky-c', coded(S))
    save('bank-c', coded(clean(bank)))
    save('sand-c', coded(clean(sand)))
    n = bank.shape[0]
    high = BANK[2] - (np.arange(n) + .5) / n * (BANK[2] - BANK[1])
    cover = np.stack([bank[..., 3], rows(sand, SAND, high)[..., 3], np.zeros(bank.shape[:2])], -1)
    # under its own foot the land goes on: the bank and the river hide where it ends
    cover[..., 1] = np.where((high < SAND[1] + .3)[:, None], 1, cover[..., 1])
    save('far-r', (cover.clip(0, 1) * 255 + .5).astype(np.uint8))
    save('ripple-n', (ripples() * 255 + .5).astype(np.uint8))
    print('view: sky', S[H // 2:].mean((0, 1)).round(2), 'bank covers %.0f%%' % (100 * bank[..., 3].mean()))


if __name__ == '__main__':
    main(*sys.argv[1:3])
