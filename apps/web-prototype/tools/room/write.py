#!/usr/bin/env python3
"""Writes a finished room's pack: python3 write.py WORK OUT.bin

WORK holds what the other steps left there: room.json and room.bin (shapes, room.js), lm.f32,
lmdir.f32 and verts_out.f32 (light, bake.cpp), env.f32 and envtable.f32 (reflections, env.js; the
room can be shown without them, which is how env.js itself takes them). The format is described at
the top of src/rooms3d.js."""
import gzip, hashlib, io, json, os, struct, subprocess, sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
Image.MAX_IMAGE_PIXELS = None


# ---- shapes -------------------------------------------------------------------------------------
def planes(a):
    """Differences down the vertices, folded to small positive numbers, a byte plane at a time."""
    a = np.asarray(a)
    bits = a.dtype.itemsize * 8
    u = a.view(np.uint16 if bits == 16 else np.uint8).reshape(len(a), -1)
    out = []
    for c in range(u.shape[1]):
        d = np.diff(u[:, c].astype(np.int64), prepend=0)
        d = (d + (1 << (bits - 1))) % (1 << bits) - (1 << (bits - 1))
        z = np.where(d >= 0, d * 2, -d * 2 - 1).astype(np.uint32)
        out += [(z >> s & 255).astype(np.uint8).tobytes() for s in range(0, bits, 8)]
    return b''.join(out)


def octahedral(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9)
    o = n[:, :2].copy()
    neg = n[:, 2] < 0
    o[neg] = (1 - np.abs(n[neg][:, 1::-1])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    return (np.round(o * 1023) * 32).clip(-32736, 32736).astype(np.int16)


def rgbe(e):
    m = np.maximum(e.max(1), 1e-9)
    x = np.floor(np.log2(m)) + 1
    k = np.round(e / np.exp2(x)[:, None] * 255).clip(0, 255)
    return np.concatenate([k, (x + 128).clip(0, 255)[:, None]], 1).astype(np.uint8)


def soft(e, most):
    """Light never above `most`, its colour kept: a lamp's own holder would else be a white blot."""
    top = np.maximum(e.max(-1, keepdims=True), 1e-9)
    knee = most * .5
    return np.maximum(e, 0) * np.where(top > knee, (knee + (most - knee) * (1 - np.exp(-(top - knee) / (most - knee)))) / top, 1)


def shapes(work, J, light):
    raw = open(work + '/room.bin', 'rb').read()
    take = lambda at, n, c, t=np.float32: np.frombuffer(raw, t, n * c, at).reshape(n, c)
    vo = np.fromfile(work + '/verts_out.f32', np.float32).reshape(-1, 8)
    # one grid for everything of one zone, so that neighbours in different materials share their edge exactly
    zones, groups, thin = {}, [], [struct.pack('<I', len(J['groups']))]
    for g in J['groups']:
        p = take(g['pos'], g['n'], 3)
        z = zones.setdefault(g.get('zone', ''), [np.full(3, 1e9), np.full(3, -1e9)])
        z[0], z[1] = np.minimum(z[0], p.min(0)), np.maximum(z[1], p.max(0))
    side = {k: max(Image.open(p['file']).size) >> p.get('half', 0) for k, p in J['pics'].items()}
    easy = J.get('simplify', {})
    for g in J['groups']:
        n, m = g['n'], J['mats'][g['mat']]
        pos, nor, uv = take(g['pos'], n, 3), take(g['nor'], n, 3), take(g['uv'], n, 2) * [1, -1] + [0, 1]
        lo, hi = zones[g.get('zone', '')]
        size = np.full(3, (hi - lo).max())
        q = np.round((pos - lo) / size * 65535).astype(np.uint16)
        u0 = uv.min(0); us = np.maximum(uv.max(0) - u0, 1e-6)
        quv = np.round((uv - u0) / us * 65535).astype(np.uint16)
        tint = take(g['tint'], n, 3).clip(0) * m.get('tint', [1, 1, 1])
        tk = max(tint.max(), 1e-4)
        shade = take(g['shade'], n, 1) if 'shade' in g else np.ones((n, 1), np.float32)
        qt = np.concatenate([np.round(np.sqrt(tint / tk) * 255), np.round(shade.clip(0, 1) * 255)], 1).astype(np.uint8)
        cols = [q, octahedral(nor), quv, qt]
        # what else a corner carries, and how far it may be off where a corner is taken away
        carried = [(nor, .20), (np.sqrt(tint / tk), .05), (shade, .10)]
        px = max([side[m[k]] for k in 'cnr' if k in m] or [0])
        if px:
            carried.append((uv - u0, 2 / px))
        if g['mode'] == 'map':
            lm = take(g['uv2'], n, 2)
            cols.append((np.round(lm * 32767) * 2).clip(0, 65535).astype(np.uint16))
            carried.append((lm, .5 / J['size']))
        else:
            v = vo[g['v0']:g['v0'] + n]
            d = np.concatenate([v[:, 3:6].clip(-1, 1), v[:, 6:7].clip(0, 1)], 1)
            e = soft(v[:, :3] * light, m.get('most', J['light'].get('most', 60)))
            cols += [rgbe(e), np.round(d * 127).astype(np.int8)]
            carried += [(np.log(e + .03), .16), (d, .25)]
        # corners that came out the same are one corner
        flat = np.concatenate([c.reshape(n, -1).view(np.uint8).reshape(n, -1) for c in cols], 1)
        _, first, same = np.unique(flat.view([('', np.uint8)] * flat.shape[1]).ravel(), return_index=True, return_inverse=True)
        ix = same.ravel()[np.frombuffer(raw, np.uint32, g['ni'], g['idx'])].reshape(-1, 3)
        ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])].astype(np.uint32)
        val = [(a[first, c] / t).astype(np.float32) for a, t in carried for c in range(a.shape[1]) if np.ptp(a[first, c]) > t * .5]
        drift = easy.get('parts', {}).get(g.get('part', ''), easy.get('mats', {}).get(g['mat'], easy.get('drift', .008)))
        thin += [struct.pack('<IIIff', len(first), ix.size, len(val), drift, min(drift, .0008)), np.ones(len(val), np.float32).tobytes(),
                 (q[first] / 65535 * size + lo).astype(np.float32).tobytes(), np.stack(val, 1).tobytes() if val else b'', ix.tobytes()]
        ball = (pos.min(0) + pos.max(0)) / 2
        groups.append([g, [c[first] for c in cols], ix, dict(
            box=[*map(float, lo), *map(float, size)], uv=[*map(float, u0), *map(float, us)], tk=float(tk),
            span=[round(float(x), 3) for x in (*pos.min(0) - .001, *pos.max(0) + .001)],
            ball=[*map(float, ball), float(np.sqrt(((pos - ball) ** 2).sum(1).max()))])])

    def tool(name, parts):
        exe = f'{work}/{name}'
        if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(f'{HERE}/{name}.cpp'):
            subprocess.check_call(['g++', '-O3', '-march=native', '-fopenmp', '-o', exe, f'{HERE}/{name}.cpp'])
        open(exe + '.in', 'wb').write(b''.join(parts))
        subprocess.check_call([exe, exe + '.in', exe + '.out'])
        return np.fromfile(exe + '.out', np.uint32)

    # triangles nobody would miss go; then the rest in the order the card likes
    before, at = sum(g[2].size for g in groups) // 3, 0
    if not os.environ.get('WHOLE'):
        done = tool('simplify', thin)
        for g in groups:
            g[2] = done[at + 1:at + 1 + done[at]]; at += 1 + len(g[2])
    print('simplified: %d triangles, from %d' % (sum(g[2].size for g in groups) // 3, before))
    done = tool('order', [struct.pack('<I', len(groups))] + [b for g in groups for b in (struct.pack('<II', len(g[1][0]), g[2].size), g[2].tobytes())])

    at, blob, heads, off, sizes = 0, [], [], 0, {}
    def put(kind, b):
        nonlocal off
        blob.append(b); o = off; off += len(b); sizes[kind] = sizes.get(kind, 0) + len(b)
        return o
    for g, cols, ix, h in groups:
        ni = ix.size
        n = int(done[at]); old = done[at + 1:at + 1 + n]; ix = done[at + 1 + n:at + 1 + n + ni].astype(np.int64); at += 1 + n + ni
        # each index as how far it lies behind the newest vertex so far
        top = np.concatenate([[0], np.maximum.accumulate(ix)[:-1] + 1])
        back = (top - ix).astype(np.uint32)
        a = dict(p=put('position', planes(cols[0][old])), n=put('normal', planes(cols[1][old])), u=put('uv', planes(cols[2][old])), t=put('tint', planes(cols[3][old])))
        if g['mode'] == 'map':
            a['l'] = put('light uv', planes(cols[4][old]))
        else:
            a['e'] = put('light', planes(cols[4][old])); a['d'] = put('direction', planes(cols[5][old]))
        a['i'] = put('index', b''.join((back >> s & 255).astype(np.uint8).tobytes() for s in ((0, 8, 16) if n > 65535 else (0, 8))))
        head = dict(mat=g['mat'], part=g.get('part', ''), n=n, ni=int(ni), at=a, **h)
        if g['mode'] == 'map': head['map'] = 1
        if g.get('pivot'): head['pivot'] = g['pivot']
        heads.append(head)
    data = gzip.compress(b''.join(blob), 9, mtime=0)
    print('shapes: %d triangles, %d corners, %d meshes, %.2f MB as sent (%.2f MB unpacked: %s)' % (
        sum(h['ni'] for h in heads) // 3, sum(h['n'] for h in heads), len(heads), len(data) / 1e6, off / 1e6, ', '.join('%s %.2f' % (k, v / 1e6) for k, v in sizes.items())))
    return heads, data


# ---- pictures -----------------------------------------------------------------------------------
CACHE = None     # a folder in WORK: a picture that has not changed is not packed again


def webp(im, q):
    key = os.path.join(CACHE, hashlib.sha1(im.tobytes() + repr((im.size, im.mode, q)).encode()).hexdigest() + '.webp')
    if not os.path.exists(key):
        f = io.BytesIO()
        im.save(f, 'WEBP', quality=q, method=6)
        open(key, 'wb').write(f.getvalue())
    return open(key, 'rb').read()


def bands(planes8):
    return Image.fromarray(np.concatenate(planes8, 0)).convert('RGB')


def sized(a, wide):
    """`wide` dots across, its height with it (data, or colours already in light); left out: as it is."""
    if not wide or wide == a.shape[1]:
        return a
    to = (wide, round(a.shape[0] * wide / a.shape[1]))
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize(to, Image.LANCZOS)) for c in range(a.shape[2])], -1)


def shrink(a, k):
    """Halves k times by averaging (data, or colours already in light)."""
    for _ in range(k):
        a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
    return a


def coded(x, k):
    """Light in eight bits: sqrt(x / (1 + x)), x in units of k (undone by opened() in rooms3d.js)."""
    x = np.maximum(x, 0) / k
    return np.round(np.sqrt(np.minimum(1.004 * x / (1 + x), 1)) * 255).astype(np.uint8)


def main():
    global CACHE
    work, out = sys.argv[1], sys.argv[2]
    CACHE = work + '/cache'
    os.makedirs(CACHE, exist_ok=True)
    J = json.load(open(work + '/room.json'))
    L = J['light']
    heads, geo = shapes(work, J, L['gain'])
    blobs, pics, off = [geo], {}, len(geo)

    def add(name, data, **d):
        nonlocal off
        pics[name] = dict(at=[off, len(data)], **d)
        blobs.append(data); off += len(data)

    mem = 0
    for name, p in J['pics'].items():
        im = Image.open(p['file'])
        if p['kind'] == 'two':
            a = np.asarray(im.convert('RGB') if p.get('of') != 'L' else im, np.float32)
            a = sized(a if a.ndim == 3 else a[..., None], p.get('wide'))
            b = [shrink(a[..., c], p.get('half', 0)).round().clip(0, 255).astype(np.uint8) for c in p.get('from', (0, 1))]
            w, h = b[0].shape[1], b[0].shape[0]
            data = webp(bands(b), p.get('q', 88))
        else:
            if p.get('half') or p.get('wide'):
                a = np.asarray(im.convert('RGB'), np.float32) / 255
                a = shrink(sized(np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32), p.get('wide')), p.get('half', 0)).clip(0, 1)
                im = Image.fromarray((np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055) * 255).round().clip(0, 255).astype(np.uint8))
            w, h = im.size
            data = webp(im.convert('RGB'), p.get('q', 82))
        add(name, data, kind=p['kind'], **{k: p[k] for k in ('tile', 'sharp', 'levels', 'keep') if k in p})
        mem += w * h * (1 if p.get('levels') == 1 else 4 / 3)
    S = J['size']
    lm = soft(np.fromfile(work + '/lm.f32', np.float32).reshape(S, S, 4)[..., :3] * L['gain'], L.get('most', 60))
    add('light', webp(Image.fromarray(coded(lm, L['k'])), L.get('q', 90)), kind='light', levels=3, sharp=4, keep=1)
    ld = np.fromfile(work + '/lmdir.f32', np.float32).reshape(S, S, 4)
    ld = shrink(np.concatenate([ld[..., :3] * .5 + .5, ld[..., 3:]], -1), 1)
    add('lightdir', webp(bands([(ld[..., c] * 255).round().clip(0, 255).astype(np.uint8) for c in range(4)]), 88), kind='raw', levels=1)
    mem += S * S * 1.3125 + S * S
    head = dict(v=1, id=J['id'], look=J['look'], light=dict(k=L['k']), mats=J['mats'], flames=J.get('flames', []), fires=J.get('fires', []), steam=J.get('steam', []), groups=heads, pics=pics, geo=[0, len(geo)])
    head.update({k: J[k] for k in ('far', 'birds', 'moves', 'mirrored', 'halos', 'snow') if k in J})          # the open air
    for name, file in (('env', 'env.f32'), ('envtable', 'envtable.f32')):
        if os.path.exists(work + '/' + file):
            e = J['env'][name]; F, n = e['face'], e['sizes']
            a = np.fromfile(work + '/' + file, np.float32).reshape(-1, F * 6, 3)
            add(name, webp(Image.fromarray(coded(a, J['env']['k'])), 92), kind='light', levels=1, face=F, sizes=n)
            mem += a.shape[0] * a.shape[1] if name == 'env' else 0
            head['env'] = dict(k=J['env']['k'])
    verts = sum(g['n'] * (24 if g.get('map') else 28) + g['ni'] * (4 if g['n'] > 65535 else 2) for g in heads)
    head['memory'] = [round(mem), verts]      # on the graphics card: pictures and shapes (test/looks.test.js keeps them within bounds)
    h = json.dumps(head, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    data = b'CRM1' + struct.pack('<I', len(h)) + h + b''.join(blobs)
    open(out, 'wb').write(data)
    print('pictures: %.2f MB as sent; the ten largest: %s' % (sum(len(b) for b in blobs[1:]) / 1e6, ', '.join('%s %d KB' % (k, p['at'][1] / 1e3) for k, p in sorted(pics.items(), key=lambda x: -x[1]['at'][1])[:10])))
    print('on the graphics card: %.1f MB of pictures, %.1f MB of shapes' % (mem / 1e6, verts / 1e6))
    print('%s: %.2f MB' % (out, len(data) / 1e6))


if __name__ == '__main__':
    main()
