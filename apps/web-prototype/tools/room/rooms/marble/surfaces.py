"""What the sculpture court is made of: python3 rooms/marble/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface faces)
and -r.png (roughness, and metal, shade or a cut-out)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save
from stones import black, gem, giallo, gilt, inlaid, luna

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.93, .62, .25], f32)
STUFFS = ['marble', 'grey', 'gold', 'bronze', 'white', 'clay', 'soil', 'bark', 'steel', 'walnut', 'sand', 'paper', 'grape', 'peach', 'orange', 'cream']      # as in ../marble.js


def paint(name):
    a = np.asarray(Image.open(f'{ART}/{name}.png').convert('RGB'), f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def carrara(N, u, s=0):
    """white from the quarries above Carrara: a breath of warmth, soft grey clouds, here and there a darker vein"""
    n1, n2, n3 = field(N, 1, 8, 1.7, 1, 1, s + 1), field(N, N / u * .8, N / u * 8, 1.0, 1, 1, s + 2), field(N, N / u * 8, min(N / 2.2, N / u * 40), .3, 1, 1, s + 3)
    a, b = field(N, 1, N / u * 1.1, 1.6, 1, 2.0, s + 4) + .26 * n2, field(N, 2, N / u * 2.6, 1.4, 1.5, 1, s + 5) + .3 * n2
    v = np.exp(-np.abs(a) * 6) * ss(-.5, 1.3, n1) + .35 * np.exp(-np.abs(b) * 15) * ss(-.1, 1.4, -n1)
    c = mix(flat(N, '#f5f1e9'), lin('#e4dfd6'), np.clip(.26 + .26 * n1, 0, 1))
    return mix(c, lin('#8b8c92'), np.clip(v, 0, 1) * .34) * (1 + .010 * n2 + .012 * n3)[..., None]


def bardiglio(N, u, s=0):
    """the grey-blue marble that lies beside the white"""
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, s + 1), field(N, N / u, N / u * 9, 1.0, 1, 1, s + 2)
    a = field(N, 1, N / u * 1.4, 1.5, 1, 3.0, s + 3) + .25 * n2
    c = mix(flat(N, '#6f757e'), lin('#99a0a8'), np.clip(.45 + .30 * n1 + .10 * n2, 0, 1))
    return mix(mix(c, lin('#dfe2e4'), np.exp(-np.abs(a) * 14) * .5), lin('#474c55'), np.exp(-np.abs(a - .8) * 8) * .45)


def belgian(N, u, s=0):
    """black marble from Belgium, nearly without a mark"""
    n = field(N, 1, N / u * 2, 1.6, 1, 1, s + 1)
    return flat(N, '#0d0c0f') * (1 + .20 * n)[..., None]


def marble():
    N = 1024
    c = carrara(N, 128, 510)
    n2, n3 = field(N, 10, 90, 1.0, 1, 1, 511), field(N, 90, 400, .2, 1, 1, 512)
    save('marble', np.clip(c * 1.02, 0, 1), n2 * .22 + n3 * .14, .8, .33 + .035 * n2.clip(-1.5, 1.5), 1 + 0 * n2, half=1)


def art():
    """carved in white marble; the beads, ropes and plain lines gilt, the cameo's ground blue"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532)
    relief, sketch, dial, coffer = at(0, 912, 1536, 400), at(0, 1312, 448, 352), at(448, 1440, 384, 384), at(1536, 912, 512, 512)
    bands = at(0, 320, N, 64) | at(0, 464, N, 96) | at(0, 768, N, 48)                      # guilloche, bead and rope, the plain line
    q = blur(proud, 1.6) * .40 + blur(proud, 4.5) * .60                                    # round backs, clean edges
    h = q * 8.0 - blur(cut, .9) * 2.4 - blur(sunk, 1.0) * 2.0
    deep = blur(proud, 9)                                                                  # the riders: rounder still
    h = np.where(relief, (blur(proud, 1.4) * .35 + np.sqrt(np.clip(deep, 0, 1)) * proud * .65) * 11 - blur(cut, .8) * 2.6, h)
    drawn = lambda h: ss(.16, .05, np.abs(p - lin(h)).max(-1))                             # the drawing's own lines are cut in
    h = h - np.where(relief, blur(drawn('#7d776c'), .7) * 3.4, 0) - np.where(at(1536, 1424, 384, 384), blur(drawn('#8d9db4'), .8) * 3.2, 0)
    h = np.where(sketch, 0, np.where(dial, q * 2.0 - blur(sunk, .8) * 1.6, h))
    st = carrara(N, 96, 540)
    c = np.where((sketch | dial)[..., None], p * (1 + .04 * n1 + .04 * n2)[..., None], st)
    blue = ss(.10, .03, np.abs(p - lin('#5f7fa8')).max(-1)) * at(1536, 1424, 384, 384)
    c = mix(c, lin('#3f639a') * (1 + .06 * n2)[..., None], blue)
    ink = np.where(relief | bands | sketch | dial, 0, np.clip(blur(cut, .7), 0, 1))
    c = c * (1 - .16 * ink)[..., None]
    low = np.clip((blur(h, 7) - h) * .075, 0, .42) * ~sketch                               # dust and shade lie in the depths
    au = np.clip(proud * bands + 0, 0, 1)
    au = np.maximum(au, blur(proud, .8) * coffer * ss(150, 130, np.hypot(x - 1792, y - 1168)))    # the coffers' rosettes too
    g = GILT * (1 + .06 * n2 + .05 * n1)[..., None]
    c = mix(c, g, au)
    c = mix(c, lin('#8a6a34'), bands * (1 - proud) * .85)
    c = c * (1 - low * np.where(bands, 1.4, 1))[..., None]
    m = np.where(dial, .95, np.clip(au, 0, 1))
    r = np.where(sketch, .88, np.where(dial, .28, .44 + .05 * n2.clip(-1, 1) - .20 * au))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), m, half=1)


STONES = {'#121013': belgian, '#f3efe6': carrara, '#d9b46a': giallo, '#eadfae': gem('#e2cf92', '#f4ebc8', None, .5, 5, 2), '#b5452c': gem('#9c3520', '#cf5a38', None, .45, 5, 2),
          '#7d1f1d': gem('#5a1414', '#93302a', None, .4, 5, 2), '#d98ea0': gem('#c87489', '#eab4bf', None, .5, 5, 2), '#a85068': gem('#8a3a52', '#bd6a80', None, .45, 5, 2),
          '#2f6b47': gem('#1f5236', '#4a875f', None, .4, 6, 3), '#6f9a5a': gem('#5a8546', '#93b878', None, .45, 6, 3), '#1d4a35': gem('#123626', '#2c6147', None, .4, 6, 3),
          '#1f3f8a': gem('#142c74', '#2f55ab', '#d9b45a', .4, 6), '#6f93cf': gem('#5b80c2', '#9db8e4', None, .5, 5, 2), '#8a5aa0': gem('#6d4288', '#a679bb', None, .45, 5, 2),
          '#ffcc33': gilt, '#9a7a50': gem('#7c5c36', '#b08c5c', None, .5, 6, 4), '#8b9099': bardiglio}


def table():
    """flowers of twenty stones let into black marble and polished until the pieces stand in it"""
    c, gold, e = inlaid(f'{ART}/table.png', 165, STONES)
    N = len(c)
    n1 = field(N, 1, 9, 1.6, 1, 1, 551)
    j = blur(e, .6)
    c = c * (1 - .45 * np.clip(j, 0, 1))[..., None]
    save('table', np.clip(c, 0, 1), None, 1, np.clip(.10 + .012 * n1 + .15 * gold + .10 * j, .06, 1), gold)


def floor():
    """white, grey and black marble, waxed; each piece laid close to the next"""
    c, gold, e = inlaid(f'{ART}/floor.png', 85, {k: STONES[k] for k in ('#f3efe6', '#8b9099', '#121013', '#d9b46a', '#ffcc33')})
    N = len(c)
    p = paint('floor')
    n1, n2 = field(N, 1, 9, 1.6, 1, 1, 501), field(N, 8, 90, 1.0, 1, 1, 502)
    j = np.maximum(blur(e, .7), ss(.16, .03, np.abs(p - lin('#5c574e')).max(-1)))
    c = c * (1 - .50 * np.clip(j, 0, 1))[..., None] * (1 + .02 * n2)[..., None]
    save('floor', np.clip(c, 0, 1), -j * .5, .5, np.clip(.13 + .025 * n1.clip(-1.4, 1.4) + .02 * n2 + .18 * j, .07, 1), 1 - .3 * j, half=1)


def wall():
    """red stucco, rubbed with wax until it shines a little, as on the walls of Pompeii"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 561), field(N, 6, 60, 1.1, 1, 1, 562), field(N, 80, 250, .2, 1, 1, 563)
    c = mix(flat(N, '#8f2a1c'), lin('#b2442c'), np.clip(.42 + .24 * n1 + .16 * n2, 0, 1)) * (1 + .03 * n3)[..., None]
    c = mix(c, lin('#d08a66'), ss(1.5, 2.6, n2 + .4 * n1) * .22)
    save('wall', np.clip(c, 0, 1), n2 * .25 + n3 * .20, .8, .42 + .05 * n2.clip(-1, 1), 1 + 0 * n1, half=1)


def plants():
    stuffs.cutouts(f'{ART}/plants.png', 'plants', OUT, .58)


def water():
    """rings and small waves in the fountain's basins"""
    N = 256
    h = field(N, 2, 9, 1.0, 1, 1, 591) * 1.6 + field(N, 9, 60, 1.1, 1, 1, 592) * .8
    save('water', None, h, 1.0)


def fall():
    """falling water for veils, tileable the way it falls: below a curtain of strands that part and thin, above one jet with a halo of drops"""
    H, W = 512, 128
    y, x = np.mgrid[0:H, 0:W // 2].astype(f32)
    v = x / (W // 2)
    a = field(H, 1, 30, .9, 1, 8, 594, W)[:, :W // 2] + .5 * field(H, 6, 50, .7, 1, 4, 595, W)[:, :W // 2]
    curtain = np.clip(.34 + .24 * a, .03, 1) * ss(0, .20, v) * ss(1, .80, v)
    n, m = field(H, 2, 40, .7, 1, 3, 597, W)[:, :W // 2], field(H, 8, 90, .4, 1, 1.4, 598, W)[:, :W // 2]
    c = v - .5 + .018 * field(H, 1, 9, 1, 1, 60, 599, W)[:, :W // 2]
    jet = np.exp(-(c / .075) ** 2) * np.clip(.80 + .22 * n, .2, 1) + np.clip(m - .35, 0, 1) * .55 * np.exp(-(c / .20) ** 2)
    d = np.concatenate([np.clip(jet, 0, 1) * ss(0, .08, v) * ss(1, .92, v), curtain], 1).T      # it falls along u: that is the way the game rolls a picture
    save('fall', None, None, 1, d.astype(f32), d.astype(f32) * 0)


def shaft():
    """a shaft of sunlight in the dust of the air: soft at its sides, gone at its end"""
    H, W = 128, 256
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    u, v = x / W, y / H
    st = .72 + .28 * field(H, 1, 26, .8, 1, 6, 596, W)
    d = np.clip(st, 0, 1.3) * ss(0, .10, u) * (1 - u) ** 1.25 * (4 * v * (1 - v)) ** 1.1
    save('shaft', None, None, 1, np.clip(d, 0, 1).astype(f32), d.astype(f32) * 0)


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    stone = lambda f, r=.36: lambda: (f(256, 60, 71), b * .10, r, 0)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    v = np.exp(-np.abs(field(256, 1, 5, 1.8, 1, 1.6, 61) + .3 * a) * 6)
    stuffs.S['marble'] = lambda: (mix(flat(256, '#f3eee4'), lin('#cfcac2'), v * .22) * (1 + .012 * b)[..., None], b * .10, .38 + .03 * b.clip(-1, 1), 0)
    stuffs.S['grey'] = stone(bardiglio, .34)
    stuffs.S['gold'] = metal(GILT, .16, .24)
    stuffs.S['bronze'] = metal([.50, .33, .17], .30, .34)
    stuffs.S['white'] = glaze('#eef0ec', '#dfe3de', .34, .5)                                # painted iron
    stuffs.S['soil'] = lambda: (mix(flat(256, '#3a2a1c'), lin('#5c4530'), np.clip(.4 + .3 * a + .3 * b, 0, 1)), a * .8 + b * 1.6, .95, 0)
    stuffs.S['steel'] = metal([.62, .62, .62], .14, .26)
    stuffs.S['walnut'] = lambda: stuffs.grain('#4a2a16', '#8a5a34', 7, 43, .34)
    stuffs.S['sand'] = lambda: (lin('#e6c88e') * (1 + .08 * b + .05 * a)[..., None], b * .3, .85, 0)
    stuffs.S['paper'] = lambda: (lin('#f1e8d2') * (1 + .03 * a + .03 * b)[..., None], b * .15, .85, 0)
    stuffs.S['grape'] = lambda: (mix(flat(256, '#3b1636'), lin('#7a3f6e'), np.clip(.35 + .35 * a, 0, 1)) * (1 + .08 * b)[..., None], b * .1, .28 + .06 * ss(-.2, 1.4, a), 0)
    stuffs.S['peach'] = lambda: (mix(flat(256, '#e8a050'), lin('#c8402c'), ss(-.6, 1.4, a) * .8) * (1 + .03 * b)[..., None], b * .12, .55, 0)
    stuffs.S['orange'] = lambda: (mix(flat(256, '#e8821a'), lin('#f2a63a'), np.clip(.4 + .3 * a, 0, 1)), b * .5, .42, 0)
    stuffs.S['cream'] = glaze('#f4ecda', '#e2d5b8', .22, .5)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('marble', 'art', 'table', 'floor', 'wall', 'plants', 'water', 'fall', 'shaft', 'things'):
        globals()[n]()
