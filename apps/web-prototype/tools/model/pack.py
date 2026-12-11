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
        for slot, (pos, nrm, uv, idx) in slots.items():
            pos = np.asarray(pos, np.float64)
            lo, hi = pos.min(0), pos.max(0)
            span = np.where(hi - lo > 1e-9, hi - lo, 1)
            q = np.round((pos - lo) / span * 65535).astype(np.uint16)
            n = np.asarray(nrm, np.float64)
            n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            n8 = np.round(n * 127).astype(np.int8)
            u16 = np.round(np.clip(np.asarray(uv, np.float64), 0, 1) * 65535).astype(np.uint16)
            nv = len(pos)
            ix = np.asarray(idx).astype(np.uint32 if nv > 65535 else np.uint16)
            o = [put(q), put(n8), put(u16), put(ix)]
            head['geoms'][key][slot] = {'n': int(nv), 'i': int(len(ix)), 'box': [float(x) for x in list(lo) + list(hi)], 'o': o}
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
    raw = gzip.decompress(gz)
    n = int(np.frombuffer(raw[:4], np.uint32)[0])
    head = json.loads(raw[4:4 + n])
    out = {}
    for key, slots in head['geoms'].items():
        out[key] = {}
        for slot, d in slots.items():
            o, nv, ni, b = d['o'], d['n'], d['i'], np.array(d['box'])
            q = np.frombuffer(raw, np.uint16, nv * 3, o[0]).reshape(-1, 3).astype(np.float64) / 65535
            out[key][slot] = {'pos': b[:3] + q * (b[3:] - b[:3]),
                              'nrm': np.frombuffer(raw, np.int8, nv * 3, o[1]).reshape(-1, 3) / 127,
                              'uv': np.frombuffer(raw, np.uint16, nv * 2, o[2]).reshape(-1, 2) / 65535,
                              'idx': np.frombuffer(raw, np.uint32 if nv > 65535 else np.uint16, ni, o[3])}
    return out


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
    if len(sys.argv) < 3 or sys.argv[1] != 'tobin':
        raise SystemExit('usage: python3 tools/model/pack.py tobin meshes/<pack>.txt [...]')
    for p in sys.argv[2:]:
        q = os.path.splitext(p)[0] + '.bin'
        write_bin(q, read_pack(p))
        assert read_pack(q) == read_pack(p), p
        print(q, os.path.getsize(p), '->', os.path.getsize(q))
