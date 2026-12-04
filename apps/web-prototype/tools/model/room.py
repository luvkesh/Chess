"""How close a built set's pieces come to one another on the board, for checking a set that
widens build.py's square rule (SQUARE in its module).

  /opt/bv/bin/python tools/model/room.py <pack> <set>      (pack: meshes/<pack>.txt)

For every two pieces (of either army; never the two kings, which the rules keep apart),
standing on squares next to each other along a rank or a file, either way round, it finds the
height at which they come closest and prints how much of the 1.0 between their squares'
middles they fill there. Under 1.0 they stand apart; keep the
worst pair at 0.97 or under so a cape and a gown never seem to touch. It also prints how much
the whole set could still grow by that measure."""
import base64
import gzip
import json
import os
import sys

import numpy as np

here = os.path.dirname(os.path.abspath(__file__))


def points(path, sid):
    """{(side, type): (n, 3) points of the 'show' mesh, game units, y up}"""
    d = json.load(open(path))
    raw = gzip.decompress(base64.b64decode(d['sets'][sid]['bin']))
    hl = int(np.frombuffer(raw[:4], np.uint32)[0])
    head = json.loads(raw[4:4 + hl])
    out = {}
    for key, slots in head['geoms'].items():
        parts = key.split('.')
        if parts[-1] != 'show':
            continue
        side, t = (parts[0], parts[1]) if len(parts) == 3 else ('w', parts[0])
        ps = []
        for g in slots.values():
            box = np.array(g['box'])
            q = np.frombuffer(raw, np.uint16, g['n'] * 3, g['o'][0]).reshape(-1, 3).astype(np.float64) / 65535
            ps.append(box[:3] + q * (box[3:] - box[:3]))
        out[side, t] = np.concatenate(ps)
        if len(parts) == 2:
            out['b', t] = out[side, t]
    return out


def need(A, B, axis, band=0.02):
    """the most of the gap between two squares' middles that A (at 0) and B (at +1 along axis)
    fill at any one height"""
    top = min(A[:, 1].max(), B[:, 1].max())
    worst = 0.0
    for y in np.arange(0, top, band):
        a = A[(A[:, 1] >= y) & (A[:, 1] < y + band)]
        b = B[(B[:, 1] >= y) & (B[:, 1] < y + band)]
        if len(a) and len(b):
            worst = max(worst, a[:, axis].max() - b[:, axis].min())
    return worst


def main():
    pack, sid = sys.argv[1:3]
    P = points(os.path.join(here, '..', '..', 'meshes', pack + '.txt'), sid)
    # any two pieces may meet, of either army (both face the same way, as a set with face:
    # 'viewer' stands): all but two kings, which the rules keep apart
    ps = sorted(P)
    pairs = []
    for i, a in enumerate(ps):
        for b in ps[i:]:
            if a[1] == 'k' and b[1] == 'k':
                continue
            for axis in (0, 2):
                n = max(need(P[a], P[b], axis), need(P[b], P[a], axis))
                pairs.append((n, a[0] + a[1], b[0] + b[1], 'x' if axis == 0 else 'z'))
    pairs.sort(reverse=True)
    print('closest pairs:', ', '.join('%s %s along %s %.2f' % (a, b, ax, n) for n, a, b, ax in pairs[:6]))
    for side in 'wb':
        print(side, 'heights:', ' '.join('%s %.2f' % (t, P[side, t][:, 1].max()) for t in 'kqbnrp' if (side, t) in P))
    worst = pairs[0][0]
    print('worst %.2f: the set could grow by x%.2f and keep 0.97' % (worst, 0.97 / worst))


if __name__ == '__main__':
    main()
