"""Finishing steps for the glass sets (Astral Glass, Fire and Ice, Light and Void, Clockwork Brass,
Neon City), each of which builds into its own pack. They are steps the shared kit does not
have, kept here so the kit stays as every other set expects it.

  hires(k)     the atlas at k times the kit's 360 px a unit. A piece's cell is 446 x 763 px in
               the kit: less than its hero picture holds and less than a close-up shows. 1.5
               gives the king all of his picture and a pawn half as much again as before; the
               colour pictures then take about 70 MB on the graphics card where the kit's
               take 33, so no more than that (2 would take 130).
  flat(...)    the pictures relit flat (classic1_common.delight): the studio light is taken out
               of the body, so the table's own lights shade the piece instead of streaks.

Importing this module puts a second step after kit.paint_cell. It acts only on a set whose
LOOK asks for it, so every other set paints exactly as before:

  'blue_metal': True   metalness written where the game reads it. The kit writes it to the red
                       channel of the roughness and metal picture; the game's material reads
                       blue, so gold, brass and chrome were drawn with no metal at all. The
                       set's meshLook.metal in src/pieces3d.js says how much of it shows.
  'lights': [...]      parts that are lamps, not paint: each {'hue': (from, to) in degrees,
                       'sat': least saturation, 'val': (dark end, bright end), 'gain': strength}.
                       They glow by their own colour, and they are smooth and not metal."""
import cv2
import numpy as np

import kit
from sets import classic1_common

BASE_PX = 360


def hires(k=1.5):
    kit.PX_PER_UNIT = int(round(BASE_PX * k))
    kit.CW, kit.CH = int(kit.CELL_W * kit.PX_PER_UNIT), int(kit.CELL_H * kit.PX_PER_UNIT)
    kit.ATLAS_W, kit.ATLAS_H = kit.CW * kit.COLS, kit.CH * kit.ROWS


_views = kit.set_views


def set_views(n):
    """build.py calls this as it starts each set: the set begins at the kit's own size, and asks
    for more from its refs(), so a set built after one of these in the same run is not changed"""
    hires(1)
    _views(n)


kit.set_views = set_views


def flat(refs, looks, opts):
    return classic1_common.prep(refs, looks, opts)


def _ramp(x, a, b):
    return np.clip((x - a) / max(b - a, 1e-6), 0, 1)


def lights(col, bands):
    """0..1 per pixel: how much of a lamp the colour is"""
    h, s, v = kit._hsv(col)
    w = np.zeros(v.shape, np.float32)
    for d in bands:
        h0, h1 = d['hue']
        hue = ((h >= h0) & (h <= h1)) if h0 <= h1 else ((h >= h0) | (h <= h1))
        sat = d.get('sat', 0.3)
        w = np.maximum(w, hue * _ramp(s, sat - 0.08, sat + 0.08) * _ramp(v, *d['val']) * d.get('gain', 1.0))
    return cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.0)


_plain = kit.paint_cell


def paint_cell(ref, t, atlas, mr, look, half='right', glow=None, view=0):
    _plain(ref, t, atlas, mr, look, half=half, glow=glow, view=view)
    if not (look.get('blue_metal') or look.get('lights')):
        return
    cx, cy = kit._cell(t, view)
    sl = (slice(cy, cy + kit.CH), slice(cx, cx + kit.CW))
    cell = mr[sl]            # as the kit leaves it: [..., 2] metal, [..., 1] rough
    if look.get('lights') and glow is not None:
        col = atlas[sl]
        w = lights(col, look['lights'])
        glow[sl] = (glow[sl].astype(np.float32) + col.astype(np.float32) * w[..., None]).clip(0, 255).astype(np.uint8)
        lit = np.clip(w, 0, 1)
        cell[..., 2] = (cell[..., 2] * (1 - lit)).astype(np.uint8)
        cell[..., 1] = (cell[..., 1] * (1 - lit) + 0.08 * 255 * lit).astype(np.uint8)
    if look.get('blue_metal'):
        cell[..., 0] = cell[..., 2]


kit.paint_cell = paint_cell
