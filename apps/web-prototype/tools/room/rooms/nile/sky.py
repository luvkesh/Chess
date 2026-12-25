"""The evening sky over Giza: a low sun to the right, a warm haze along the horizon, broken cloud lit from the side.
    sky.py OUT        OUT/sky.npy (all round, for the renderer), OUT/dome-c.png (the dome the game hangs up),
                      OUT/sky.f32 (small, for the light baker)
Directions: north (-z, over the river) is in the middle of the pictures, east (+x) to its right."""
import math, os, struct, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
from surfaces import field, f32, srgb, ss

SUN = np.array([.90, .30, -.16], f32)
SUN = SUN / np.linalg.norm(SUN)
LOW, BEND = -4.0, 1.35                          # the dome picture: from 4 degrees under the horizon up, its rows closer together near it
PEAK = 2.2                                      # what the picture's white stands for


def tile(a, x, y):
    """a tileable field looked up at any place, x and y in tiles"""
    n = a.shape[0]
    x, y = (x % 1) * n, (y % 1) * n
    i, j = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32)
    u, v = (x - i)[..., None][..., 0], (y - j)[..., None][..., 0]
    i0, j0, i1, j1 = i % n, j % n, (i + 1) % n, (j + 1) % n
    return (a[j0, i0] * (1 - u) + a[j0, i1] * u) * (1 - v) + (a[j1, i0] * (1 - u) + a[j1, i1] * u) * v


def mixc(a, b, t):
    return a + (b - a) * np.asarray(t, f32)[..., None]


class Sky:
    def __init__(self):
        self.big = field(1024, 1, 40, 1.75, 1, 1, 3).astype(f32)
        self.puff = field(1024, 6, 220, 1.25, 1, 1, 7).astype(f32)
        self.silk = field(1024, 2, 260, 1.15, 1, .16, 11).astype(f32)

    def cloud(self, px, pz):
        """how thick the cloud is over a place of the sky's plane: heaps on heaps, gathered in fields"""
        wx, wz = tile(self.big, px * .021 + .3, pz * .021), tile(self.big, px * .021 + .7, pz * .021 + .2)
        x, z = px + wx * .75, pz + wz * .6
        cover = tile(self.big, px * .0072 + .15, pz * .0105 + .42)
        heaps = np.abs(tile(self.big, x * .034 + .5, z * .052)) * .95 + np.abs(tile(self.puff, x * .022, z * .034)) * .42 + np.abs(tile(self.puff, x * .061 + .4, z * .090)) * .20
        return np.clip((cover * .50 + heaps - 1.30) * 1.0, 0, 1.6)

    def __call__(self, d, disc=True):
        x, y, z = d[..., 0], d[..., 1], d[..., 2]
        up = np.clip(y, 0, 1)
        side = np.clip(x * SUN[0] + z * SUN[2], -1, 1) / math.hypot(SUN[0], SUN[2]) / np.maximum(np.sqrt(x * x + z * z), 1e-3)
        side = np.clip(side, -1, 1) * .5 + .5                                # 1 toward the sun, 0 away from it
        c = np.clip((x * SUN[0] + y * SUN[1] + z * SUN[2]), -1, 1)
        el = np.degrees(np.arcsin(np.clip(y, -1, 1)))
        a = np.array
        low = mixc(a([1.75, .82, .38], f32), a([3.05, 1.32, .30], f32), side ** 1.5)
        mid = mixc(a([1.12, .56, .52], f32), a([1.75, .86, .48], f32), side ** 1.5)
        high = mixc(a([.24, .34, .68], f32), a([.38, .44, .70], f32), side)
        s = mixc(low, mid, ss(0, 15, el) ** .8)
        s = mixc(s, high, ss(9, 62, el) ** .85)
        glow = np.exp(-(1 - c) * 9) * .55 + np.exp(-(1 - c) * 60) * .9 + np.exp(-(1 - c) * 700) * 3
        s = s + glow[..., None] * a([1.0, .62, .27], f32)
        # clouds, on a plane that bends down a little toward the horizon
        h = 1 / (np.maximum(y, 0) + .075)
        px, pz = x * h * 9, z * h * 9
        t = self.cloud(px, pz)
        sx, sz = SUN[0] / math.hypot(SUN[0], SUN[2]), SUN[2] / math.hypot(SUN[0], SUN[2])
        deep = np.zeros_like(t)                                              # cloud between a place and the sun
        for r0, w in ((.22, .5), (.6, .8), (1.3, 1.1), (2.8, 1.2)):
            deep += self.cloud(px + sx * r0, pz + sz * r0) * w
        lit = np.exp(-1.15 * deep) * (1 - .45 * np.exp(-3.5 * t))
        lit = np.clip(lit * 1.25 - .10 * t, 0, 1.2)
        bright = mixc(a([2.70, 1.32, .78], f32), a([3.40, 1.72, .72], f32), side)
        shade = mixc(a([.84, .50, .60], f32), a([1.35, .68, .52], f32), side) * (1.05 + .055 * tile(self.puff, px * .05, pz * .07) + .10 * tile(self.big, px * .09, pz * .13) - .16 * np.clip(t, 0, 1))[..., None]
        cc = mixc(shade, bright, lit)
        cc = cc + (np.exp(-(1 - c) * 14) * .9 * np.exp(-1.6 * t))[..., None] * a([1.0, .66, .32], f32)
        far = ss(1.0, 11, el)
        cover = (1 - np.exp(-3.4 * t)) * far
        s = mixc(s, mixc(cc, mid * 1.05, (1 - ss(3, 20, el)) * .55), cover * .95)
        # high, combed ice cloud
        r = .5
        qx, qz = px * math.cos(r) + pz * math.sin(r), -px * math.sin(r) + pz * math.cos(r)
        w = tile(self.silk, qx * .010 + .02 * tile(self.big, qz * .02, qx * .01), qz * .020)
        w = np.clip(w * .5 + .35 * tile(self.big, px * .010 + .7, pz * .014) - .05, 0, 1) * ss(5, 22, el) * (1 - cover)
        s = mixc(s, bright * .92, np.clip(w * .42, 0, .45))
        if disc:
            s = np.where((c > .99957)[..., None], a([9.0, 6.4, 3.2], f32), s)
        # under the horizon: sunlit sand, only for the light it throws back
        s = mixc(s, a([.50, .33, .17], f32) * (.8 + .4 * side[..., None]), ss(-1.2, -4, el))
        return s


def dirs(az, el):
    az, el = np.broadcast_arrays(np.radians(az), np.radians(el))
    return np.stack([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], -1).astype(f32)


def main(out):
    S = Sky()
    # the dome
    W, H = 4096, 1024
    t = (np.arange(H)[::-1] + .5) / H
    el = LOW + (90 - LOW) * t ** BEND
    A = S(dirs(((np.arange(W) + .5) / W - .5) * 360, el[:, None]), disc=False)       # the game draws the sun itself
    Image.fromarray((srgb(np.clip(A / PEAK, 0, 1)) * 255 + np.random.default_rng(1).random(A.shape)).clip(0, 255).astype(np.uint8)).save(out + '/dome-c.png')
    # all round for the renderer, and small for the baker
    W, H = 1024, 512
    E = S(dirs(((np.arange(W) + .5) / W - .5) * 360, 90 - (np.arange(H)[:, None] + .5) / H * 180)).astype(f32)
    np.save(out + '/sky.npy', E)
    s = E.reshape(H // 4, 4, W // 4, 4, 3).mean((1, 3))
    s = np.minimum(s, 2.5)                       # the sun itself is a light of its own
    with open(out + '/sky.f32', 'wb') as f:
        f.write(struct.pack('<ff', W // 4, H // 4) + s.astype('<f4').tobytes())
    print('sky: mean', E[:H // 2].mean((0, 1)).round(3))


if __name__ == '__main__':
    main(sys.argv[1])
