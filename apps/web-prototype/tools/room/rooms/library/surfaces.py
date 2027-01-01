"""What the Midnight Library is made of: python3 rooms/library/surfaces.py OUT ART [names...]
ART holds what pictures.js drew. Each function leaves OUT/<name>-c.png (colour), -n.png (which way the surface faces)
and -r.png (roughness, and metal or shade)."""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../..'))
import surfaces as S
import stuffs
from surfaces import field, lin, mix, ss, tiled_blur as blur, flat, save

OUT, ART = sys.argv[1:3]
S.OUT = OUT
f32 = np.float32
GILT = np.array([.93, .62, .25], f32)
STUFFS = ['walnut', 'gold', 'brass', 'iron', 'navy', 'emerald', 'paper', 'cream', 'leather', 'ebony', 'marble', 'fur', 'silver', 'ivory', 'wine', 'soot']      # as in ../library.js


def paint(name, box=None, size=None):
    im = Image.open(f'{ART}/{name}.png').convert('RGB')
    if box:
        im = im.crop(box).resize(size, Image.LANCZOS)
    a = np.asarray(im, f32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(f32)


def worked(name):
    m = np.asarray(Image.open(f'{ART}/{name}-m.png').convert('RGB'), f32) / 255
    return m[..., 0], m[..., 1], m[..., 2]


def like(c, h, tol=.03):
    return ss(tol * 1.6, tol * .6, np.abs(c - lin(h)).max(-1))


def leafed(p):
    """how much of a dot is gold: the three tones the pen has for it, bright, middle and dark"""
    hi = np.maximum(like(p, '#f4d98c', .12), like(p, '#e3b34a', .09))
    lo = like(p, '#c98a2a', .06)
    return hi, lo


def oak(N, dark, light, seed, along=9):
    """wood for the ground of the carvings: long soft figure, fine pores"""
    g, h = field(N, 1, 14, 1.3, 1, along, seed), field(N, 60, 400, .5, 1.0, along * 2.2, seed + 1)
    return mix(flat(N, dark), lin(light), np.clip(.45 + .22 * g + .10 * h, 0, 1)), h


def art():
    """carved walnut, gilt; midnight blue with gold; old paper, bound leather"""
    p, (sunk, proud, cut) = paint('art'), worked('art')
    N = len(p)
    y, x = np.mgrid[0:N, 0:N]
    n1, n2 = field(N, 1, 10, 1.6, 1, 1, 531), field(N, 10, 120, 1.0, 1, 1, 532)
    at = lambda x0, y0, w, h: (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    paper = at(1312, 1360, 512, 352) | at(1312, 1712, 400, 336) | at(1920, 1712, 128, 176) | at(0, 1960, 512, 88)
    hide, cloth = at(1824, 1360, 224, 304), at(1712, 1712, 208, 208)
    hi, lo = leafed(p)
    line = like(p, '#1c0e08', .02) * (cut > .05)
    leaf = np.clip(hi + lo, 0, 1) * ~paper
    timber = np.maximum(like(p, '#3a2013', .035), like(p, '#2b160c', .025))
    grain, pores = oak(N, '#2a150b', '#5a3320', 541)
    c = mix(p * (1 + .05 * n1 + .04 * n2)[..., None], grain * (p.mean(-1) / lin('#3a2013').mean()).clip(.5, 1.2)[..., None], timber)
    q = blur(proud, 1.2) * .6 + blur(proud, 3.6) * .4
    h = np.where(paper, 0, q * np.where(hide, 1.6, np.where(cloth, 2.0, 6.5))) - blur(cut, .8) * np.where(paper, .4, 1.8) - blur(sunk, 1.4) * 4.0 + timber * pores * .20
    worn = ss(1.5, 2.7, n2 + .5 * n1) * ss(.0, .9, h - blur(h, 5)) * .30
    au = mix(GILT * (1 + .06 * n2 + .05 * n1)[..., None], lin('#7a3416'), worn * .6)
    c = mix(c, au * np.where(lo > hi, .72, 1)[..., None], leaf)
    low = np.clip((blur(h, 7) - h) * .085, 0, .55)
    c = c * (1 - low)[..., None]
    c = c * np.where(paper, 1 + .05 * n1 - .10 * ss(1.0, 2.6, n2), 1)[..., None]
    g = np.where(cloth, leaf * .4, np.clip(leaf * (1 - worn * .7), 0, 1))
    r = np.where(paper, .86, np.where(cloth, .78 - .30 * leaf, np.where(hide, .46 - .14 * leaf, .40 + .05 * n2.clip(-1, 1) - leaf * (.14 - .05 * n2.clip(-1, 1)) + .16 * line)))
    save('art', np.clip(c, 0, 1), h, 1.0, np.clip(r, .06, 1), g, half=1)


def book():
    """bound in calf and morocco: a grain, bands over the cords, titles stamped in gold and rubbed by many hands"""
    p, (sunk, proud, cut) = paint('spines'), worked('spines')
    H, W = p.shape[:2]
    n1, n2, n3 = field(H, 1, 12, 1.5, 1, 1, 551, W), field(H, 30, 200, .6, 1, 1.6, 552, W), field(H, 6, 60, 1.0, 3, 1, 553, W)
    im = np.asarray(Image.open(f'{ART}/spines.png').convert('RGB'), f32) / 255
    chroma = im.max(-1) - im.min(-1)
    gold = np.clip(blur(proud, .5), 0, 1) * ss(.24, .42, im[..., 0]) * ss(.12, .26, chroma) * ss(1.02, 1.25, im[..., 0] / (im[..., 2] + .05)) * ss(.62, .80, im[..., 1] / (im[..., 0] + .02))
    band = np.clip(blur(proud, 1.2), 0, 1) * (1 - gold)
    rub = ss(1.1, 2.4, n3 + .4 * n1)
    c = p * (1 + .10 * n1 + .10 * n2 - .05 * rub)[..., None]
    c = mix(c, c + lin('#a8744a') * .22, rub * .30 * (1 - gold))                       # the leather's own brown where it is worn
    c = mix(c, GILT * 1.0 * (1 + .08 * n2)[..., None], gold * (1 - .45 * rub) * .92)
    h = band * 2.4 + n2 * .28 - gold * .25 - blur(cut, .7) * .8
    r = np.clip(.52 + .05 * n2 - .20 * gold - .07 * band + .12 * rub, .1, 1)
    save('book', np.clip(c, 0, 1), h, 1.0, r, gold * (1 - .5 * rub), half=1)
    print('gold on the backs %.3f' % gold.mean())


def carpet():
    """wool in knots, rows of them seen close by, silk and gold thread in the stars"""
    p, (sunk, proud, cut) = paint('carpet'), worked('carpet')
    H, W = p.shape[:2]
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    n1, n2 = field(H, 1, 6, 1.5, 1, 1, 561, W), field(H, 20, 120, .5, 1, 1, 562, W)
    knots = np.sin(x * np.pi / 2.0) * .5 + np.sin(y * np.pi / 2.0) * .5
    abrash = np.sin(y * .05 + .8 * n1) * .5 + n1 * .5                                   # the dye changes a little from row to row
    hi, lo = leafed(p)
    au = np.clip(hi + lo, 0, 1)
    c = p * (1 + .07 * abrash + .07 * n2 + .05 * knots)[..., None]
    c = mix(c, lin('#d9a94c') * (1 + .08 * n2 + .08 * knots)[..., None], au * .85)
    save('carpet', np.clip(c, 0, 1), blur(proud, 1.6) * 1.4 + knots * .5 + n2 * .4, 1.0, .92 - .22 * au, 1 + 0 * n1, half=1)


def table():
    """green leather, tooled; walnut and its cross-banding under French polish; a line of brass let in"""
    p, (sunk, proud, cut) = paint('table'), worked('table')
    N = len(p)
    n1, n2, n3 = field(N, 1, 8, 1.6, 1, 1, 571), np.abs(field(N, 60, 200, .5, 1, 1, 572)), field(N, 120, 450, .2, 1, 1, 573)
    y, x = np.mgrid[0:N, 0:N]
    hide = np.maximum(x, y) < 8.37 / 9.9 * N
    im = np.asarray(Image.open(f'{ART}/table.png').convert('RGB'), f32) / 255
    au = ss(.55, .75, im[..., 0]) * ss(.18, .34, im[..., 0] - im[..., 2])
    a, h1 = oak(N, '#2a140a', '#5c3219', 581)
    b, h2 = oak(N, '#3a1c0d', '#7c4522', 591)
    a, b = np.where((x > y)[..., None], a, a.transpose(1, 0, 2)), np.where((x > y)[..., None], b.transpose(1, 0, 2), b)
    band = like(p, '#6b3c1e', .03)
    wood = mix(a, b, band) * (1 - .5 * like(p, '#1c0e08', .02) * (cut > .02))[..., None]
    c = np.where(hide[..., None], lin('#17442f') * (1 + .10 * n1 - .16 * np.exp(-n2 * 5) + .05 * n3)[..., None] * 1.05, wood)
    c = mix(c, GILT * (1 + .05 * n3)[..., None], au)
    h = np.where(hide, n2 * .9 * (1 - au) - au * .7, au * .2)
    r = np.where(hide, .50 - .06 * n2 - .22 * au, .16 + .02 * n1 + .10 * au)
    save('table', np.clip(c, 0, 1), h, .8, np.clip(r, .08, 1), au, half=0)


def floor():
    """oak in herringbone, three hundred years of wax on it"""
    N, L, W = 1024, 512, 128                                                             # a stave is four times as long as wide; the pattern repeats every 1024
    y, x = np.mgrid[0:N, 0:N].astype(f32)
    # herringbone on the diagonal: in steps of W, staves lie along u in one place and along v in the next
    u, v = x, y
    i, j = np.floor(u / W), np.floor(v / W)
    k = np.mod(i - j, 8)
    flatwise = k < 4
    a = np.where(flatwise, u - (i - np.mod(i - j, 8)) * W, v - (j - np.mod(j - i - 1, 8)) * W)      # along the stave
    b = np.where(flatwise, v - j * W, u - i * W)                                          # across it
    a = np.mod(a, L)
    name = np.where(flatwise, np.mod(j, 8) * 13 + np.mod(np.floor((i - k)), 8) * 7, 101 + np.mod(i, 8) * 17 + np.mod(j - np.mod(j - i - 1, 8), 8) * 5).astype(int)
    r = np.random.default_rng(77)
    tone, dx, dy = r.normal(0, 1, 400).astype(f32), r.integers(0, N, 400), r.integers(0, N, 400)
    G, H = field(N, 2, 26, 1.2, 1.0, 10, 601), field(N, 90, 480, .4, 1.0, 16, 602)
    ii, jj = ((b + dy[name]) % N).astype(int), ((a + dx[name]) % N).astype(int)
    G, H = G[jj, ii], H[jj, ii]
    edge = np.minimum(np.minimum(b, W - b), np.minimum(a, L - a))
    seam = ss(3.2, .6, edge)
    c = mix(flat(N, '#3a2010'), lin('#80502a'), np.clip(.44 + .13 * tone[name] + .17 * G + .10 * H, 0, 1)) * (1 - .72 * seam)[..., None]
    n1, n2 = field(N, 1, 6, 1.5, 1, 1, 603), field(N, 10, 90, 1.0, 1, 1, 604)
    scuff = ss(1.2, 2.6, n2 + .6 * n1)
    h = -seam * 2.0 + ss(0, 9, edge) * .8 + H * .22 + n1 * .35
    save('floor', np.clip(c * (1 + .04 * n2)[..., None], 0, 1), h, .7, np.clip(.27 + .04 * n1 + .05 * H + .14 * scuff + .25 * seam, .1, 1), 1 - .5 * seam, half=1)


def wood():
    """old walnut, nearly black in the depth, waxed: for the cases, the stair, the panels"""
    N = 1024
    g, f, h = field(N, 1, 9, 1.5, 1.0, 7, 611), field(N, 5, 40, 1.1, 1.0, 12, 612), field(N, 90, 500, .4, 1.0, 22, 613)
    y, x = np.mgrid[0:N, 0:N].astype(f32) / N
    ring = np.sin(6.2832 * (x * 5 + .55 * g)) * .5                                        # cathedral figure along the board
    c = mix(flat(N, '#2b150b'), lin('#6e3e21'), np.clip(.40 + .20 * ring + .13 * f + .09 * h, 0, 1))
    save('wood', np.clip(c * (1 + .05 * field(N, 1, 5, 1.5, 1, 1, 614))[..., None], 0, 1), ring * .3 + h * .45, .7, np.clip(.36 + .05 * f + .05 * h, .1, 1), 1 + 0 * g, half=1)


def stone():
    """the window's limestone, honey and grey, tooled by hand"""
    N = 512
    n1, n2, n3 = field(N, 1, 7, 1.7, 1, 1, 621), field(N, 8, 70, 1.0, 1, 1, 622), field(N, 80, 250, .3, 1, 1, 623)
    pit = ss(1.7, 2.6, n3 + .3 * n2)
    c = mix(flat(N, '#cfc2a6'), lin('#a99a7f'), np.clip(.42 + .22 * n1 + .15 * n2, 0, 1)) * (1 + .03 * n3 - .30 * pit)[..., None]
    save('stone', np.clip(c, 0, 1), n1 * .5 + n2 * .55 + n3 * .30 - pit * 1.4, .8, .72 + .05 * n2.clip(-1, 1), 1 - .3 * pit, half=1)


def globe():
    """the engraved map, coloured by hand, varnished brown"""
    p, (sunk, proud, cut) = paint('globe'), worked('globe')
    H, W = p.shape[:2]
    n1, n2 = field(H, 1, 8, 1.5, 1, 1, 631, W), field(H, 10, 90, 1.0, 1, 1, 632, W)
    c = p * (1 + .07 * n1 + .06 * n2)[..., None] * np.array([1.0, .93, .78], f32)
    Image.fromarray((S.srgb(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/globe-c.png')


def owl():
    """the librarian's portrait: the game's own owl in oils, on canvas, under old varnish"""
    im = Image.open(os.path.join(HERE, '../../../../src/art/avatar-owl.webp')).convert('RGB')
    Y, X = np.mgrid[0:480, 0:480]
    ring = Image.fromarray((ss(210, 216, np.hypot(X - 240, Y - 240)) * 255).astype(np.uint8))      # the medal's gold ring goes: a picture's plain ground
    im = Image.composite(Image.new('RGB', im.size, '#5d5648'), im, ring).crop((68, 20, 412, 450)).resize((512, 640), Image.LANCZOS)
    a = np.asarray(im, f32) / 255
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    H, W = a.shape[:2]
    y, x = np.mgrid[0:H, 0:W].astype(f32)
    from PIL import ImageFilter
    soft = np.asarray(im.filter(ImageFilter.MedianFilter(5)), f32) / 255                  # brushwork: small flat touches
    soft = np.where(soft <= .04045, soft / 12.92, ((soft + .055) / 1.055) ** 2.4)
    n1, n2 = field(H, 1, 7, 1.5, 1, 1, 641, W), field(H, 24, 110, .7, 1, 3, 642, W)
    weave = np.sin(x * 1.9) * np.sin(y * 1.9)
    dark = np.hypot((x / W - .5) * 1.15, (y / H - .46)) ** 2
    c = (soft * .7 + a * .3) * (1 + .06 * n2 + .025 * weave)[..., None] * np.array([1.0, .90, .72], f32) * (1.02 - 1.35 * dark.clip(0, .55))[..., None]
    Image.fromarray((S.srgb(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{OUT}/owl-c.png')


def stain():
    """the glass: its colours as light; and how much one sees through it"""
    Image.open(f'{ART}/stain.png').convert('RGB').save(f'{OUT}/stain-c.png')
    m = np.asarray(Image.open(f'{ART}/stain-m.png').convert('RGB'))[..., 0]
    Image.fromarray(np.stack([m, 0 * m, 0 * m], -1)).save(f'{OUT}/stain-r.png')
    # and for the room's light: what the moon's light becomes on its way through (bake.cpp), eight dots a unit
    c, see = paint('stain'), (m / 255.0)[..., None]
    out = []
    for (x, y, w, h), (ox, oy, oz), (uw, vh) in (((0, 8, 936, 1008), (-7.8, -1.2, -25.45), (15.6, 16.8)), ((948, 12, 576, 576), (-2.15, 16.8, -24.87), (4.3, 4.3))):
        nx, ny = round(uw * 8), round(vh * 8)
        a = np.clip(c[y:y + h, x:x + w] * 3.2 + see[y:y + h, x:x + w] * .80, 0, 1.6).astype(f32)
        a = np.stack([np.asarray(Image.fromarray(a[..., k]).resize((nx, ny), Image.BOX)) for k in range(3)], -1)[::-1]
        out += [np.array([nx, ny, ox, oy, oz, uw, 0, 0, 0, vh, 0], f32), a.ravel().astype(f32)]
    np.concatenate(out).tofile(f'{OUT}/gel.f32')


def things():
    a, b = stuffs.n1, stuffs.n2
    metal = lambda c, h, rough: lambda: (np.array(c, f32) * (1 + .045 * a + .02 * b)[..., None], a * h, rough + .03 * b.clip(-1, 1), 1)
    glaze = lambda c, d, r=.12, k=.35: lambda: (mix(flat(256, c), lin(d), ss(-1.2, 1.8, a) * k) * (1 + .02 * b)[..., None], a * .05, r, 0)
    T = stuffs.S
    T['walnut'] = lambda: stuffs.grain('#2b150b', '#6a3a1e', 7, 43, .30)
    T['gold'] = metal(GILT, .16, .24)
    T['brass'] = metal([.86, .58, .22], .14, .22)
    T['iron'] = metal([.24, .24, .25], .20, .42)
    T['navy'] = lambda: stuffs.woven('#1d3470', 56)
    T['emerald'] = glaze('#0c4a2a', '#1a7a46', .08, .6)
    T['paper'] = lambda: (lin('#e8d9b4') * (1 + .04 * a + .04 * b)[..., None], b * .2, .86, 0)
    T['cream'] = glaze('#efe4cc', '#d8c8a4', .22, .5)
    c = np.abs(field(256, 24, 80, .5, 1, 1, 51))
    T['leather'] = lambda: (lin('#6a3418') * (1 + .10 * a - .22 * np.exp(-c * 6))[..., None], c * 1.4, .46, 0)
    T['ebony'] = glaze('#120d0b', '#241a15', .16, .6)
    T['marble'] = lambda: (mix(flat(256, '#ece5d8'), lin('#c8bcab'), np.exp(-np.abs(field(256, 1, 6, 1.8, 1, 1.6, 61) + .3 * a) * 7) * .30), b * .12, .30, 0)

    def fur():
        hair = field(256, 24, 126, .5, 7, 1, 71)
        stripe = np.sin(6.2832 * (stuffs.x * 4 + .30 * field(256, 1, 5, 1.4, 1, 1, 72)))
        return mix(mix(flat(256, '#c9853a'), lin('#e2ab62'), np.clip(.5 + .22 * hair, 0, 1)), lin('#7c3f14'), ss(.25, .9, stripe) * .75) * (1 + .10 * hair)[..., None], hair * .9, .80, 0
    T['fur'] = fur
    T['silver'] = metal([.90, .89, .86], .12, .18)
    T['ivory'] = glaze('#f3ead8', '#e0d0b4', .30, .5)
    T['wine'] = lambda: stuffs.woven('#6d1524', 56)
    stuffs.sheet(STUFFS)


if __name__ == '__main__':
    for n in sys.argv[3:] or ('art', 'book', 'carpet', 'table', 'floor', 'wood', 'stone', 'globe', 'owl', 'stain', 'things'):
        globals()[n]()
