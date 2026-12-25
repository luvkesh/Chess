"""The Salon's wing chair: deep-buttoned leather, piped seams and brass nails on cabriole legs."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
import sdf
from sdf import smin, smax, box, ball, bar, rope, ring, step, f32

OUT, WORK = sys.argv[1], sys.argv[2]
TILT, PIV = math.radians(10.5), (0, 2.25, -1.30)
GX, GY, B0 = 0.80, 0.84, 0.62             # the buttons: spacing across, spacing up (every other row shifts), the first row


def noise(p, k, seed=0):
    """soft lumps, about -1..1, in the frame of the points"""
    r = np.random.default_rng(seed)
    s = np.zeros(len(p), f32)
    for i in range(6):
        d = r.standard_normal(3)
        d = d / np.linalg.norm(d) * k * (0.6 + 0.9 * r.random())
        s += np.sin(p @ d.astype(f32) + r.random() * 6.28)
    return s / 6


def back_frame(p):
    q = sdf.turn(p, -TILT, 0, PIV)       # x across, y up the back, z out of it
    return q - np.asarray(PIV, f32)


def tuft(x, y):
    """how far the padding stands out between its buttons, 0 at a button; and how near a button is"""
    a, b = x / GX + (y - B0) / GY, x / GX - (y - B0) / GY
    fa, fb = a - np.floor(a), b - np.floor(b)
    e = np.minimum(np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb)) * 2
    ca, cb = np.minimum(fa, 1 - fa), np.minimum(fb, 1 - fb)
    # the nearest button, in units
    dx, dy = (ca + cb) * GX / 2, (ca - cb) * GY / 2
    s1 = np.sign(fa - .5) * np.sign(fb - .5)
    dx, dy = np.where(s1 > 0, (ca + cb), (ca - cb)) * GX / 2, np.where(s1 > 0, (ca - cb), (ca + cb)) * GY / 2
    d = np.sqrt(dx * dx + dy * dy)
    puff = 1 - (1 - e) ** 2.3
    h = 0.52 * (1 - np.exp(-(d / 0.20) ** 1.5)) + 0.48 * puff
    # small folds run out from each button
    th = np.arctan2(dy, dx)
    h = h + 0.030 * np.cos(th * 9) * np.exp(-((d - 0.17) / 0.09) ** 2)
    return h, d


def half_width(y):
    return 1.60 - 0.02 * y


def top_line(x):
    return 4.18 + 0.30 * np.maximum(np.cos(np.clip(x / 1.6, -1, 1) * math.pi / 2), 0) ** 0.9


def back(p):
    q = back_frame(p)
    x, y, z = q[:, 0], q[:, 1], q[:, 2]
    side = np.abs(x) - half_width(y)
    edge = smax(side, y - top_line(x), 0.35)
    h, d = tuft(x, y)
    # tufting fades out towards the edges, where the leather is pulled over
    m = step(0.05, 0.42, -edge) * step(0.10, 0.45, y)
    front = 0.10 + 0.34 * h * m + 0.10 * (1 - m) * step(-0.02, 0.3, -edge)
    slab = np.maximum(z - front, -z - 0.52)
    return smax(slab, edge, 0.16) * 0.8, q, d, m, front


def buttons():
    out = []
    for j in range(0, 5):
        y = B0 + j * GY / 2 * 2 / 2 * 1.0
    for j in range(-1, 10):
        for i in range(-4, 5):
            x = (i + (0.5 if j % 2 else 0)) * GX
            y = B0 + j * GY / 2
            if abs(x) < 1.36 and 0.35 < y < float(top_line(np.array(x))) - 0.36:
                out.append((x, y))
    return out


BUT = buttons()


def to_world(x, y, z):
    c, s = math.cos(-TILT), math.sin(-TILT)
    return (x, y * c - z * s + PIV[1], y * s + z * c + PIV[2])


def spline(P, n):
    P = np.asarray(P, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(0.5 * (2 * P[i] + (P[i + 1] - P[i - 1]) * t + (2 * P[i - 1] - 5 * P[i] + 4 * P[i + 1] - P[i + 2]) * t ** 2 + (3 * P[i] - P[i - 1] - 3 * P[i + 1] + P[i + 2]) * t ** 3))
    return np.vstack(out + [P[-2][None]])


# the wing seen from the side: s forward from the back's face, y up the back
WING = np.vstack([spline([(-0.30, 0.90), (1.32, 0.95), (1.50, 1.55), (1.62, 2.30), (1.46, 3.05), (1.02, 3.68), (0.45, 4.06), (-0.30, 4.20)], 6)])


def shrunk(P, k):
    """an open line moved k to its right-hand side"""
    d = np.gradient(P, axis=0)
    d = d / np.linalg.norm(d, axis=1, keepdims=True)
    return P + np.stack([-d[:, 1], d[:, 0]], 1) * k


PIPE = shrunk(WING, 0.055)[4:-4]


def wing(p):
    q = back_frame(p)
    X, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    w = X - 1.70 - 0.20 * np.clip(z, 0, 2) - 0.05 * np.clip(z, 0, 2) ** 2          # splayed outward
    e = sdf.outline(np.stack([z, y], 1), WING)
    puff = 0.05 * step(0, 0.5, -e)
    return smax(np.abs(w) - 0.155 - puff, e, 0.22) * 0.85, e, w


ARM_Y = 3.42


def arm_axis(z):
    """the middle of the arm's roll"""
    t = np.clip((z + 1.7) / 3.3, 0, 1)
    return 2.00 + 0.16 * t ** 1.5, ARM_Y + 0.10 * (1 - t) ** 2


def arm(p):
    X, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    ax, ay = arm_axis(z)
    roll = sdf.len2((X - ax - 0.06) * 0.96, y - ay) - 0.43
    body = np.maximum(np.abs(X - ax + 0.10) - 0.27, np.maximum(y - ay, 1.15 - y))
    d = smin(roll, body, 0.16)
    ends = np.maximum(z - 1.62, -1.75 - z)
    # the leather is gathered where it turns over the front
    a = np.arctan2(y - ay, X - ax)
    d = d - 0.012 * np.cos(a * 16) * step(0.8, 1.6, z)
    return smax(d, ends, 0.07) * 0.9


def scroll():
    """the welt round the front of an arm"""
    t = np.linspace(-0.5 * math.pi + 0.05, 1.42 * math.pi, 44)
    ax, ay = arm_axis(np.array(1.6))
    r = 0.405
    P = [(ax + 0.06 + math.sin(-a) * -r, ay + math.cos(a) * -r * -1, 1.625) for a in t]
    P = [(ax + 0.06 + r * math.cos(a), ay + r * math.sin(a), 1.625) for a in np.linspace(-0.62 * math.pi, 1.22 * math.pi, 44)]
    lo = P[0]
    hi = P[-1]
    return [(ax + 0.135, 1.22, 1.625), (ax + 0.135, 2.6, 1.625), (ax + 0.10, 2.92, 1.625)] + P + [(ax - 0.335, 2.95, 1.625), (ax - 0.345, 1.95, 1.625)]


def cushion_plan(x, z):
    w = 1.60 - 0.10 * np.clip((1.9 - z) / 3.2, 0, 1)
    a, b = np.abs(x) - w, np.maximum(z - 1.93, -1.25 - z)
    return smax(a, b, 0.42)


def cushion(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    e = cushion_plan(x, z)
    crown = 0.15 * step(0, 1.3, -e) + 0.016 * noise(np.stack([x, z * 0, z], 1), 5.0, 3)
    v = np.abs(y - 2.34) - 0.33 - crown
    side = e - 0.035 * (1 - np.clip(np.abs(y - 2.34) / 0.33, 0, 1) ** 2)            # the border bellies out
    # pleats pulled in along the seam
    along = np.where(np.abs(x) / 1.6 > np.abs(z) / 1.6, z, x)
    v = v + 0.010 * np.cos(along * 19 + 2 * np.sin(along * 3.1)) * np.exp(-(e / 0.16) ** 2)
    return smax(side, v, 0.09) * 0.9


def loop(f, y, n=120):
    """the outline f = 0 at height y, as points"""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    d = np.stack([np.cos(a), np.sin(a)], 1)
    r = np.full(n, 1.0)
    for _ in range(40):
        r = r - f((d[:, 0] * r).astype(f32), (d[:, 1] * r + 0.3).astype(f32)) * 0.7
    return np.stack([d[:, 0] * r, np.full(n, y), d[:, 1] * r + 0.3], 1)


SEAM = [loop(lambda x, z: cushion_plan(x, z) + 0.01, y) for y in (2.015, 2.665)]


def rail(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    bow = 1.60 + 0.07 * (1 - (x / 1.7) ** 2)
    f = box(p, (0, 1.58, 0), (1.80, 0.43, 1.9), 0.0)
    return smax(np.maximum(np.abs(x) - 1.75, np.maximum(np.abs(y - 1.585) - 0.435, z - bow)), -1.9 - z, 0.05)


def outer(p):
    """the plain outside of the back and arms"""
    q = back_frame(p)
    return smax(np.maximum(np.abs(q[:, 0]) - 1.72 + 0.02 * q[:, 1], np.abs(q[:, 2] + 0.36) - 0.24), np.maximum(q[:, 1] - top_line(q[:, 0]) + 0.05, -1.05 - q[:, 1]), 0.12)


NAILS = []
def nail_rows():
    sc = np.array(scroll())
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(sc, axis=0), axis=1))])
    s = np.arange(0.06, d[-1], 0.118)
    c = np.stack([np.interp(s, d, sc[:, k]) for k in range(3)], 1)
    ax, ay = arm_axis(np.array(1.6))
    mid = np.array([ax + 0.02, 0, 0])
    # just inside the welt
    out = []
    for q in c:
        m = np.array([ax + 0.05, max(q[1], ay) if q[1] > ay - 0.1 else q[1], q[2]])
        v = np.array([ax + 0.06 if q[1] > ay - .25 else ax - 0.10, ay if q[1] > ay - .25 else q[1], q[2]]) - q
        l = np.linalg.norm(v)
        out.append(q + v / max(l, 1e-6) * 0.085)
    a = [tuple(q) for q in out]
    b = [(x, 1.23, 1.605 + 0.07 * (1 - (x / 1.7) ** 2)) for x in np.arange(0.059, 1.72, 0.118)]
    side = [(ax + 0.075 + 0.10, 1.23, z) for z in np.arange(-1.6, 1.6, 0.118)]
    keep = []
    for q in a + b:
        if all((q[0] - r[0]) ** 2 + (q[1] - r[1]) ** 2 + (q[2] - r[2]) ** 2 > 0.0055 for r in keep):
            keep.append(q)
    return keep


NAILS = np.array(nail_rows(), f32)
CORD = [scroll()]


def legs(p):
    P = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    d = np.full(len(p), 1e9, f32)
    kn = [(1.86, 1.12, 1.40, 0.27), (1.96, 0.86, 1.50, 0.235), (1.94, 0.58, 1.49, 0.155), (1.90, 0.34, 1.47, 0.115), (1.95, 0.17, 1.55, 0.125)]
    for a, b in zip(kn, kn[1:]):
        d = smin(d, bar(P, a[:3], b[:3], a[3], b[3]), 0.05)
    d = smin(d, sdf.egg(P, (1.97, 0.105, 1.60), (0.23, 0.105, 0.23)), 0.05)
    bk = [(1.50, 1.2, -1.85, 0.20), (1.52, 0.6, -2.0, 0.155), (1.56, 0.09, -2.28, 0.12)]
    for a, b in zip(bk, bk[1:]):
        d = smin(d, bar(P, a[:3], b[:3], a[3], b[3]), 0.03)
    return np.maximum(d, np.maximum(-P[:, 1], P[:, 1] - 1.2))


def leather(p, cords=True):
    b, q, _, _, _ = back(p)
    w, e, sidew = wing(p)
    d = smin(b, w, 0.07)
    d = smin(d, arm(p), 0.06)
    d = np.minimum(d, cushion(p))
    d = np.minimum(d, rail(p))
    d = np.minimum(d, outer(p))
    d = np.minimum(d, box(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), (1.0, 1.55, -0.6), (1.0, 0.40, 1.3)))
    P = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    if not cords:
        return d
    for s in SEAM:
        d = np.minimum(d, rope(p, s, 0.045, True))
    d = np.minimum(d, rope(P, CORD[0], 0.040))
    # piping down the front edge of each wing
    d = np.minimum(d, rope(np.stack([np.abs(q[:, 0]) - 1.86 - 0.20 * np.clip(q[:, 2], 0, 2) - 0.05 * np.clip(q[:, 2], 0, 2) ** 2, q[:, 1], q[:, 2]], 1), [(0, a[1], a[0]) for a in PIPE], 0.036))
    return d


BW = np.array([to_world(x, y, 0.135) for x, y in BUT], f32)


def studded(p):
    return sdf.studs(p, BW, 0.085)


def brass(p):
    return sdf.studs(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), NAILS, 0.044)


if __name__ == '__main__':
    import time
    t = time.time()
    lo, hi = (-2.75, 0.0, -2.75), (2.75, 7.1, 2.2)
    body = lambda p: np.minimum(leather(p), studded(p))
    V, F, N = sdf.mesh(body, (-2.75, 1.0, -2.95), (2.75, 7.1, 2.2), 0.028)
    print('leather', len(F), round(time.time() - t, 1), 's', flush=True)
    B = sdf.mesh(brass, (-2.7, 1.1, 1.3), (2.7, 4.1, 1.8), 0.0125)
    print('nails', len(B[1]), round(time.time() - t, 1), 's', flush=True)
    G = sdf.mesh(legs, (-2.4, -0.05, -2.6), (2.4, 1.25, 2.0), 0.03)
    print('legs', len(G[1]), round(time.time() - t, 1), 's', flush=True)
    np.savez(WORK + '/chair-hi.npz', V=V, F=F, N=N, BV=B[0], BF=B[1], BN=B[2], GV=G[0], GF=G[1], GN=G[2])
    # the plain shape the light model is cut from: no nails, buttons kept
    C = sdf.mesh(lambda p: np.minimum(leather(p, False), studded(p)), (-0.12, 1.0, -2.95), (2.75, 7.1, 2.2), 0.05)
    D = sdf.mesh(legs, (-2.4, -0.05, -2.6), (2.4, 1.25, 2.0), 0.05)
    np.savez(WORK + '/chair-lo.npz', V=C[0], F=C[1], GV=D[0], GF=D[1])
