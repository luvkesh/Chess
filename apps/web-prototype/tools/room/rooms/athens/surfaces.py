"""What the stoa is made of: python3 rooms/athens/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface
faces) and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, albedo, save

OUT, ART = sys.argv[1], sys.argv[2]
S.OUT = OUT
f32 = np.float32
STUFFS = ['clay', 'gloss', 'bronze', 'gold', 'olivewood', 'ebony', 'linen', 'red', 'ivory', 'fig', 'olive', 'grape', 'marble', 'silver', 'bark', 'soot']      # FIELDS in ../athens.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def pentelic(H, W, seed=0):
    """new white marble from the mountain: fine, a little honey in it, faint grey-green beds. Colour, height; both repeat"""
    a = H / W
    n1, n2, n3 = field(H, 1, 10, 1.6, a, 1, seed + 1, W), field(H, 8, 90, 1.0, a, 1, seed + 2, W), field(H, 60, min(H, W) // 2, .3, a, 1, seed + 3, W)
    bed = field(H, 1, 9, 1.7, a * 1.0, 3.2, seed + 4, W) + .35 * n2
    v = np.exp(-np.abs(bed) * 7) * ss(-.6, 1.2, n1)
    c = mix(flat(H, '#f4eee2', W), lin('#e6dbc4'), np.clip(.30 + .28 * n1, 0, 1))
    c = mix(c, lin('#b3b1a4'), v * .20) * (1 + .014 * n2 + .012 * n3)[..., None]
    return c, n2 * .30 + n3 * .22, n1, n2, n3


def marble():
    c, h, n1, n2, n3 = pentelic(1024, 1024, 10)
    save('marble', albedo(c, [.765, .715, .625]), h, .8, .40 + .05 * n2.clip(-1.5, 1.5) + .05 * n1.clip(-1, 1), 1 - .06 * ss(.6, 2, n1), half=1)


def slab():
    """the floor: four slabs, each cut from its own block, worn soft at the joints"""
    N = 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    A = pentelic(N, N, 30)
    c, h = np.empty((N, N, 3), f32), np.zeros((N, N), f32)
    tone = [1.0, .90, .945, 1.03]
    hue = [(1, 1, 1), (1, .985, .955), (.99, 1, 1), (1, .99, .97)]
    for k in range(4):
        s = np.s_[k // 2 * N // 2:(k // 2 + 1) * N // 2, k % 2 * N // 2:(k % 2 + 1) * N // 2]
        q = np.roll(np.rot90(A[0], k), (k * 211, k * 97), (0, 1))
        c[s] = q[:N // 2, :N // 2] * tone[k] * np.array(hue[k], f32)
        h[s] = np.roll(np.rot90(A[1], k), (k * 211, k * 97), (0, 1))[:N // 2, :N // 2]
    e = np.minimum(np.abs((x * 2) % 1 - .5), np.abs((y * 2) % 1 - .5))
    e = (.5 - np.maximum(np.abs((x * 2) % 1 - .5), np.abs((y * 2) % 1 - .5))) * N / 2      # dots from the nearest joint
    n2 = A[3]
    e = e + n2 * .5
    joint, worn = ss(2.6, 1.0, e), ss(14, 0, e)
    wear = ss(.2, 1.8, field(N, 1, 6, 1.6, 1, 1, 77))
    c = c * (1 - .72 * joint)[..., None] * (1 - .05 * worn)[..., None]
    save('slab', albedo(c, [.735, .685, .595]), h * .8 - joint * 4.5 - worn * 1.6 + n2 * .1, .9, .27 + .05 * n2.clip(-1, 1) + .10 * wear + .35 * joint, 1 - .5 * joint, half=1)


def art():
    """painted on fresh marble, its patterns a little raised; the paint a year or two old"""
    c, (sunk, proud, cut) = paint('art'), worked('art')
    H, W = sunk.shape
    st, bed, n1, n2, n3 = pentelic(H, W, 50)
    bare = np.abs(c - lin('#ece3d2')).max(-1) < .02
    c = np.where(bare[..., None], st, c * (1 + .06 * n2 + .05 * n1)[..., None])
    thin = np.clip(.05 + .06 * n2 + .05 * n1, 0, .3)
    c = mix(c, st, np.where(bare, 0, thin))
    s, p, k = (blur(q, 1.1) for q in (sunk, proud, cut))
    h = p * 3.0 - s * 3.0 - k * 1.8 + bed * .22
    low = np.clip((blur(h, 5) - h) * .15, 0, .5)
    c = c * (1 - low * .8)[..., None]
    y = np.arange(H)[:, None]
    vase = ((y < 520) | ((y >= 1280) & (y < 1504))) + 0.0                         # the bands of vases are fired and polished
    rough = .52 + .05 * n2.clip(-1, 1) - .22 * vase * np.ones((1, W), f32)
    h = np.where(vase > 0, h * .25, h)
    save('art', np.clip(c, 0, 1), h, 1.0, rough, 1 - low * .7, half=1)


def table():
    """an Attic cup's inside, a table wide: black gloss like dark glass, the figures left in the colour of the clay"""
    c, (sunk, proud, cut) = paint('table'), worked('table')
    N = len(sunk)
    n1, n2, n3 = field(N, 2, 14, 1.4, 1, 1, 81), field(N, 14, 120, .9, 1, 1, 82), field(N, 120, 700, .3, 1, 1, 83)
    y, x = np.mgrid[0:N, 0:N].astype(f32) / (N / 2) - 1
    a, r = np.arctan2(y, x), np.hypot(x, y)
    turned = np.sin(r * 620 + .9 * n1) * .5 + np.sin(r * 233 + n2 * .4) * .5                        # the wheel's own fine rings
    clay = np.clip((c[..., 0] - .06) / .20, 0, 1)
    red = np.clip(1 - np.abs(c - lin('#7d2417')).max(-1) * 14, 0, 1)
    body = c * np.array([1.22, 1.34, 1.30], f32) * (1 + .06 * n1 + .04 * n2 + .05 * n3 + .035 * turned)[..., None] * mix(flat(N, '#ffffff'), lin('#ffe9cf'), ss(-.2, 1.6, n1) * .5)
    dark = lin('#15100e') * (1 + .25 * n1 + .10 * turned)[..., None] + lin('#33170d') * (ss(1.1, 2.4, n1 + .4 * n2) * .6)[..., None]     # thin places burn brown
    k = np.clip(clay + red, 0, 1)
    col = mix(dark, body, k)
    s, p = blur(sunk, 1.0), blur(proud, 1.0)
    e = np.clip(blur(k, 1.6) - k, 0, 1) * (1 - k)                                                   # a ridge of slip along every outline
    h = p * .9 - s * 1.0 + (turned * .06 + n2 * .012) * k + e * 2.2                                 # the gloss itself quite level: it mirrors, and a picture's finest step already shows in it as blocks
    save('table', np.clip(col, 0, 1), h, .9, .115 + .02 * n1.clip(-1, 1) + .25 * k + .012 * n2.clip(-1, 1), np.zeros((N, N), f32))


def wall():
    """paint on fine plaster, some twenty years old: dry, a little faded, with hair cracks"""
    c, (sunk, proud, cut) = paint('wall'), worked('wall')
    H, W = sunk.shape
    a = H / W
    n1, n2, n3 = field(H, 1, 9, 1.5, a, 1, 91, W), field(H, 10, 90, .9, a, 1, 92, W), field(H, 90, 500, .2, a, 1, 93, W)
    crack = np.exp(-np.abs(field(H, 2, 16, 1.1, a, 1, 94, W)) * 95) * ss(.3, 1.5, field(H, 1, 6, 1.4, a, 1, 95, W))
    brush = field(H, 6, 160, .7, a * 9, 1, 96, W)
    c = c * (1 + .06 * n1 + .05 * n2 + .05 * brush)[..., None]
    grey = c.mean(-1, keepdims=True)
    c = mix(c * .92 + grey * .08, lin('#e9dcc0'), np.clip(.06 + .07 * n1 + .05 * n2, 0, .3))
    c = c * (1 - .55 * crack)[..., None]
    save('wall', np.clip(c, 0, 1), n2 * .5 + n3 * .45 + brush * .4 - crack * 3, .8, .66 + .05 * n2.clip(-1, 1), 1 - .4 * crack, half=1)


def ring():
    """river pebbles set side by side in mortar, polished by feet; the drawing tells each its colour"""
    W, H, M = 2048, 512, 7.2
    d = np.asarray(Image.open(f'{ART}/ring.png').convert('RGB').resize((W, H), Image.LANCZOS), f32) / 255
    d = np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4)
    nx, ny = round(W / M), round(H / M)
    mx, my = W / nx, H / ny
    r = np.random.default_rng(4)
    px, py = (np.arange(nx)[None] + .5 + (r.random((ny, nx)) - .5) * .74) * mx, (np.arange(ny)[:, None] + .5 + (r.random((ny, nx)) - .5) * .74) * my
    stretch, turn_ = 1 + .55 * r.random((ny, nx)), r.random((ny, nx)) * np.pi
    y, x = np.mgrid[0:H, 0:W].astype(f32) + .5
    gi, gj = np.floor(x / mx).astype(int), np.floor(y / my).astype(int)
    d1, d2, who = np.full((H, W), 1e9, f32), np.full((H, W), 1e9, f32), np.zeros((H, W), int)
    for dj in (-2, -1, 0, 1, 2):
        for di in (-2, -1, 0, 1, 2):
            j = gj + dj
            ok = (j >= 0) & (j < ny)
            j, i = np.clip(j, 0, ny - 1), (gi + di) % nx
            ex, ey = x - px[j, i] - np.floor((gi + di) / nx) * W, y - py[j, i]
            c, s = np.cos(turn_[j, i]), np.sin(turn_[j, i])
            u, v = ex * c + ey * s, -ex * s + ey * c
            q = np.where(ok, np.sqrt(u * u / stretch[j, i] + v * v * stretch[j, i]), 1e9).astype(f32)
            near = q < d1
            d2 = np.where(near, d1, np.minimum(d2, q))
            who = np.where(near, j * nx + i, who)
            d1 = np.minimum(d1, q)
    e = (d2 - d1) / M                                                                             # 0 in the joints
    stone = ss(.05, .34, e)
    c0 = d[np.clip(py, 0, H - 1).astype(int), np.clip(px, 0, W - 1).astype(int)].reshape(-1, 3)
    lum = c0.mean(-1, keepdims=True)
    vary = r.random((ny * nx, 1)).astype(f32)
    c0 = c0 * (.74 + .48 * vary) + (r.random((ny * nx, 3)).astype(f32) - .5) * np.array([.10, .06, .05], f32) * np.maximum(lum, .06)
    odd = r.random(ny * nx) < .06
    c0[odd] = c0[odd] * np.array([1.05, .86, .68], f32)
    n = field(H, 40, 250, .3, H / W, 1, 5, W)
    col = c0[who] * (1 + .10 * n)[..., None]
    col = mix(flat(H, '#7d715e', W) * .55, col, stone)
    dome = np.sqrt(np.clip(1 - (1 - np.clip(e * 1.5, 0, 1)) ** 2, 0, 1))
    save('ring', np.clip(col, 0, 1), dome * 2.6, .9, .30 + .45 * (1 - stone) + .10 * vary[who][..., 0], .55 + .45 * stone, half=1)


def plants():
    """cut-outs: colour running on past its edges, and where it covers"""
    stuffs.cutouts(f'{ART}/plants.png', 'plants', OUT)


def things():
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'marble', 'slab', 'table', 'wall', 'ring', 'plants', 'things'):
        globals()[n]()
