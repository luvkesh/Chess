"""What hangs beyond a room, as the pictures the game shows: python3 view.py ROOM FAR SKY OUT
FAR holds the layers a room's far.py rendered (vista.py), SKY the sky (skies.py), rooms/ROOM/far.json says how each
layer lies in its picture. OUT gets
    sky-c              the whole sky; `foot` in the json: the colour the land has below the horizon all round
    <layer>-c          each layer's colours, clean past its edges
    cover-r, cover2-r  how much the layers cover what is behind them: the first in red, the second in green...
                       (`cover` in the json: their size; left out, that of the larger layer)
Colours are light / PEAK, coded like any picture."""
import glob, json, math, os, struct, sys
import numpy as np
from PIL import Image
from skies import LOW, BEND

PEAK, f32 = 3.4, np.float32
rng = np.random.default_rng(3)


def coded(x):
    x = np.clip(x / PEAK, 0, 1)
    return ((np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255) + rng.random(x.shape, f32)).clip(0, 255).astype(np.uint8)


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


def across(n, half, warp):
    """the bearing of each of a picture's n columns, -half to half: the higher `warp`, the more of them in its middle"""
    u = (np.arange(n) + .5) / n * 2 - 1
    return half * (np.sinh(u * warp) / math.sinh(warp) if warp else u)


def grab(a, y, x):
    """the picture a at rows y and columns x"""
    y, x = np.clip(y, 0, a.shape[0] - 1.001), np.clip(x, 0, a.shape[1] - 1.001)
    j, i = y.astype(int), x.astype(int)
    s, t = (y - j)[:, None, None].astype(f32), (x - i)[None, :, None].astype(f32)
    return (a[j][:, i] * (1 - t) + a[j][:, i + 1] * t) * (1 - s) + (a[j + 1][:, i] * (1 - t) + a[j + 1][:, i + 1] * t) * s


def layer(far, name, o):
    """a layer's pieces, joined as its picture wants them"""
    (l, r, lo, hi), (W, H) = o['f'], o['size']
    az = (l + r) / 2 + across(W, (r - l) / 2, o.get('warp', 0))
    el = hi - (np.arange(H) + .5) / H * (hi - lo)
    out = np.zeros((H, W, 4), f32)
    for f in sorted(glob.glob(f'{far}/{name}-?.npz')):
        z = np.load(f)
        a, (x0, x1, y0, y1) = z['a'].astype(f32), z['f']
        k = (az >= x0) & (az <= x1) if len(glob.glob(f'{far}/{name}-?.npz')) > 1 else np.ones(W, bool)
        inside = ((el <= y1) & (el >= y0))[:, None, None] * ((az[k] >= x0) & (az[k] <= x1))[None, :, None]
        out[:, k] = grab(a, (y1 - el) / (y1 - y0) * a.shape[0] - .5, (az[k] - x0) / (x1 - x0) * a.shape[1] - .5) * inside
    if 'fade' in o:                                                  # the painted ground gives way to the real one: gone at the first height, all there at the second
        k = np.clip((el - o['fade'][0]) / (o['fade'][1] - o['fade'][0]), 0, 1)
        out *= (k * k * (3 - 2 * k))[:, None, None]
    return out


def heaven(sky, o):
    D = np.load(f'{sky}/dome.npy')
    W, H = o['size']
    x = across(W, 180, o.get('warp', 0)) / 360 * D.shape[1] + D.shape[1] / 2 - .5
    S = grab(D, (np.arange(H) + .5) / H * D.shape[0] - .5, x)
    if 'foot' in o:
        el = LOW + (90 - LOW) * ((np.arange(H)[::-1] + .5) / H) ** BEND
        k = np.clip((.6 - el) / 1.6, 0, 1)[:, None, None]
        S = S * (1 - k) + np.array(o['foot'], f32) * k
    return S


def main(room, far, sky, out):
    os.makedirs(out, exist_ok=True)
    J = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'rooms', room, 'far.json')))
    save = lambda n, a: Image.fromarray(a).save(f'{out}/{n}.png')
    save('sky-c', coded(heaven(sky, J['sky'])))
    covers, layers = [], []
    for n, o in J.items():
        if n in ('sky', 'cover', 'room'):
            continue
        a = layer(far, n, o)
        save(n + '-c', coded(clean(a)))
        covers.append(a[..., 3])
        layers.append((n, a))
        print(n, 'covers %.0f%%' % (100 * a[..., 3].mean()), 'mean', (a[..., :3].sum((0, 1)) / a[..., 3].sum()).round(2))
    for i in range(0, len(covers), 2):
        two = covers[i:i + 2]
        W, H = J.get('cover') or [max(c.shape[k] for c in two) for k in (1, 0)]
        big = [np.asarray(Image.fromarray(c).resize((W, H), Image.BILINEAR)) for c in two] + [np.zeros((H, W), f32)] * (3 - len(two))
        save('cover%s-r' % ('' if i == 0 else i // 2 + 1), (np.stack(big, -1).clip(0, 1) * 255 + .5).astype(np.uint8))
    if 'room' in J:
        around(J, layers, sky, out)


def around(J, layers, sky, out):
    """what the room gets from all round, OUT/sky.f32 for bake.cpp: the sky, and before it what is on the sheets.
    `room`: { tint, add: as the far view had the sky; mirror: sheets that stand on both sides; ground: a light for all below them }"""
    o, W, H = J['room'], 2048, 1024
    az, el = (np.arange(W) + .5) / W * 360 - 180, 90 - (np.arange(H) + .5) / H * 180
    S = np.load(f'{sky}/sky.npy').repeat(2, 0).repeat(2, 1) * np.array(o.get('tint', [1, 1, 1]), f32) + np.array(o.get('add', [0, 0, 0]), f32)
    if 'ground' in o:
        S[el < 0] = o['ground']
    for n, a in layers:
        x0, x1, lo, hi = J[n]['f']
        k, h, w = J[n].get('warp', 0), *a.shape[:2]
        for q in (1, -1) if n in o.get('mirror', []) else (1,):
            u = (2 * az * q - x0 - x1) / (x1 - x0)
            X, Y = (np.arcsinh(u * np.sinh(k)) / k if k else u) / 2 + .5, (hi - el) / (hi - lo)
            c = grab(a, Y * h - .5, X * w - .5) * ((Y > 0) & (Y < 1))[:, None, None] * ((X > 0) & (X < 1))[None, :, None]
            S = S * (1 - c[..., 3:]) + c[..., :3]
    q = S.reshape(128, 8, 256, 8, 3).mean((1, 3))
    open(f'{out}/sky.f32', 'wb').write(struct.pack('<ff', 256, 128) + np.minimum(q, 14).astype('<f4').tobytes())
    print('for the room: from above', q[:64].mean((0, 1)).round(2), 'from below', q[64:].mean((0, 1)).round(2))


if __name__ == '__main__':
    main(*sys.argv[1:5])
