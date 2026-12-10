"""Shared by the royal1 and jewel1 set modules (regency, staunton, tsarina, falcon, crystal,
celestial, peacock). These sets have no reference photograph: their hero pictures are design
pictures, the live pieces redrawn richer (tools/model/pics/<set>).

setup()   call first in a set's refs(): a finer atlas for the pack, and true metal.
pics()    the set's hero pictures, each made evenly lit by even() before it is painted.
build()   classic.build with the picture painted straight on (front and back) instead of folded
          round the axis, plus a real open crown with the picture's own cap inside it.

Why even(): the pictures are studio shots, lit from one side, shaded towards the outline, with
glints. Painted on a model that the game lights again, that shading shows as grey stains and
gold turns patchy. even() brings every material (body, gold leaf) to one level and keeps only
the fine detail (carving, engraving, grain) as a ratio to its surroundings. The game's own lights
then shade the true shape, and gold leaf is a clean metal that mirrors the room.

Parked: this picture-on-lathe route never shipped. True 3D sculpting (README section 5) replaced it
for these sets, since a lathe body with a painted picture cannot give a carved knight or real
relief. Kept for even() and gold_weight(), which may help when a sculpt is painted."""
import math
import os

import cv2
import numpy as np

import classic
import hero
import kit

OUT = os.path.join(os.environ.get('COMPOSE_DIR', '/tmp/claude-0/compose'), 'even')
GOLD_LEAF = (106, 196, 240)     # BGR of the game's own gold leaf (#f0c46a)
ROSE_GOLD = (118, 176, 236)
SILVER = (226, 222, 218)


def setup(px=500):
    """px: atlas pixels per game unit. The kit's own 360 gives a king 630 px of height; the hero
    pictures hold about 880, so 500 keeps all of their detail.

    Also writes metalness to the blue channel of the roughness/metal picture as well as the red
    one. The game's material reads metalness from blue (three.js), the shared kit writes red only,
    so gold leaf would render as yellow paint. The kit belongs to the lead thread and other packs
    were tuned on its present behaviour, so the fix is kept to these packs here.
    LOOK['gold_glow'] (0..1): how much of its own colour gold leaf gives back as light."""
    kit.PX_PER_UNIT = px
    kit.CW, kit.CH = int(kit.CELL_W * px), int(kit.CELL_H * px)
    kit.set_views(1)
    if getattr(kit.paint_cell, 'true_metal', False):
        return
    paint = kit.paint_cell

    def paint_cell(ref, t, atlas, mr, look, half='right', glow=None, view=0):
        paint(ref, t, atlas, mr, look, half=half, glow=glow, view=view)
        cx, cy = kit._cell(t, view)
        cell = mr[cy:cy + kit.CH, cx:cx + kit.CW]
        cell[..., 0] = cell[..., 2]
        if glow is not None and look.get('gold_glow'):
            # thin gold lines mirror a dim room and would read as brown: gold leaf gives back a
            # little light of its own, the way the kit already lets gems glow
            gl = glow[cy:cy + kit.CH, cx:cx + kit.CW]
            lit = atlas[cy:cy + kit.CH, cx:cx + kit.CW].astype(np.float32) * look['gold_glow'] * (cell[..., 2:3].astype(np.float32) / 255)
            gl[...] = np.maximum(gl, lit.clip(0, 255).astype(np.uint8))
    paint_cell.true_metal = True
    kit.paint_cell = paint_cell


def _disc(n):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


def gold_weight(img, inside, sat=0.5, val=0.12, glint=7, dark_gap=0, hue=(16, 62), fine=0.12):
    """0..1 per pixel: how surely it is gold leaf. Shaded gold stays saturated where shaded ivory
    does not, so the test is saturation with a low floor on brightness. Pale glints enclosed by
    gold count as gold; so do the dark gaps inside a crown (dark_gap: their size in px; 0 on an
    army whose body is itself dark). fine: thin, pale gilding on a light body (filigree, scrolls)
    is paler than `sat`; it counts where it is this much more saturated than the surface round it
    (a warm light on ivory is not: it changes slowly). 0 turns that off."""
    w = kit.gold_weight(img, gold=hue, gold_sat=sat, gold_val=val)
    hard = ((w > 0.5) & inside).astype(np.uint8)
    h, s, v = kit._hsv(img)
    add = (cv2.morphologyEx(hard, cv2.MORPH_CLOSE, _disc(glint)) > 0) & (hard == 0) & (v > 0.55)
    if fine:
        sg = max(6.0, 0.03 * float(np.ptp(np.nonzero(inside)[0])))
        f = inside.astype(np.float32)
        around = cv2.GaussianBlur(s * f, (0, 0), sg) / np.maximum(cv2.GaussianBlur(f, (0, 0), sg), 1e-4)
        add |= inside & (hard == 0) & (s - around > fine) & (s > 0.28) & (v > 0.4) & (h >= hue[0]) & (h <= hue[1])
    if dark_gap:
        add |= (cv2.morphologyEx(hard, cv2.MORPH_CLOSE, _disc(dark_gap)) > 0) & (hard == 0) & (v < 0.3)
    w = np.maximum(w, cv2.GaussianBlur(add.astype(np.float32), (0, 0), 0.8))
    return w * inside


def even(path, out, body=None, gold=GOLD_LEAF, detail=1.0, gold_detail=1.0, sigma=0.04, lo=0.55, hi=1.3,
         gold_lo=0.5, gold_hi=1.12, chroma=0.6, edge=3, rim=0, cls=None, **gw):
    """path: a hero picture; out: where the evenly lit copy goes (png).
    body: the level (0..1, brightest channel) the body is brought to; None keeps its own lit
    level. gold: the colour (BGR) gold leaf is brought to. detail, gold_detail: how much of the
    fine detail's contrast stays. sigma: the size of what counts as lighting, as a fraction of
    the piece's height. edge: px of the outline repainted from just inside it (the pictures'
    outlines carry a dark fringe, which a straight-on projection would show down each side).
    rim: px round gold leaf where a darker body counts as gold too: the shadow a raised gilt
    ornament casts round itself, which would otherwise paint as a grey smear on a light body
    (0 on a dark army). gw: options of gold_weight()."""
    img, m, path = hero.cutout(path)
    f = img.astype(np.float32) / 255
    inside = m > 0
    lum = f.max(2)
    g = gold_weight(img, inside, **gw)
    gem = (kit.classify(img, **(cls or {})) == 2) & inside & (g < 0.5)
    g[gem] = 0
    h = float(np.ptp(np.nonzero(inside)[0]))
    s = max(4.0, sigma * h)

    def ratio(w, lo, hi, power):
        shade = cv2.GaussianBlur(lum * w, (0, 0), s) / np.maximum(cv2.GaussianBlur(w, (0, 0), s), 1e-4)
        return np.clip(lum / np.maximum(shade, 1e-3), lo, hi) ** power

    if rim:
        near = (cv2.dilate((g > 0.5).astype(np.uint8), _disc(2 * rim + 1)) > 0) & (g <= 0.5) & inside & ~gem
        dark = ratio(((1 - g) * inside).astype(np.float32), 0.2, 2.0, 1.0) < 0.8
        g = np.maximum(g, cv2.GaussianBlur((near & dark).astype(np.float32), (0, 0), 0.8))

    res = f.copy()
    wb = ((1 - g) * inside * (~gem)).astype(np.float32)
    sel = wb > 0.5
    if sel.sum() > 200:
        lit = float(np.percentile(lum[sel], 80)) if body is None else body
        # colour as a ratio to the level, pulled towards the body's lit colour (shadows on ivory
        # are browner, on black lacquer they pick up the room)
        c = f / np.maximum(lum[..., None], 1e-3)
        bright = sel & (lum >= np.percentile(lum[sel], 55))
        c = c * (1 - chroma) + np.median(c[bright], 0) * chroma
        new = np.clip(c * (lit * ratio(wb, lo, hi, detail))[..., None], 0, 1)
        res = res * (1 - wb[..., None]) + new * wb[..., None]
    if (g > 0.5).sum() > 50:
        new = np.clip(np.array(gold, np.float32) / 255 * ratio(g, gold_lo, gold_hi, gold_detail)[..., None], 0, 1)
        res = res * (1 - g[..., None]) + new * g[..., None]
    res8 = (res * 255).clip(0, 255).astype(np.uint8)
    if edge:
        core = cv2.erode(m, _disc(2 * edge + 1))
        ring = inside & (core == 0)
        res8[ring] = kit.dilate_fill(res8, core, edge + 2)[ring]
    res8[~inside] = 128
    os.makedirs(os.path.dirname(out), exist_ok=True)
    cv2.imwrite(out, res8)
    return out


def pics(sid, opts):
    """hero.pics(sid) with every picture evenly lit. opts: {side: kwargs for even()}; a side's
    kwargs may hold per-type overrides under the type's letter."""
    out = {}
    for side, d in hero.pics(sid).items():
        out[side] = {}
        for t, path in d.items():
            kw = dict(opts.get(side, {}))
            over = {k: kw.pop(k) for k in list(kw) if k in 'kqbnrp' and len(k) == 1}
            kw.update(over.get(t, {}))
            out[side][t] = even(path, os.path.join(OUT, sid, '%s-%s.png' % (side, t)), **kw)
    return out


def crowned(r, sp, others):
    """A real open crown on a turned body. sp: zc (the crown's band starts), zp (its points rise
    from here), ztip, points, phase, sharp, thick, ball (tip radius, 0 for none),
    cap: (z0, z1, r) a round cap or closed arches inside the crown, painted with the picture's
    own middle, top: classic's ('cross', z, x_lim) | ('finial', z, r_max) | ('relief', z, thick).
    Heights are fractions of the piece's height."""
    h = r.height()
    zc, zp, ztip = sp['zc'] * h, sp['zp'] * h, sp['ztip'] * h
    points = sp.get('points', 8)
    body = kit.lathe('body', r.profile(0, zc + 0.01))
    kit.set_uv(body, r.t, fold=0)
    parts = [body]
    prof = [(z, max(w, 0.02)) for z, w in r.profile(zc - 0.01, ztip, step_px=2, tol=0.002)]
    half = math.pi / points
    sharp = sp.get('sharp', 1.1)
    phase = sp.get('phase', 0.0)

    def keep(phi, z):
        if z < zp:
            return True
        t = min(1.0, max(0.0, (z - zp) / (ztip - zp)))
        return kit.fold_angle(phi - phase, points) < half * (0.92 * (1 - t) ** sharp + 0.07)
    crown = kit.shell('crown', prof, keep, thick=sp.get('thick', 0.026))
    gold = kit.pick([r] + others, 1, (0.1, zc + 0.05))
    kit.set_uv(crown, r.t, fold=0, inner=gold)
    parts.append(crown)
    br = sp.get('ball', 0.022)
    if br:
        tip = ztip - br * 0.6
        rt = r.width(tip - 0.03)
        for i in range(points):
            a = phase + 2 * math.pi * i / points
            b = kit.ball('tip', br, (rt * math.sin(a), -rt * math.cos(a), tip))
            kit.set_uv(b, r.t, mode='point', at=gold)
            parts.append(b)
    if sp.get('cap'):
        z0, z1, rr = sp['cap']
        z0, z1 = z0 * h, z1 * h
        rr = min(rr, r.width(z0) - sp.get('thick', 0.026))
        prof = [(z0 + (z1 - z0) * u, rr * max(0.0, 1 - u ** 2.2) ** 0.5) for u in [i / 30 for i in range(31)]]
        d = kit.lathe('cap', prof)
        kit.set_uv(d, r.t, fold=0)
        parts.append(d)
    if sp.get('top'):
        parts.append(classic.topper(r, sp['top']))
    return parts


def build(t, refs, spec):
    """classic.build, with turned parts painted straight on (fold 0: the front picture on the
    front and, mirrored, on the back, the way both players see a piece) and 'crown' pieces built
    by crowned() above."""
    sp = dict(spec.get(t, {'kind': 'turned'}))
    sp.setdefault('fold', 0)
    if sp['kind'] != 'crown':
        return classic.build(t, refs, {t: sp})
    r = refs['w']
    r.t = t
    return kit.join(crowned(r, sp, [x for s, x in refs.items() if s != 'w']), t)
