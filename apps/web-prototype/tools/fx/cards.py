"""Develops and packs the pictures of the effects for the Collection's cards (tools/fx/cards.js films them).

python3 tools/fx/cards.py OUT [--look]     OUT: the folder cards.js filled; --look only develops them (OUT/<id>.card.jpg)

Each is filmed three times: with the effect, without it, and as a map of how far away everything is. The room behind
the piece is blurred as a lens would, and the effect, the difference of the first two, is laid over it sharp.
Packs: meshes/fxcards-<capture|victory|trail>.bin = the length of a header (4 bytes), the header {id: [offset, length]}, the
pictures (WebP, 780 x 540: the item's own page shows them large)."""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

out, here = Path(sys.argv[1]), Path(__file__).resolve().parents[2]
SIZE, Q = (780, 540), 76


def blur(a, r):      # a: h x w x n
    p = 48; a = np.pad(a, ((p, p), (p, p), (0, 0)), 'edge'); h, w = a.shape[:2]
    g = np.exp(-2 * (np.pi * r) ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None] ** 2)).astype(np.float32)[..., None]
    return np.fft.irfft2(np.fft.rfft2(a, axes=(0, 1)) * g, (h, w), axes=(0, 1))[p:-p, p:-p].astype(np.float32)


def lens(room, far, dist, soft):
    """room seen through a lens in focus at `dist`: what lies behind is blurred, the more the further away"""
    k = np.clip((far - dist - 0.9) / 7.0, 0, 1) ** 0.7 * 15 * soft        # the blur of each point, in points of the big picture
    res, steps = room.copy(), [1.5, 3.5, 7, 11, 15]
    for i, r in enumerate(steps):
        if r > 15 * soft + 2:
            break
        m = np.clip((k - r * 0.35) / (r * 0.3 + 0.01), 0, 1)[..., None]   # only what is that blurred itself is spread, so that nothing in front bleeds into it
        b = blur(np.concatenate([room * m, m], -1), r)
        lo = steps[i - 1] if i else 0
        w = np.clip((k - lo) / (r - lo), 0, 1)[..., None]
        res = res * (1 - w) + w * b[..., :3] / np.maximum(b[..., 3:], 1e-3)
    return res, k[..., None] / 15


def small(a):
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8)).resize(SIZE, Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.8, 45, 0))


def develop(f):
    j = json.loads(f.read_text()); base = str(f)[:-5]
    lin = lambda p: (np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255) ** 2.2
    a, b = lin(base + '.jpg'), lin(base + '-room.jpg')
    if not j['soft']:
        return small(a ** (1 / 2.2))
    near, far = np.moveaxis(np.asarray(Image.open(base + '-far.png').convert('RGB')).astype(np.float32) / 255 * j['far'], -1, 0)[:2]
    res, k = lens(b, far, j['dist'], j['soft'])
    res = res * (1 - 0.28 * np.clip(k / max(j['soft'], 0.01), 0, 1))
    # how much of the room is seen through the effect: none through a petal or a stone, and through smoke and fire as much as
    # the room's own pattern still shows in the first picture
    g, h = a.mean(-1, keepdims=True), b.mean(-1, keepdims=True); m = blur(np.concatenate([g, h, g * h, h * h], -1), 5)
    clear = np.clip((m[..., 2:3] - m[..., :1] * m[..., 1:2] + 1e-5) / (m[..., 3:] - m[..., 1:2] ** 2 + 1e-5), 0, 1)
    clear = np.minimum(blur(clear, 2), 1 - blur(((far - near) > 0.3).astype(np.float32)[..., None], 0.8))
    res = np.clip(a + clear * (res - b), 0, 1) ** (1 / 2.2)
    return small(res)


packs = {}
for f in sorted(out.glob('*.json')):
    im = develop(f); iid = f.stem
    if '--look' in sys.argv:
        im.save(out / (iid + '.card.jpg'), quality=92); continue
    b = io.BytesIO(); im.save(b, 'WEBP', quality=Q, method=6); packs.setdefault(iid.split('.')[0], []).append((iid, b.getvalue()))
for fam, l in packs.items():
    head, at = {}, 0
    for iid, d in l:
        head[iid] = [at, len(d)]; at += len(d)
    h = json.dumps(head, separators=(',', ':')).encode(); p = here / 'meshes' / ('fxcards-%s.bin' % fam)
    p.write_bytes(struct.pack('<I', len(h)) + h + b''.join(d for _, d in l)); print(p.name, len(l), 'pictures', p.stat().st_size)
