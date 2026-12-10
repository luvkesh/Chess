"""Shared part of the ancient-world sets' sculpted modules (olympian, imperial, sounion,
harappa, inca, sarsen, norse; <set>_sculpt.py). Their hero pictures keep Segment Anything masks
as pics/<set>/<side>-<type>.mask.png (worldkit's naming); hero.refs reads <side>-<type>-mask.png.
refs() links each picture and its mask under that name in a cache folder, with the openings
right through a figure (a horse's legs, a holed stone) cut out of the mask where `holes` says,
so TripoSG sees the gap and does not fill it, then hands them to hero.refs."""
import os
import cv2
import numpy as np
import hero
from sets import worldkit

CACHE = os.path.join(os.path.expanduser('~'), '.cache', 'chackmate-world')


def pics(sid, holes=''):
    d = os.path.join(CACHE, sid)
    os.makedirs(d, exist_ok=True)
    out = {}
    for s, row in hero.pics(sid).items():
        out[s] = {}
        for t, path in row.items():
            img, m = worldkit.cutout(path)
            if t in holes:
                m = np.where(worldkit._gaps(img, m) > 0, 0, m).astype(np.uint8)
            link = os.path.join(d, '%s-%s.jpg' % (s, t))
            if os.path.islink(link) or os.path.exists(link):
                os.remove(link)
            os.symlink(path, link)
            cv2.imwrite(link[:-4] + '-mask.png', m)
            out[s][t] = link
    return out


def refs(sid, heights=None, holes=''):
    return hero.refs(pics(sid, holes), heights)


# the look every sculpted world set starts from (sculpt method, README section 5): no clearcoat,
# no gold tone laid over the pictures, a little of their own light
def look(body_w, body_b, gold='gold', white_wb=True, emit=0.3, cw=None, cb=None):
    w = {'body': body_w, 'gold': gold, 'gem': 'gem', 'gold_tone': None, 'emit': 0.36 if white_wb else emit,
         'classify': cw or {'gold_sat': 0.5, 'gold_val': 0.45}}
    if white_wb:
        w['wb'] = (1.05, 1.0, 0.96)
    b = {'body': body_b, 'gold': gold, 'gem': 'gem', 'gold_tone': None, 'emit': emit,
         'classify': cb or {'gold_sat': 0.55, 'gold_val': 0.45}}
    return {'w': w, 'b': b}
