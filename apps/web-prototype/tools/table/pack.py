#!/usr/bin/env python3
"""Writes the pack of a finished set or a finished board (the format is described at the top of src/table3d.js).

    python3 pack.py set regency OUT.bin WHITE BLACK        # looks: sets/regency.json
    python3 pack.py board walnut OUT.bin PAGE

WHITE, BLACK and PAGE name three files each: NAME.gz (shapes), NAME-1.png and NAME-2.png (pictures).

NAME.gz is gzipped: a u32 header length, a JSON header { look, geoms: { part: { slot: { n, i, i2, box, o } } } },
and the arrays its offsets o point at (counted from the start of the file): places (3 x u16 over the part's box),
directions (3 x i8), places in the picture (2 x u16), corners of the triangles (u16), and then
  for an army  the corners of the play level (u16, i2 of them) and the turn of each corner's patch (4 x i8);
  for a page   the shade of each corner (4 x u8, grey).
An army's pictures: 1 colour against the material's own (square root), with the gilding in its fourth channel;
2 the way the surface faces inside its patch, x in red and y in the fourth channel. A page's pictures: 1 colour
(square root), with the shade in its fourth channel; 2 the way it faces in red and green, polish in blue, and in
the fourth channel what it is made of: gilt 255, cloth 64, wood 18, anything else 0."""
import gzip, json, os, struct, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'room'))
sys.dont_write_bytecode = True
import write as room                                             # a room's pack holds its shapes and pictures the same way

SIZES = {}


def read(name):
    raw = gzip.open(name + '.gz').read()
    n = struct.unpack('<I', raw[:4])[0]
    return json.loads(raw[4:4 + n]), raw


def octahedral(n):
    """a direction in two small numbers"""
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9)
    o = n[:, :2].copy()
    neg = n[:, 2] < 0
    o[neg] = (1 - np.abs(n[neg][:, 1::-1])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    return np.round(o * 127).astype(np.int8)


class Blob:
    """All shapes of a pack, one stream after another, gzipped as one."""
    def __init__(self):
        self.parts, self.size, self.kinds = [], 0, {}

    def put(self, kind, b):
        at = self.size
        self.parts.append(b)
        self.size += len(b)
        self.kinds.setdefault(kind, []).append(b)
        return at

    def done(self):
        for k, v in self.kinds.items():
            SIZES[k] = SIZES.get(k, 0) + len(gzip.compress(b''.join(v), 9))
        return gzip.compress(b''.join(self.parts), 9, mtime=0)


def shape(blob, raw, d, extra, stuff=None):
    """One part: its corners in the order the triangles first use them, so an index is a step back from the newest one.
    stuff: a number for each triangle; a corner between triangles of two kinds becomes two corners."""
    n, o = d['n'], d['o']
    take = lambda t, m, at: np.frombuffer(raw, t, m, at)
    corner = take(np.uint32 if n > 65535 else np.uint16, d['i'], o[3]).astype(np.int64)
    ix = corner if stuff is None else corner + n * np.repeat(stuff.astype(np.int64), 3)
    num = np.full(ix.max() + 1, -1, np.int64)
    first = np.unique(ix, return_index=True)
    order = np.argsort(first[1])
    num[first[0][order]] = np.arange(len(order))
    old = corner[first[1][order]]
    kind = None if stuff is None else stuff[first[1][order] // 3]
    ix = num[ix]
    top = np.concatenate([[0], np.maximum.accumulate(ix)[:-1] + 1])
    back = top - ix
    box = np.array(d['box'], float)
    pos = np.round(take(np.uint16, 3 * n, o[0]).reshape(-1, 3)[old] / 65535 * 8191).astype(np.uint16)
    uv = np.minimum(np.round(take(np.uint16, 2 * n, o[2]).reshape(-1, 2)[old] / 4), 16383).astype(np.uint16)
    nor = octahedral(take(np.int8, 3 * n, o[1]).reshape(-1, 3)[old].astype(np.float64))
    at = dict(p=blob.put('places', room.planes(pos)), n=blob.put('directions', room.planes(nor)), u=blob.put('picture places', room.planes(uv)),
              i=blob.put('triangles', b''.join((back >> s & 255).astype(np.uint8).tobytes() for s in (0, 8))))
    out = dict(n=len(old), ni=int(ix.size), box=[round(float(x), 5) for x in (*box[:3], *(box[3:] - box[:3]))], at=at)
    assert len(old) <= 65536, 'too many corners in one part'
    if d.get('i2'):                                              # the play level: fewer triangles on the same corners
        t = num[take(np.uint32 if n > 65535 else np.uint16, d['i2'], o[4]).astype(np.int64)].reshape(-1, 3)
        assert (t >= 0).all()
        t = np.take_along_axis(t, (t.argmin(1)[:, None] + np.arange(3)) % 3, 1)
        t = t[np.lexsort(t.T[::-1])]
        at['j'] = blob.put('play triangles', room.planes(t.astype(np.uint16)))
        out['np'] = int(t.size)
    extra(at, old, kind)
    return out


def picture(name):
    return [np.asarray(Image.open(f'{name}-{i}.png').convert('RGBA')) for i in (1, 2)]


def finish(out, head, blob, pics):
    geo = blob.done()
    blobs, off, mem = [geo], len(geo), 0
    head['geo'], head['pics'] = [0, len(geo)], {}
    for name, (kind, a, q) in pics.items():
        im = Image.fromarray(a[0]).convert('RGB') if kind == 'data' else room.bands(a)
        w, h = im.size[0], im.size[1] // (1 if kind == 'data' else len(a))
        data = room.webp(im, q)
        head['pics'][name] = dict(kind=kind, at=[off, len(data)], sharp=8)
        blobs.append(data)
        off += len(data)
        mem += w * h * 4 / 3
        SIZES[name] = len(data)
    parts = [p for s in head['sides'].values() for p in s['parts'].values()] if 'sides' in head else head['parts'].values()
    shapes = sum(p['n'] * 24 + (p['ni'] + p.get('np', 0)) * 2 for p in parts)
    head['memory'] = [round(mem), shapes]                        # on the graphics card (test/looks.test.js keeps them within bounds)
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    data = b'CRM1' + struct.pack('<I', len(h)) + h + b''.join(blobs)
    open(out, 'wb').write(data)
    print('%s: %.2f MB (%s KB)' % (out, len(data) / 1e6, ', '.join('%s %d' % (k, v / 1e3) for k, v in SIZES.items())))
    print('on the graphics card: %.1f MB of pictures, %.1f MB of shapes; triangles %d%s' % (mem / 1e6, shapes / 1e6, sum(p['ni'] for p in parts) // 3, ', play level %d' % (sum(p.get('np', 0) for p in parts) // 3) if 'sides' in head else ''))


def make_set(name, out, white, black):
    looks = json.load(open(f'{HERE}/sets/{name}.json'))
    blob, sides, pics = Blob(), {}, {}
    q = dict(dict(colour=82, turn=76, gilt=82), **looks.get('quality', {}))
    for side, src in (('w', white), ('b', black)):
        J, raw = read(src)
        look = dict(rest=J['look']['rest'], leaf=J['look']['gold'], range=J['look']['rm'], **looks[side])
        parts = {}
        for key, slots in J['geoms'].items():
            d = slots['army']

            def turn(at, old, kind):                             # which way the patch of each corner is turned
                at['f'] = blob.put('patches', room.planes(np.frombuffer(raw, np.int8, 4 * d['n'], d['o'][d['fr']]).reshape(-1, 4)[old]))
            parts[key.split('.')[1]] = shape(blob, raw, d, turn)
        sides[side] = dict(look=look, parts=parts)
        a, b = picture(src)
        pics[side + '-colour'] = ('data', [a[..., :3]], q['colour'])
        pics[side + '-turn'] = ('two', [b[..., 0], b[..., 3]], q['turn'])
        pics[side + '-gilt'] = ('one', [a[..., 3]], q['gilt'])
    finish(out, dict(v=1, id=name, sides=sides), blob, pics)


def make_board(name, out, src):
    J, raw = read(src)
    a, b = picture(src)
    blob, parts = Blob(), {}
    mask, size = b[..., 3].astype(int), b.shape[0]
    wood, cloth = (mask > 9) & (mask < 30), (mask > 50) & (mask < 80)
    for key, slots in J['geoms'].items():
        d = slots['page']
        # a triangle is wood where most of it is (a clock's skin stains the wood)
        uv = np.frombuffer(raw, np.uint16, 2 * d['n'], d['o'][2]).reshape(-1, 2) / 65535
        ix = np.frombuffer(raw, np.uint16, d['i'], d['o'][3]).reshape(-1, 3)
        inside = np.array([[1 / 3] * 3, [.6, .2, .2], [.2, .6, .2], [.2, .2, .6], [.45, .45, .1], [.1, .45, .45], [.45, .1, .45]])
        p = np.clip(np.einsum('kj,tjc->tkc', inside, uv[ix]) * size, 0, size - 1).astype(int)
        stuff = wood[p[..., 1], p[..., 0]].mean(1) > .5

        def corner(at, old, kind):
            shade = np.frombuffer(raw, np.uint8, 4 * d['n'], d['o'][4]).reshape(-1, 4)[old, 0]
            at['s'] = blob.put('shade', room.planes(np.stack([shade, kind * np.uint8(255)], 1)))
        parts[key.split('.')[1]] = shape(blob, raw, d, corner, stuff if key == 't.clock' else np.zeros(len(ix), bool))
    # Polish and gilding share a channel: 0 cloth, .17 to .50 bare stuff (.17 + .62 x its roughness), .84 (matt) to
    # 1 (bright) gilding. From afar neighbours blend, and in this order no blend looks like a third thing.
    gilt, rough = np.clip((mask / 255. - .30) / .70, 0, 1), b[..., 2] / 255.
    bare = np.where(cloth, 0, .17 + .62 * np.minimum(rough, .53))
    polish = (1 - gilt) * bare + gilt * (1 - .16 * np.clip((rough - .2) / .2, 0, 1))
    pics = {'colour': ('data', [a[..., :3]], 84), 'turn': ('two', [b[..., 0], b[..., 1]], 82),
            'polish': ('two', [np.round(polish * 255).astype(np.uint8), np.minimum(a[..., 3].astype(int) * 2, 255).astype(np.uint8)], 84)}
    finish(out, dict(v=1, id=name, parts=parts), blob, pics)


if __name__ == '__main__':
    room.CACHE = os.environ.get('CACHE', '/tmp/chackmate-table')
    os.makedirs(room.CACHE, exist_ok=True)
    {'set': make_set, 'board': make_board}[sys.argv[1]](*sys.argv[2:])
