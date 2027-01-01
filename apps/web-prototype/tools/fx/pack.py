# Packs a film worked out by sim.cpp into the picture the game plays it from: meshes/fx-<name>.webp.
#   python3 pack.py NAME IN.raw PX COLS ROWS [--loop N] [--tall] [--quality 84] [--size W H]
# Red: how hot (the square root, so a dull glow keeps its steps), green: how lit, blue: how dense.
# --loop N keeps N frames and blends the rest into the first ones, so the film goes round without a jump.
# --tall keeps the middle half of each frame (a flame is twice as tall as it is wide).
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
p = argparse.ArgumentParser(); p.add_argument('name'); p.add_argument('raw'); p.add_argument('px', type=int); p.add_argument('cols', type=int); p.add_argument('rows', type=int)
p.add_argument('--loop', type=int); p.add_argument('--tall', action='store_true'); p.add_argument('--quality', type=int, default=84); p.add_argument('--heat', type=float); p.add_argument('--size', type=int, nargs=2); p.add_argument('--out')
a = p.parse_args(); px = a.px
f = np.fromfile(a.raw, np.float32).reshape(-1, px, px, 4); n = a.loop or len(f)
assert n <= a.cols * a.rows, 'too many frames'
if a.loop:
    k = len(f) - n; w = ((np.arange(k) + 0.5) / k)[:, None, None, None]; f[:k] = f[:k] * w + f[n:n + k] * (1 - w); f = f[:n]
heat, light, dense = f[..., 0], 0.7 * f[..., 1] + 0.3 * f[..., 2], f[..., 3]
# nothing may touch the edge of a frame, or the sprite shows its square
y, x = np.mgrid[0:px, 0:px]; sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1)); w = a.tall and px // 4 or 0; e = px * 0.09
fade = sm((x - w) / e) * sm((px - 1 - w - x) / e) * sm(y / e) * (1 if a.tall else sm((px - 1 - y) / e)); heat, light, dense = heat * fade, light * fade, dense * fade
if a.tall: heat, light, dense = (v[:, :, w:px - w] for v in (heat, light, dense))
top = a.heat or float(np.ceil(heat.max() * 10) / 10) or 1.0; h, wd = heat.shape[1:]
c = np.stack([np.sqrt(np.clip(heat / top, 0, 1)) if top else heat * 0, np.clip(light, 0, 1), np.clip(dense, 0, 1)], -1)
S = np.zeros((a.rows * h, a.cols * wd, 3), np.float32)
for i in range(n): r, q = divmod(i, a.cols); S[r * h:(r + 1) * h, q * wd:(q + 1) * wd] = c[i]
im = Image.fromarray((S * 255 + 0.5).astype(np.uint8))
if a.size: im = im.resize((a.cols * a.size[0], a.rows * a.size[1]), Image.LANCZOS)
out = Path(a.out) if a.out else Path(__file__).resolve().parents[2] / 'meshes' / ('fx-%s.webp' % a.name)
im.save(out, quality=a.quality, method=6); print(out, im.size, out.stat().st_size, 'frames', n, 'heat', top)
