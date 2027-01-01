"""Develops the film camera's raw frames (shoot.js) into the page's pictures:

    python3 develop.py <raw folder> [ids, or "" for all there] [out folder, default apps/website/film] [quality]

A picture gets the light that spills from lamps, flames and gold, three.js's own film curve (so its colours are the live
table's), a little contrast and a darker rim. A shot with `mend` has small holes of a web mesh filled, and one with
`front` gives a second picture: what stands before a guest across the board, see-through everywhere else. A world's wide
still gives its small picture for the strip as well, when the pictures go into the site.
"""
import json, os, pathlib, sys
import numpy as np
from PIL import Image, ImageFilter
import shots

OUT = pathlib.Path(__file__).resolve().parents[2] / 'film'
QUALITY = dict(age=80, world=84, place=85)


def load(raw, i):
    j = json.load(open(f'{raw}/{i}.json'))
    return np.fromfile(f'{raw}/{i}.f16', np.float16).reshape(j['H'], j['W'], 3).astype(np.float32), j


def aces(x):
    """three.js's ACESFilmicToneMapping"""
    x = x / 0.6
    A = np.array([[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]], np.float32)
    B = np.array([[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]], np.float32)
    v = x @ A.T
    v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081)
    return np.clip(v @ B.T, 0, 1)


def srgb(x):
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - 0.055)


def size(a, w, h, how=Image.BILINEAR):
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize((w, h), how)) for c in range(a.shape[2])], 2)


def bloom(a, knee=1.0, top=6.0):
    """the light that spills: six blurs of what is brighter than white, each twice as wide as the one before"""
    H, W = a.shape[:2]
    l = a.max(2, keepdims=True)
    b = a * np.clip((l - knee) / np.maximum(l, 1e-4), 0, 1)
    b *= np.minimum(1, top / np.maximum(b.max(2, keepdims=True), 1e-4))
    out, lv, tot, five = np.zeros_like(a), b, 0, (.0625, .25, .375, .25, .0625)
    for w in (.9, .8, .7, .7, .6, .5):
        lv = size(lv, max(4, lv.shape[1] // 2), max(4, lv.shape[0] // 2), Image.BOX)
        for _ in range(2):
            p = np.pad(lv, ((2, 2), (2, 2), (0, 0)), 'edge')
            lv = sum(g * p[2 + d:p.shape[0] - 2 + d, 2:-2] for d, g in zip(range(-2, 3), five))
            p = np.pad(lv, ((0, 0), (2, 2), (0, 0)), 'edge')
            lv = sum(g * p[:, 2 + d:p.shape[1] - 2 + d] for d, g in zip(range(-2, 3), five))
        out += w * size(lv, W, H, Image.BICUBIC)
        tot += w
    return out / tot


def finish(a, j):
    g = dict(dict(spill=.5, expose=1.0, vignette=.28, contrast=.12, colour=1.05, warm=(1.02, 1.0, .97)), **j.get('grade', {}))
    H, W = a.shape[:2]
    a = a * g['expose']
    a = a + g['spill'] * bloom(a) * np.array([1.0, .86, .66], np.float32)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.clip((((x / W - .5) ** 2 + (y / H - .5) ** 2) * 2.2 - .25) / .6, 0, 1)
    a = a * np.array(g['warm'], np.float32) * (1 - g['vignette'] * t * t * (3 - 2 * t))[..., None]
    v = srgb(aces(a))
    v = v + g['contrast'] * (v - .5) * v * (1 - v) * 4 * np.where(v < .5, 1, .6)
    m = (v @ np.array([.2126, .7152, .0722], np.float32))[..., None]
    v = m + (v - m) * g['colour']
    # a breath of grain, so that skies show no bands
    return np.clip(v + (np.random.default_rng(7).random(v.shape[:2])[..., None] - .5) * .006, 0, 1)


def mend(v, boxes, soft=3):
    """each box is filled down its columns, from just above it to just below it"""
    out = v.copy()
    for x0, y0, x1, y1 in boxes:
        t = np.linspace(0, 1, y1 - y0)[:, None, None]
        t = t * t * (3 - 2 * t)
        fill = v[y0 - 5:y0 - 1, x0:x1].mean(0) * (1 - t) + v[y1 + 1:y1 + 5, x0:x1].mean(0) * t
        yy, xx = np.mgrid[0:y1 - y0, 0:x1 - x0]
        m = np.minimum(np.minimum(xx + 1, x1 - x0 - xx) / soft, np.minimum(yy + 1, y1 - y0 - yy) / soft).clip(0, 1)[..., None]
        out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + fill * m
    return out


def front(raw, i, j, im, box):
    """what stands before a guest: the pieces by the matte, which has the lens's own soft edges, and the table by its depth"""
    W, H = j['W'], j['H']
    m = np.fromfile(f'{raw}/{i}.mat', np.uint8).reshape(H, W).astype(np.float32) / 255
    d, _, y = np.fromfile(f'{raw}/{i}.dep', np.float32).reshape(3, H // 2, W // 2)
    near = d < 18                       # the table and all that stands on it
    table = near & (y < .2)
    # where the table goes on behind a piece it shows through the piece's soft edge: no guest does
    for row, stands in zip(table, ~table & near):
        edge = np.flatnonzero(np.diff(row.astype(np.int8)))
        for a, b in zip(edge[:-1], edge[1:]):
            if not row[a + 1] and stands[a + 1:b + 1].mean() > .8:
                row[a + 1:b + 1] = True
    t = Image.fromarray((table * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(W / 2560 * 1.3))
    a = np.maximum(m, np.asarray(t).astype(np.float32) / 255)
    x0, y0, x1, y1 = round(box[0] * W), round(box[1] * H), round(box[2] * W), round(box[3] * H)
    return Image.fromarray(np.dstack([np.asarray(im), np.clip(a * 255 + .5, 0, 255).astype(np.uint8)])[y0:y1, x0:x1], 'RGBA')


if __name__ == '__main__':
    raw, ids, out, q = (sys.argv[1:] + [''] * 4)[:4]
    out = pathlib.Path(out or OUT)
    out.mkdir(parents=True, exist_ok=True)
    known = {i: s for k in ('ages', 'worlds', 'places') for h in ('wide', 'tall') for i, s in shots.shots(k, h).items()}
    for i in ids.split(',') if ids else sorted(f[:-4] for f in os.listdir(raw) if f.endswith('.f16')):
        a, j = load(raw, i)
        v = mend(finish(a, j), known.get(i, {}).get('mend', []) if j['W'] in (2560, 1080) else [])
        im = Image.fromarray((v * 255 + .5).astype(np.uint8))
        im.save(out / f'{i}.webp', quality=int(q or QUALITY.get(i.split('-')[0], 85)), method=6)
        print(i, im.size, (out / f'{i}.webp').stat().st_size // 1024, 'KB')
        kind, age, shape = (i.split('-') + ['', ''])[:3]
        if kind == 'world' and shape == 'wide' and out == OUT:
            x, y, w = shots.ISLE[age]
            im.resize((520, 266), Image.LANCZOS, (x * im.width, y * im.height, (x + w) * im.width, y * im.height + w * im.width * 266 / 520)).save(OUT.parent / 'img' / f'isle-{age}.webp', quality=80, method=6)
        if known.get(i, {}).get('front'):
            f = front(raw, i, j, im, known[i]['front'])
            f = f.resize((1024, round(1024 * f.height / f.width)), Image.LANCZOS) if f.width > 1024 else f
            f.save(out / f'{i}-front.webp', quality=86, method=6, alpha_quality=92)
            print(f'{i}-front', f.size, (out / f'{i}-front.webp').stat().st_size // 1024, 'KB')
