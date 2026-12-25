"""Carved ornament as height pictures, and what is worked out from them: which way each spot faces and how
much light reaches it. Lengths are in room units (about 18 cm), PX dots to a unit; y grows upward here
and pictures are turned over only when they are saved."""
import math
import numpy as np
from PIL import Image

TAU = 2 * math.pi
PX = 256


class Relief:
    """A canvas w by h units. `wrap`: it runs on at the sides, so what leaves on the right comes in on the left."""
    def __init__(self, w, h, wrap=False, px=PX, ground=0.0):
        self.px, self.w, self.h, self.wrap = px, w, h, wrap
        self.pad = 0
        self.z = np.full((round(h * px), round(w * px)), ground, np.float32)

    # ---- where things go
    def window(self, x0, y0, x1, y1):
        """index arrays and coordinates of the dots in a box; x may run past the sides of a wrapping canvas"""
        H, W = self.z.shape
        i0, i1 = math.floor(x0 * self.px), math.ceil(x1 * self.px) + 1
        j0, j1 = max(0, math.floor(y0 * self.px)), min(H, math.ceil(y1 * self.px) + 1)
        i = np.arange(i0, i1)
        if not self.wrap:
            i = i[(i >= 0) & (i < W)]
        j = np.arange(j0, j1)
        X, Y = np.meshgrid((i + .5) / self.px, (j + .5) / self.px)
        return np.ix_(j, i % W), X.astype(np.float32), Y.astype(np.float32)

    def top(self, at, z, lift=None):
        """what stands higher wins"""
        a = self.z[at]
        self.z[at] = np.maximum(a, z)

    # ---- marks
    def dome(self, x, y, a, b, k, power=2.0, rot=0.0, base=0.0):
        r = max(a, b)
        at, X, Y = self.window(x - r, y - r, x + r, y + r)
        c, s = math.cos(rot), math.sin(rot)
        u, v = ((X - x) * c + (Y - y) * s) / a, (-(X - x) * s + (Y - y) * c) / b
        q = np.sqrt(u * u + v * v)
        self.top(at, np.where(q < 1, base + k * np.maximum(0, 1 - q ** power) ** (1 / power), -9))

    def trace(self, path, reach):
        """for the dots within `reach` of a line of points: how far along (0..1), how far across (left is +)"""
        P = np.asarray(path, np.float32)
        d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        n = max(2, int(d[-1] * self.px / 1.5))
        s = np.linspace(0, d[-1], n)
        C = np.stack([np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], 1)
        T = np.gradient(C, axis=0)
        T /= np.maximum(np.hypot(T[:, 0], T[:, 1])[:, None], 1e-9)
        R = float(np.max(reach)) + 2 / self.px
        at, X, Y = self.window(C[:, 0].min() - R, C[:, 1].min() - R, C[:, 0].max() + R, C[:, 1].max() + R)
        best = np.full(X.shape, 1e9, np.float32)
        S, A = np.zeros_like(best), np.full_like(best, 1e4)         # out of reach until something is near
        if not X.size:
            return at, S, A, best, d[-1]
        x0, y0 = X[0, 0], Y[0, 0]
        rp = int(R * self.px) + 2
        for i in range(n):
            ci, cj = int((C[i, 0] - x0) * self.px), int((C[i, 1] - y0) * self.px)
            sl = (slice(max(0, cj - rp), cj + rp + 1), slice(max(0, ci - rp), ci + rp + 1))
            dx, dy = X[sl] - C[i, 0], Y[sl] - C[i, 1]
            q = dx * dx + dy * dy
            m = q < best[sl]
            if not m.any():
                continue
            best[sl][m] = q[m]
            al = dx * T[i, 0] + dy * T[i, 1]
            S[sl][m] = ((s[i] + al) / d[-1])[m]
            A[sl][m] = (dy * T[i, 0] - dx * T[i, 1])[m]
        return at, S, A, np.sqrt(best), d[-1]

    def stroke(self, path, width, k, shape='round', base=0.0, ends=True):
        """a carved band along a line: width and k (its height) are numbers or lists along it"""
        P = np.asarray(path, float)
        w = np.atleast_1d(np.asarray(width, np.float32))
        at, S, A, D, L = self.trace(P, w.max())
        f = np.linspace(0, 1, len(w))
        W = np.interp(S, f, w).astype(np.float32)
        ks = np.atleast_1d(np.asarray(k, np.float32))
        Kz = np.interp(S, np.linspace(0, 1, len(ks)), ks).astype(np.float32)
        t = np.where((S < 0) | (S > 1), D if ends else 9, np.abs(A)) / np.maximum(W, 1e-6)
        z = profile(t, shape)
        self.top(at, np.where(t < 1, base + Kz * z, -9))

    def leaf(self, path, width, k, lobes=0, rib=0.35, base=0.0, sharp=0.62, folds=0.16, tip=0.0):
        """a leaf along a line: its edge cut into `lobes`, a groove down the middle, folds out to each lobe.
        tip: how much its end lifts off the ground"""
        at, S, A, D, L = self.trace(path, width * 1.02)
        s = np.clip(S, 0, 1)
        env = np.sin(math.pi * s ** sharp) ** 0.85
        t0 = np.abs(A) / np.maximum(width * env, 1e-6)
        if lobes:
            f = (s * lobes - 0.42 * np.clip(t0, 0, 1.2)) % 1.0
            env = env * (0.70 + 0.30 * np.sin(math.pi * np.clip(f, 0, 1) ** 0.72) ** 0.7)
        t = np.abs(A) / np.maximum(width * env, 1e-6)
        z = np.maximum(0, 1 - t ** 2.6) ** 0.55 * (0.58 + 0.42 * np.sin(math.pi * np.clip(s, 0, 1) ** 0.6))
        z = z * (1 - rib * np.exp(-(A / (width * 0.10)) ** 2) * np.clip((1 - s) * 5, 0, 1))
        if lobes:
            z = z + folds * np.cos(TAU * (s * lobes - 0.42 * t - 0.42)) * np.clip(t * 2.2 - 0.3, 0, 1) * np.clip(1.25 - t, 0, 1)
        z = z + tip * np.clip((s - 0.6) / 0.4, 0, 1) ** 2
        self.top(at, np.where((t < 1) & (S >= 0) & (S <= 1), base + k * z, -9))

    def flower(self, x, y, R, k, petals=8, layers=2, rot=0.0, hub=0.2, base=0.0, notch=0.0):
        """an open rosette: rings of petals, each with a groove, round a beaded heart"""
        at, X, Y = self.window(x - R, y - R, x + R, y + R)
        r = np.hypot(X - x, Y - y) / R
        th = np.arctan2(Y - y, X - x) - rot
        out = np.full(r.shape, -9, np.float32)
        for l in range(layers):
            q = 1 - 0.36 * l
            a = ((th * petals / TAU + 0.5 * (l % 2)) % 1.0 - 0.5) * 2            # -1..1 across a petal
            rr = r / q
            edge = 1 - 0.30 * np.abs(a) ** 2.2 - notch * np.exp(-(a / 0.16) ** 2)
            f = rr / edge
            z = (0.40 + 0.60 * np.sin(math.pi * np.clip(f, 0, 1) ** 1.2 * 0.80)) * (1 - 0.42 * np.abs(a) ** 2.4) - 0.16 * np.exp(-(a / 0.13) ** 2) * np.clip(1 - f, 0, 1)
            out = np.maximum(out, np.where(f < 1, base + k * (z * 0.72 + 0.20 * l), -9))
        z = np.sqrt(np.maximum(0, 1 - (r / hub) ** 2))
        out = np.maximum(out, np.where(r < hub, base + k * (0.62 + 0.46 * z), -9))
        self.top(at, out)

    def paste(self, other, x, y, mirror=False, base=0.0):
        """another canvas laid down with its bottom left corner at x, y"""
        z = other.z[:, ::-1] if mirror else other.z
        j0, i0 = round(y * self.px), round(x * self.px)
        H, W = self.z.shape
        j = np.arange(j0, j0 + z.shape[0])
        i = np.arange(i0, i0 + z.shape[1])
        kj = (j >= 0) & (j < H)
        ki = np.ones(len(i), bool) if self.wrap else (i >= 0) & (i < W)
        at = np.ix_(j[kj], i[ki] % W)
        self.z[at] = np.maximum(self.z[at], z[np.ix_(kj, ki)] + base)

    def soften(self, s):
        """rounds everything off by s units, as gesso does"""
        self.z = blur(self.z, s * self.px, self.wrap)
        return self


def profile(t, shape):
    t = np.minimum(np.abs(t), 1)
    if shape == 'round':
        return np.sqrt(np.maximum(0, 1 - t ** 2.2))
    if shape == 'flat':                      # a flat band with softened edges
        return np.clip((1 - t) / 0.22, 0, 1) ** 0.5
    if shape == 'gouge':                     # two ribs with a channel between
        return np.sqrt(np.maximum(0, 1 - t ** 6)) * (0.55 + 0.45 * np.sin(t * math.pi * 0.60) ** 2)
    if shape == 'three':                     # three reeds
        return np.sqrt(np.maximum(0, 1 - t ** 8)) * (0.70 + 0.30 * np.cos(t * math.pi * 3) ** 2)
    if shape == 'ridge':                     # a sharp spine
        return (1 - t) ** 0.8
    raise ValueError(shape)


def blur(a, s, wrapx=True):
    """a round soft blur; the top and bottom edges run on"""
    if s <= 0:
        return a
    H, W = a.shape
    p = int(4 * s) + 1
    b = np.pad(a, ((p, p), (0, 0)), 'edge')
    if not wrapx:
        b = np.pad(b, ((0, 0), (p, p)), 'edge')
    f = np.fft.rfft2(b)
    ky, kx = np.fft.fftfreq(b.shape[0])[:, None], np.fft.rfftfreq(b.shape[1])[None]
    b = np.fft.irfft2(f * np.exp(-2 * (math.pi * s) ** 2 * (kx * kx + ky * ky)), s=b.shape).astype(np.float32)
    b = b[p:p + H]
    return b if wrapx else b[:, p:p + W]


def slopes(z, px, wrapx=True):
    """the normal's x and y (y up), from heights in units"""
    zx = np.pad(z, ((0, 0), (1, 1)), 'wrap' if wrapx else 'edge')
    zy = np.pad(z, ((1, 1), (0, 0)), 'edge')
    dx, dy = (zx[:, 2:] - zx[:, :-2]) * .5 * px, (zy[2:] - zy[:-2]) * .5 * px
    l = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return -dx * l, -dy * l


def openness(z, px, reach=0.3, dirs=12, steps=7, wrapx=True):
    """how much of the sky each spot sees over its neighbours, up to `reach` units away"""
    H, W = z.shape
    p = int(reach * px) + 2
    b = np.pad(z, ((p, p), (0, 0)), 'edge')
    b = np.pad(b, ((0, 0), (p, p)), 'wrap' if wrapx else 'edge')
    out = np.zeros_like(z)
    for k in range(dirs):
        a = (k + .5) / dirs * TAU
        hor = np.zeros_like(z)
        for i in range(steps):
            r = reach * ((i + 1) / steps) ** 1.7
            dx, dy = round(math.cos(a) * r * px), round(math.sin(a) * r * px)
            if not dx and not dy:
                continue
            d = math.hypot(dx, dy) / px
            up = (b[p + dy:p + dy + H, p + dx:p + dx + W] - z) / d
            hor = np.maximum(hor, up * (1 - (r / reach) ** 2 * 0.5))
        s = hor / np.sqrt(1 + hor * hor)
        out += 1 - s * s
    return out / dirs


def shrink(a, k):
    for _ in range(k):
        a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
    return a


def save_two(file, a, b):
    """two numbers a dot (0..1), y turned over: the pictures write.py calls `two`"""
    q = np.stack([a, b, np.zeros_like(a)], -1)[::-1]
    Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype(np.uint8)).save(file)


def show(file, z, px, wrapx=True, light=(-0.45, 0.6, 0.66), ao=None, col=(0.86, 0.66, 0.30)):
    """a quick look at a relief, lit from the upper left"""
    nx, ny = slopes(z, px, wrapx)
    nz = np.sqrt(np.maximum(0, 1 - nx * nx - ny * ny))
    d = np.clip(nx * light[0] + ny * light[1] + nz * light[2], 0, 1)
    h = np.array([light[0], light[1], light[2] + 1])
    h /= np.linalg.norm(h)
    s = np.clip(nx * h[0] + ny * h[1] + nz * h[2], 0, 1) ** 40
    o = openness(z, px, wrapx=wrapx) if ao is None else ao
    c = (d * .85 + .18)[..., None] * np.array(col) * (o ** 1.6)[..., None] + (s * .55 * o)[..., None]
    Image.fromarray((np.clip(c, 0, 1)[::-1] ** (1 / 2.2) * 255).astype(np.uint8)).save(file)
