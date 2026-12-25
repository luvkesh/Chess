"""What moves in the far view of Times Square, as small pictures: /opt/bv/bin/python rooms/deco/sprites.py OUT [airship]
A strip of 2048 by 128: twelve cells of 128, a cab, three sedans, a green one and a bus as they come toward us, then the same
from behind, each with the glow of its lamps and their streaks on the wet street; and an airship, 512 wide, its nose to the
right. OUT/sprites.png holds the colours (light / 3.4, already times the cover), OUT/sprites-m.png the cover. signs.js lays the
strip into the sheet of signs."""
import math, os, sys
import numpy as np
import bpy
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(here, '../..'), here]
import city as C
import far as T
import vista as W
from fronts import M
from vista import Kit, TAU, spun, tube

PEAK, FINE, GROUND = 3.4, 4, .34                          # rendered so many times as fine; the ground, a share of the cell's height
CARS = [('cab', 'coal'), ('coal', 'coal'), ('maroon', 'coal'), ('navy', 'coal'), ('sage', 'cream')]


def shoot(out, wide, high, w, h, centre, pitch, samples=96):
    """an upright picture w by h dots of what stands at the origin, `wide` metres of it, seen from the front and `pitch` degrees above"""
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    c = bpy.data.objects.new('c', cam)
    sc.collection.objects.link(c)
    cam.type, cam.ortho_scale, cam.clip_end = 'ORTHO', wide, 900
    a = math.radians(pitch)
    c.location, c.rotation_euler = (centre[0], -centre[2] - 300 * math.cos(a), centre[1] + 300 * math.sin(a)), (math.pi / 2 - a, 0, 0)
    sc.camera = c
    r, cy = sc.render, sc.cycles
    r.engine, r.film_transparent, r.resolution_x, r.resolution_y, r.resolution_percentage = 'CYCLES', True, w, h, 100
    r.image_settings.file_format, r.image_settings.color_mode = 'OPEN_EXR', 'RGBA'
    sc.view_settings.view_transform = 'Raw'
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces = 'CPU', samples, True, 3
    r.filepath = os.path.join(out, 'sprite.exr')
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath)
    A = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(A)
    bpy.data.images.remove(im)
    os.remove(r.filepath)
    return A.reshape(h, w, 4)[::-1]


def small(a, k):
    h, w = a.shape[0] // k, a.shape[1] // k
    return a[:h * k, :w * k].reshape(h, k, w, k, -1).mean((1, 3))


def soft(a, sx, sy):
    """blurred by a bell so many dots wide and high"""
    for axis, s in ((1, sx), (0, sy)):
        n = int(s * 3) + 1
        k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2)
        k /= k.sum()
        a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, n), k, 'valid'), axis, a)
    return a


def scene(sky, lights):
    W.begin('deco', T.EYE, T.SUN, haze=(1e9, (0, 0, 0), (0, 0, 0)))
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    W.links(w)[0]['Background'].inputs['Color'].default_value = (*sky, 1)
    for x, y, z, p, c, r in lights:
        l = bpy.data.lights.new('l', 'POINT')
        l.energy, l.color, l.shadow_soft_size = p, c, r
        o = bpy.data.objects.new('l', l)
        o.location = (x, -z, y)
        bpy.context.scene.collection.objects.link(o)


def car(out, art, name, roof, back):
    scene((.34, .24, .42), [(-6, 9, 9, 9000, (1, .78, .52), 1), (7, 7, 6, 5200, (1, .50, .62), 1), (0, 12, -6, 7000, (.70, .74, 1), 1)] if not back else [(-6, 9, 9, 11000, (1, .70, .55), 1), (7, 8, 8, 9000, (.72, .70, 1), 1)])
    T.stuffs(art)
    me = C.bus() if name == 'bus' else C.car(name, roof, name == 'cab')
    W.put(me, (0, 0, 0), math.pi if back else 0)
    wide = 6.2 if name == 'bus' else 3.6
    a = shoot(out, wide, wide, 128 * FINE, 128 * FINE, (0, wide * (.5 - GROUND) - (.35 if name == 'bus' else 0), 0), 12)
    red = (a[..., :1] > 2.4) & (a[..., 1:2] < .6)
    lamps = small(np.where(red if back else a[..., 2:3] > 2.7, a[..., :3], 0), FINE)
    a = small(a, FINE)
    rgb = a[..., :3].copy()
    q = 2.4 if back else .9
    rgb += soft(lamps, 2.0, 2.0) * .8 * q + soft(lamps, 6, 6) * 2.2 * q
    foot = int(128 * (1 - GROUND)) + 1
    down = np.zeros_like(lamps)                           # the lamps again in the wet street, drawn out toward us
    n = min(foot, 128 - foot)
    down[foot:foot + n] = lamps[foot - n:foot][::-1]
    rgb += soft(down, 1.7, 12) * 3.6 * q
    edge = np.minimum(np.arange(128) + .5, 127.5 - np.arange(128))
    fade = np.clip(edge / 9, 0, 1)
    cover = a[..., 3] * np.minimum(fade[:, None], fade[None])
    return rgb * np.minimum(fade[:, None], fade[None])[..., None], cover


def airship(out, art):
    scene((.10, .07, .17), [(-10, -150, 190, 2.6e6, (1, .92, .78), 9), (40, -120, 150, 1.4e6, (1, .90, .74), 9), (10, 110, 170, 1.3e6, (.70, .60, 1), 9), (-130, 10, 110, 3e5, (1, .5, .7), 9)])
    T.stuffs(art)
    M['skin of silver'] = W.material('skin of silver', (.66, .68, .74), .48, .25)
    M['fin'] = W.material('fin', (.42, .43, .48), .85)
    M['seam'] = W.material('seam', (.36, .37, .43), .5, .3)
    k = Kit(M)
    n, m = 96, 41
    t = np.linspace(0, 1, m) ** .8                        # tail to nose, 120 m, finer at the round nose
    R = 14.0 * np.sin(np.pi * t ** 1.32) ** .60
    R[0], R[-1] = .3, .02
    X = -60 + 120 * t
    a = np.arange(n) / n * TAU
    f = 1 - .016 * np.abs(np.sin(a * 12)) ** 6            # sixteen and more long strips, a little hollow where they meet
    V = np.stack([np.repeat(X, n), (R[:, None] * np.cos(a) * f).ravel(), (R[:, None] * np.sin(a) * f).ravel()], 1)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij')
    i, j = i.ravel(), j.ravel()
    F = np.stack([i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j], 1)
    k.shape('skin of silver', V, F)
    for u in (.16, .25, .34, .43, .52, .61, .70, .79, .88, .95):
        r = np.interp(u, t, R)
        k.shape('seam', *tube([(-60 + 120 * u, r * 1.003 * math.cos(q), r * 1.003 * math.sin(q)) for q in np.linspace(0, TAU, 49)], .16, 4))
    for q in np.arange(24) / 24 * TAU:
        k.shape('seam', *tube([(x, r * 1.002 * math.cos(q), r * 1.002 * math.sin(q)) for x, r in zip(X[2:-1], R[2:-1])], .10, 4))
    for q in np.arange(4) * math.pi / 2 + .35:            # the fins
        c, s = math.cos(q), math.sin(q)
        L = np.array([(-27, 9.0), (-38, 15.4), (-50, 17.4), (-57, 16.4), (-56.5, 2.0), (-46, 5.0)])
        V = np.concatenate([np.stack([L[:, 0], L[:, 1] * c - e * s, L[:, 1] * s + e * c], 1) for e in (-.5, .5)])
        l = len(L)
        k.shape('fin', V, np.array([tuple(range(l)), tuple(range(l, 2 * l))[::-1]]), smooth=False).shape('red', V, np.array([(i_, (i_ + 1) % l, (i_ + 1) % l + l, i_ + l) for i_ in range(l)]), smooth=False)
    k.add('skin of silver', (4, 24, -17.4, -13.6, -2.2, 2.2)).add('hall', *[(x, x + 1.5, -16.4, -14.9, -2.25, 2.25) for x in np.arange(5, 23, 2.2)])
    for x in (-22, -6):
        k.shape('steel', *(lambda q: (q[0][:, [1, 0, 2]] + [x, -13.4, 6.5], q[1]))(spun([(.02, -3), (1.2, -2.2), (1.4, 0), (1.1, 2.2), (.02, 2.8)], 14)))
    k.shape('bulb', *(lambda q: (q[0] * .5 + [60.2, 0, 0], q[1]))(C.BALL)).shape('tail', *(lambda q: (q[0] * .6 + [-56.5, 15.8, 6.4], q[1]))(C.BALL))
    W.put(k.mesh('airship'), (0, 0, 0))
    b = small(shoot(out, 148, 37, 512 * FINE, 128 * FINE, (0, 0, 0), -6, 64), FINE)
    lamps = np.maximum(b[..., :3] - 2.6, 0)
    return b[..., :3] + soft(lamps, 2, 2) * .8 + soft(lamps, 6, 6) * .8, b[..., 3]


def main(out, only=None):
    rgb, cover = np.zeros((128, 2048, 3), np.float32), np.zeros((128, 2048), np.float32)
    if only == 'airship':                                 # the cars as they were
        x = np.asarray(Image.open(os.path.join(out, 'sprites.png')), np.float32) / 255
        rgb, cover = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4) * PEAK, np.asarray(Image.open(os.path.join(out, 'sprites-m.png')), np.float32) / 255
    i = 0
    for back in (False, True) if only is None else ():
        for name, roof in CARS + [('bus', None)]:
            rgb[:, i * 128:(i + 1) * 128], cover[:, i * 128:(i + 1) * 128] = car(out, out, name, roof, back)
            i += 1
    rgb[:, 1536:], cover[:, 1536:] = airship(out, out)
    x = np.clip(rgb / PEAK, 0, 1)
    Image.fromarray((np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055) * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'sprites.png'))
    Image.fromarray((np.clip(cover, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(out, 'sprites-m.png'))
    print('sprites')


if __name__ == '__main__':
    main(*sys.argv[1:])
