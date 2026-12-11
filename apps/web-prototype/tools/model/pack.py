"""Writes a pack of modelled sets for the game (pieces3d.js loadPack).

meshes/<pack>.bin (version 2, what build.py writes): the bytes b'CMP2', a u32 header length, a
JSON header, then the blobs it points at:
  { v: 2, sets: { id: { bin: [at, n], w: { albedo: [at, n, type], mr, glow?, normal? }, b: {...} } } }
(at counts from the end of the header). bin is the gzipped geometry buffer below; the pictures
are their own webp bytes. The same content as version 1 without base64, so about a quarter
smaller: the game artifact holds every pack within one version's 256 MB.
meshes/<pack>.txt (version 1, still read): JSON { sets: { id: { bin, w: { albedo, ... } } } },
bin as base64 text and the pictures as data URLs.
  python3 tools/model/pack.py tobin meshes/<pack>.txt [...]   writes <pack>.bin beside each, losslessly
  python3 tools/model/pack.py specks meshes/<pack>.bin [...]  moves stray specks onto their faces (see specks)

The geometry buffer is gzip(u32 header length + JSON header + 4-byte aligned arrays). Each geometry
is quantised: positions as uint16 inside its box, normals as int8, uvs as uint16 (0..1), indices
as uint16 (uint32 past 65535 vertices). Pure numpy, so it runs inside Blender's Python too."""
import base64
import gzip
import json
import os
import sys

import numpy as np

MAGIC = b'CMP2'


def encode_set(geoms):
    return base64.b64encode(encode_geo(geoms)).decode()


def encode_geo(geoms):
    """geoms: { 'w.k.show': { slot: (pos Nx3, nrm Nx3, uv Nx2, idx M) } } in game units (y up)."""
    return _buffer({key: {slot: _quantise(*a) for slot, a in slots.items()} for key, slots in geoms.items()})


def _quantise(pos, nrm, uv, idx):
    pos = np.asarray(pos, np.float64)
    lo, hi = pos.min(0), pos.max(0)
    span = np.where(hi - lo > 1e-9, hi - lo, 1)
    n = np.asarray(nrm, np.float64)
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    return {'box': [float(x) for x in list(lo) + list(hi)],
            'q': np.round((pos - lo) / span * 65535).astype(np.uint16),
            'n8': np.round(n * 127).astype(np.int8),
            'u16': np.round(np.clip(np.asarray(uv, np.float64), 0, 1) * 65535).astype(np.uint16),
            'idx': np.asarray(idx)}


def _buffer(geoms):
    """quantised geometries ({ key: { slot: { box, q, n8, u16, idx } } }, as _quantise or _raw
    give them) as the gzipped geometry buffer"""
    head, blobs, off = {'geoms': {}}, [], [0]

    def put(a):
        b = np.ascontiguousarray(a).tobytes()
        b += b'\0' * ((-len(b)) % 4)
        at = off[0]
        blobs.append(b)
        off[0] += len(b)
        return at

    for key, slots in geoms.items():
        head['geoms'][key] = {}
        for slot, g in slots.items():
            nv = len(g['q'])
            ix = np.asarray(g['idx']).astype(np.uint32 if nv > 65535 else np.uint16)
            o = [put(g['q']), put(g['n8']), put(g['u16']), put(ix)]
            head['geoms'][key][slot] = {'n': int(nv), 'i': int(len(ix)), 'box': g['box'], 'o': o}
    body = b''.join(blobs)
    rel = {k: {sl: list(d['o']) for sl, d in v.items()} for k, v in head['geoms'].items()}
    shift = 0
    for _ in range(8):   # offsets count from the buffer start, so the header's own length is in them
        for k, v in head['geoms'].items():
            for sl, d in v.items():
                d['o'] = [x + shift for x in rel[k][sl]]
        hj = json.dumps(head, separators=(',', ':')).encode()
        hj += b' ' * ((-(4 + len(hj))) % 4)
        if 4 + len(hj) == shift:
            break
        shift = 4 + len(hj)
    assert 4 + len(hj) == shift
    raw = np.uint32(len(hj)).tobytes() + hj + body
    return gzip.compress(raw, 9, mtime=0)


def data_url(img_bytes, mime='image/webp'):
    return 'data:%s;base64,%s' % (mime, base64.b64encode(img_bytes).decode())


def write_bin(path, sets):
    """sets: { id: { 'bin': gzipped geometry bytes, 'w': { name: (bytes, type) }, 'b': {...} } }"""
    head, blobs, at = {'v': 2, 'sets': {}}, [], [0]

    def put(b, kind=None):
        r = [at[0], len(b)] + ([kind] if kind else [])
        blobs.append(b)
        at[0] += len(b)
        return r

    for sid, d in sets.items():
        o = head['sets'][sid] = {'bin': put(d['bin'])}
        for side in ('w', 'b'):
            if d.get(side):
                o[side] = {k: put(b, kind) for k, (b, kind) in d[side].items() if b is not None}
    hj = json.dumps(head, separators=(',', ':')).encode()
    with open(path, 'wb') as f:
        f.write(MAGIC + np.uint32(len(hj)).tobytes() + hj + b''.join(blobs))


def read_pack(path):
    """either version, as { id: { 'bin': gzipped geometry bytes, 'w': { name: (bytes, type) }, 'b': ... } }"""
    raw = open(path, 'rb').read()
    out = {}
    if raw[:4] == MAGIC:
        n = int(np.frombuffer(raw[4:8], np.uint32)[0])
        head, base = json.loads(raw[8:8 + n]), 8 + n
        cut = lambda r: raw[base + r[0]:base + r[0] + r[1]]
        for sid, d in head['sets'].items():
            out[sid] = {'bin': cut(d['bin'])}
            for side in ('w', 'b'):
                if side in d:
                    out[sid][side] = {k: (cut(r), r[2] if len(r) > 2 else 'image/webp') for k, r in d[side].items()}
        return out
    for sid, d in json.loads(raw)['sets'].items():
        out[sid] = {'bin': base64.b64decode(d['bin'])}
        for side in ('w', 'b'):
            if side in d:
                out[sid][side] = {}
                for k, u in d[side].items():
                    kind, data = u[5:].split(';base64,', 1)
                    out[sid][side][k] = (base64.b64decode(data), kind)
    return out


def geometry(gz):
    """a pack's gzipped geometry buffer as { key: { slot: { 'pos', 'nrm', 'uv', 'idx' } } }, positions in game units"""
    out = {}
    for key, slots in _raw(gz).items():
        out[key] = {}
        for slot, g in slots.items():
            b = np.array(g['box'])
            out[key][slot] = {'pos': b[:3] + g['q'].astype(np.float64) / 65535 * (b[3:] - b[:3]),
                              'nrm': g['n8'] / 127, 'uv': g['u16'] / 65535, 'idx': g['idx']}
    return out


def _raw(gz):
    """a pack's gzipped geometry buffer as its quantised arrays (copies, free to change):
    { key: { slot: { box, q, n8, u16, idx } } }"""
    raw = gzip.decompress(gz)
    n = int(np.frombuffer(raw[:4], np.uint32)[0])
    head = json.loads(raw[4:4 + n])
    out = {}
    for key, slots in head['geoms'].items():
        out[key] = {}
        for slot, d in slots.items():
            o, nv, ni = d['o'], d['n'], d['i']
            out[key][slot] = {'box': d['box'],
                              'q': np.frombuffer(raw, np.uint16, nv * 3, o[0]).reshape(-1, 3).copy(),
                              'n8': np.frombuffer(raw, np.int8, nv * 3, o[1]).reshape(-1, 3).copy(),
                              'u16': np.frombuffer(raw, np.uint16, nv * 2, o[2]).reshape(-1, 2).copy(),
                              'idx': np.frombuffer(raw, np.uint32 if nv > 65535 else np.uint16, ni, o[3]).copy()}
    return out


def specks(g):
    """moves the specks of one geometry (as _raw gives it, changed in place) onto the faces they
    touch, and returns how many triangles moved.

    A speck is a triangle whose three corners sit on one point of the atlas: part of a patch too
    small to be given a place of its own (sculpt.py's chart). Packs built before 11 Dec 2026 left
    those points wherever the atlas packer set them, in the gaps between other parts, so the
    speck took the colour of whatever was painted there: gold flecks on enamel, pale ones on a
    dark figure. Each run of touching specks now takes the middle of the real face it shares the
    most edges with (failing that, corners; failing that, the nearest), as sculpt.py now builds
    them. Specks already inside a face near them are left as they are, so a second run moves none."""
    t = g['idx'].astype(np.int64).reshape(-1, 3)
    u = g['u16'].astype(np.int64)
    tu = u[t]                                                      # (M, 3, 2)
    speck = (tu[:, 0] == tu[:, 1]).all(1) & (tu[:, 1] == tu[:, 2]).all(1)
    if not speck.any() or speck.all():
        return 0
    # the atlas's seams split a corner into one vertex per patch: corners that stand on one spot
    # share a place id
    _, place = np.unique(g['q'], axis=0, return_inverse=True)
    tp = place.ravel()[t]                                          # (M, 3)
    real = np.nonzero(~speck)[0]
    at = {}                                                        # place -> real triangles on it
    edge = {}                                                      # (place, place) -> real triangles along it
    for i in real:
        a, b, c = (int(x) for x in tp[i])
        for p in (a, b, c):
            at.setdefault(p, []).append(i)
        for e in ((a, b), (b, c), (c, a)):
            edge.setdefault((min(e), max(e)), []).append(i)
    # runs of specks that touch at a corner
    sp = np.nonzero(speck)[0]
    root = {int(i): int(i) for i in sp}

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i

    first = {}
    for i in sp:
        for p in tp[i]:
            j = first.setdefault(int(p), int(i))
            if j != i:
                root[find(int(i))] = find(j)
    runs = {}
    for i in sp:
        runs.setdefault(find(int(i)), []).append(int(i))

    # each real face's middle and size on the atlas (in its own units: a texel is about 16 x 32)
    fu = tu.astype(np.float64)
    den = (fu[:, 1, 1] - fu[:, 2, 1]) * (fu[:, 0, 0] - fu[:, 2, 0]) + (fu[:, 2, 0] - fu[:, 1, 0]) * (fu[:, 0, 1] - fu[:, 2, 1])
    area = 0.5 * np.abs(den)
    mid = np.round(fu.mean(1)).astype(np.int64)

    def placed(pt, tris):
        """is the atlas point pt on one of these real faces (or at the middle of one)?"""
        for j in tris:
            if np.abs(pt - mid[j]).max() <= 1:
                return True
            if area[j] < 1e-6:
                continue
            a, b, c = fu[j]
            l1 = ((b[1] - c[1]) * (pt[0] - c[0]) + (c[0] - b[0]) * (pt[1] - c[1])) / den[j]
            l2 = ((c[1] - a[1]) * (pt[0] - c[0]) + (a[0] - c[0]) * (pt[1] - c[1])) / den[j]
            if min(l1, l2, 1 - l1 - l2) > -1e-3:
                return True
        return False

    TEXEL = 256                                                    # a face of at least a texel is a safer home
    real_used = np.zeros(len(u), bool)
    real_used[t[real].ravel()] = True
    t0 = t.copy()                                                  # the corners as they came (t changes below)
    q, n8 = [g['q']], [g['n8']]
    extra, given, dup, moved = [], {}, {}, 0
    centre = None
    for run in runs.values():
        places = {int(p) for i in run for p in tp[i]}
        near = {j for p in places for j in at.get(p, ())}
        ring = near | {j for k in near for p in tp[k] for j in at.get(int(p), ())}
        if all(placed(tu[i, 0], ring) for i in run):
            continue
        votes = {}
        for i in run:
            a, b, c = (int(x) for x in tp[i])
            for e in ((a, b), (b, c), (c, a)):
                for j in edge.get((min(e), max(e)), ()):
                    votes[j] = votes.get(j, 0) + 1
        if not votes:
            for p in places:
                for j in at.get(p, ()):
                    votes[j] = votes.get(j, 0) + 1
        if votes:
            face = max(votes, key=lambda j: (area[j] >= TEXEL, votes[j], area[j], -j))
        else:                                                      # a loose bit all of specks
            if centre is None:
                bx = np.array(g['box'])
                centre = (bx[:3] + g['q'].astype(np.float64) / 65535 * (bx[3:] - bx[:3]))[t0].mean(1)
            pool = real[area[real] >= TEXEL] if (area[real] >= TEXEL).any() else real
            face = int(pool[np.argmin(((centre[pool] - centre[run].mean(0)) ** 2).sum(1))])
            if all(placed(tu[i, 0], (face,)) for i in run):
                continue
        to = tuple(int(x) for x in mid[face])
        for i in run:
            for k in range(3):
                v = int(t[i, k])
                if not real_used[v] and given.setdefault(v, to) == to:
                    u[v] = to
                    continue
                if (v, to) not in dup:
                    dup[v, to] = len(u) + len(extra)
                    extra.append((v, to))
                t[i, k] = dup[v, to]
        moved += len(run)
    if extra:
        vs = np.array([v for v, _ in extra])
        q.append(g['q'][vs])
        n8.append(g['n8'][vs])
        u = np.concatenate([u, np.array([to for _, to in extra], np.int64)])
    g['q'], g['n8'] = np.concatenate(q), np.concatenate(n8)
    g['u16'] = u.astype(np.uint16)
    g['idx'] = t.ravel()
    return moved


def fix_specks(path):
    """rewrites a pack (.bin or .txt) with every speck of its sculpted sets moved onto its face
    (see specks); the pictures and every other triangle stay as they are. Only sets that
    sculpt.py made (the ones with a normal map) are touched: a set built by kit.py may map a
    whole face to one point of its atlas on purpose. Returns { set: { key: (moved, triangles) } }"""
    sets, said = read_pack(path), {}
    for sid, d in sets.items():
        if not any('normal' in d.get(side, {}) for side in ('w', 'b')):
            continue
        geo = _raw(d['bin'])
        said[sid] = {}
        for key, slots in geo.items():
            for slot, g in slots.items():
                n = specks(g)
                if n:
                    said[sid][key if len(slots) == 1 else key + '/' + slot] = (n, len(g['idx']) // 3)
        if said[sid]:
            d['bin'] = _buffer(geo)
    if any(said.values()):
        if path.endswith('.bin'):
            write_bin(path, sets)
        else:
            with open(path, 'w') as f:
                json.dump({'v': 1, 'sets': {sid: {'bin': base64.b64encode(d['bin']).decode(),
                                                  **{side: {k: data_url(b, kind) for k, (b, kind) in d[side].items()}
                                                     for side in ('w', 'b') if side in d}}
                                            for sid, d in sets.items()}}, f, separators=(',', ':'))
    return said


def pack_path(base):
    """meshes/<pack> as it stands: the .bin if there is one, else the .txt"""
    return base + '.bin' if os.path.exists(base + '.bin') or not os.path.exists(base + '.txt') else base + '.txt'


def write_pack(path, sets):
    """sets: { id: { 'geoms': {...}, 'w': {'albedo': webp, 'mr': webp, 'glow'?: webp}, 'b': {...} } }
    Geometry keys are '<type>.<lod>' (shared by both sides) or '<side>.<type>.<lod>'.
    A path ending in .bin is written as version 2, any other as version 1."""
    if path.endswith('.bin'):
        return write_bin(path, {sid: {'bin': encode_geo(d['geoms']),
                                      **{side: {k: (v, 'image/webp') for k, v in d[side].items() if v is not None} for side in ('w', 'b') if side in d}}
                                for sid, d in sets.items()})
    out = {'v': 1, 'sets': {}}
    for sid, d in sets.items():
        o = out['sets'][sid] = {'bin': encode_set(d['geoms'])}
        for side in ('w', 'b'):
            if side in d:
                o[side] = {k: data_url(v) for k, v in d[side].items() if v is not None}
    with open(path, 'w') as f:
        json.dump(out, f, separators=(',', ':'))


if __name__ == '__main__':
    if len(sys.argv) < 3 or sys.argv[1] not in ('tobin', 'specks'):
        raise SystemExit('usage: python3 tools/model/pack.py tobin meshes/<pack>.txt [...]\n'
                         '       python3 tools/model/pack.py specks meshes/<pack>.bin [...]   (moves stray specks onto their faces, in place)')
    if sys.argv[1] == 'specks':
        for p in sys.argv[2:]:
            said = fix_specks(p)
            for sid, keys in said.items():
                for key, (n, m) in keys.items():
                    print('%s %s %s: %d of %d triangles moved' % (p, sid, key, n, m))
            print(p, 'rewritten' if any(said.values()) else 'has no stray specks' if said else 'has no sculpted set: left as it is')
        raise SystemExit(0)
    for p in sys.argv[2:]:
        q = os.path.splitext(p)[0] + '.bin'
        write_bin(q, read_pack(p))
        assert read_pack(q) == read_pack(p), p
        print(q, os.path.getsize(p), '->', os.path.getsize(q))
