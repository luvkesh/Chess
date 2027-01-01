"""What the page's ring of light has to know of the stills: one small grey sheet and the cameras, per film and shape.

    python3 maps.py ages|worlds <raw folder> [wide|tall, default both] [out folder, default apps/website/film]

The sheet (<film>-<shape>.webp) has a tile per still, in the film's order. Its upper half says how far the ring has to run
to each spot: out from the middle of the board over the table, the room and the land, and up the sky. Its lower half says
how near a spot is to the lens, for near things move more than far ones as the pointer does. <film>.json has the cameras,
so that the ring is drawn where it lies on the table, and where the picture holds when a window crops it (`anchor`).
The ages share one camera, written once; the worlds have one each.
"""
import json, math, pathlib, sys
import numpy as np
from PIL import Image, ImageFilter

OUT = pathlib.Path(__file__).resolve().parents[2] / 'film'
CONTENT = pathlib.Path(__file__).resolve().parents[4] / 'packages' / 'content'
TILE, COLUMNS = dict(wide=640, tall=360), 3
NEAR, FAR = .12, 640   # the camera's planes (camera.js)
ANCHOR = dict(ages=dict(wide={'': (.62, .6)}, tall={'': (.8, .35)}),
              worlds=dict(wide={'': (.5, .6), 'egypt': (.68, .6), 'greece': (.68, .6), 'mughal': (.68, .6), 'paris': (.3, .6)}, tall={'': (.5, .45)}))


def order(film):
    """the ages run by the year, as on the first screen; the worlds as the game's Journey does"""
    return ['egypt', 'greece', 'rome', 'ming', 'mughal', 'venice', 'paris', 'russia', 'deco'] if film == 'ages' else [e['id'] for e in json.loads((CONTENT / 'campaign.json').read_text())['eras']]


def frame(j):
    pos, look = np.array(j['pos'], float), np.array(j['look'], float)
    f = look - pos
    f /= np.linalg.norm(f)
    right = np.cross(f, [0, 1, 0])
    right /= np.linalg.norm(right)
    return pos, f, right, np.cross(right, f), math.tan(math.radians(j['fov']) / 2)


def tile(raw, i, tw):
    j = json.load(open(f'{raw}/{i}.json'))
    W, H = j['W'], j['H']
    w, h, th = W >> 1, H >> 1, round(tw * H / W / 4) * 4
    z, r, _ = np.fromfile(f'{raw}/{i}.dep', np.float32).reshape(3, h, w)
    _, f, right, up, t = frame(j)
    X = ((np.arange(w) + .5) / w * 2 - 1 + j['shift'][0]) * t * W / H
    Y = (1 - (np.arange(h) + .5) / h * 2 + j['shift'][1]) * t
    d = f[None, None] + X[None, :, None] * right + Y[:, None, None] * up
    rise = np.degrees(np.arcsin(d[..., 1] / np.linalg.norm(d, axis=2)))
    land = .74 * np.log1p(np.minimum(r, 400)) / math.log(401)
    sky = .74 + .26 * np.clip(rise / 26, 0, 1) ** .85

    def small(a, *soft):
        a = np.clip(np.asarray(Image.fromarray(a.astype(np.float32)).resize((tw, th), Image.BOX)), 0, 1)
        a = Image.fromarray((a * 255 + .5).astype(np.uint8))
        for s in soft:
            a = a.filter(s)
        return a
    return small(np.where(z > 560, sky, land), ImageFilter.GaussianBlur(.7)), small(np.clip(4 / np.maximum(z, 4), 0, 1), ImageFilter.MaxFilter(7), ImageFilter.GaussianBlur(2.2)), j


def camera(j):
    """the shot's own projection, as the page's shader takes it, and where the middle of the board is in the picture"""
    pos, f, right, up, t = frame(j)
    V = np.eye(4)
    V[0, :3], V[1, :3], V[2, :3] = right, up, -f
    V[:3, 3] = -V[:3, :3] @ pos
    P = np.zeros((4, 4))
    P[0, 0], P[1, 1] = 1 / t / (j['W'] / j['H']), 1 / t
    P[0, 2], P[1, 2] = j['shift']
    P[2, 2], P[2, 3], P[3, 2] = -(FAR + NEAR) / (FAR - NEAR), -2 * FAR * NEAR / (FAR - NEAR), -1
    M = P @ V
    q = M @ np.array([0, 0, 0, 1.])
    return dict(mid=[round(float(v), 4) for v in ((q[0] / q[3] + 1) / 2, (1 - q[1] / q[3]) / 2)], cam=[round(float(v), 5) for v in M.T.ravel()], lens=round(1 / 2 / t, 4))


def sheet(film, raw, shape, out):
    ids, tw = order(film), TILE[shape]
    tiles = [tile(raw, f'{film[:-1]}-{i}-{shape}', tw) for i in ids]
    th, rows = tiles[0][0].height, -(-len(ids) // COLUMNS)
    o = Image.new('L', (tw * COLUMNS, th * rows * 2))
    for k, (ring, lens, _) in enumerate(tiles):
        x, y = k % COLUMNS * tw, k // COLUMNS * th
        o.paste(ring, (x, y))
        o.paste(lens, (x, y + th * rows))
    o.save(out / f'{film}-{shape}.webp', quality=95, method=6)
    js = out / f'{film}.json'
    A = json.loads(js.read_text()) if js.exists() else {}
    at, j = ANCHOR[film][shape], tiles[0][2]
    A.update(note='The stills in order, and the cameras they were taken with (written by tools/film/maps.py).', ids=ids)
    A[shape] = dict(aspect=round(j['W'] / j['H'], 4), anchor=list(at['']), cols=COLUMNS, rows=rows)
    if film == 'ages':
        A[shape].update(camera(j))
    else:
        A[shape]['each'] = [dict(camera(t[2]), **(dict(anchor=list(at[i])) if i in at else {})) for i, t in zip(ids, tiles)]
    js.write_text(json.dumps(A, separators=(',', ':')))
    print(f'{film}-{shape}', o.size, (out / f'{film}-{shape}.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    film, raw, shape, out = (sys.argv[1:] + [''] * 4)[:4]
    for s in [shape] if shape else ['wide', 'tall']:
        sheet(film, raw, s, pathlib.Path(out or OUT))
