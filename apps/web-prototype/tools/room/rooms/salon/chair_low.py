"""The wing chair as the game shows it: about 7,000 triangles wearing the dense one's detail.
Run with Blender's Python after chair.py: chair_low.py OUT WORK"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
import parts as P

OUT, WORK = sys.argv[1], sys.argv[2]
P.clear()
hi, lo = np.load(WORK + '/chair-hi.npz'), np.load(WORK + '/chair-lo.npz')
body = P.lighter(lo['V'], lo['F'], 2750, half=True)
legs = P.lighter(*P.cut(lo['GV'], lo['GF'], lambda v: v[:, 0] > 0), 620)
V, F = P.join(body, legs)
V, F, N, UV = P.unwrap(V, F, angle=62, margin=0.004)
N = P.flatmid(V, N)
print('light model: %d triangles a half' % len(F), flush=True)


def lumps(p, k, seed):
    r = np.random.default_rng(seed)
    s = np.zeros(len(p))
    for i in range(7):
        d = r.standard_normal(3)
        d *= k * (.5 + r.random()) / np.linalg.norm(d)
        s += np.sin(p @ d + r.random() * 6.28)
    return s / 7


v, n = hi['V'], hi['N']
# worn where hands and heads rest, deeper in the folds; a little uneven everywhere
top = np.clip(n[:, 1], 0, 1) * (np.abs(v[:, 0]) > 1.7) * np.clip((v[:, 1] - 3.3) / .4, 0, 1) * np.clip((v[:, 2] + 0.9) / 1.2, 0, 1)
seat = np.clip(n[:, 1], 0, 1) * (np.abs(v[:, 0]) < 1.45) * np.exp(-((v[:, 2] - .55) / .8) ** 2 - (v[:, 0] / .9) ** 2) * (v[:, 1] < 3)
t = 1 + 0.16 * lumps(v, 2.1, 5) + 0.10 * lumps(v, 7.5, 6)
base = np.array([0.150, 0.050, 0.0215])
worn = np.array([0.235, 0.092, 0.040])
w = np.clip(0.75 * top + 0.55 * seat, 0, 1)[:, None]
leather = (base * (1 - w) + worn * w) * t[:, None]
high = [(v, hi['F'], n, leather, 0.0), (hi['BV'], hi['BF'], hi['BN'], np.array([0.62, 0.40, 0.135]), 1.0), (hi['GV'], hi['GF'], hi['GN'], np.array([0.055, 0.019, 0.010]), 0.0)]
out = P.detail(WORK, (V, F, N, UV), high, 1024, 0.09, 0.22, samples=4, rays=24)
P.dress(out, OUT, 'chair', (0.43, 0.27), dirt=0.55)
half = dict(mat='chair', V=V, F=F, N=N, UV=UV)
P.save(OUT + '/chair.part', [half, dict(P.mirror(half))])
