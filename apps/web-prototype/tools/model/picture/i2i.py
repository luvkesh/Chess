"""Redraw a picture with SDXL-Lightning, its outline held and its own colours kept:
  ~/.cache/chackmate/pv/bin/python tools/model/picture/i2i.py JOBS.tsv OUTDIR
JOBS.tsv, one picture a line:  name <TAB> picture <TAB> strength <TAB> seed <TAB> prompt
Writes OUTDIR/name.png, OUTDIR/name.in.png (what the model was shown) and, for a cut-out,
OUTDIR/name.mask.png (the outline it was drawn in: pick.py installs it beside the picture).
Skips names already there.

Two kinds of picture:
  * a cut-out (RGBA png) of a piece from a reference picture, to make its hero picture. It is
    set on flat mid-grey in an 896 x 1152 frame and redrawn inside its own outline, and the
    reference's colours are put back at the large scale, so the piece stays the reference's
    design, dark where it is dark and gold where it is gold, and only gains sharpness and
    fine detail. Strength 0.55 (two steps) is the one to use; 0.45 (one step) only sharpens;
    0.8 (three steps) lets the model redesign inside the outline, for a cut-out too poor to
    keep. Say what the piece is in the prompt, its materials and colours included, and make a
    second seed where a face or a hand comes out wrong.
  * a whole frame with name.mask.png beside it: sculpt.py's view of a solid from behind or
    from the side, redrawn as a finished picture of that view (see sculpt.view)."""
import os
import sys
import time

import torch
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sdxl  # noqa: E402

jobs, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
p = sdxl.pipe('img')
for line in open(jobs):
    if not line.strip():
        continue
    name, src, st, seed, prompt = line.rstrip('\n').split('\t')
    if os.path.exists(f'{out}/{name}.png'):
        continue
    t = time.time()
    img, mask = sdxl.frame(src)
    img.save(f'{out}/{name}.in.png')
    r = sdxl.redraw(p, prompt, img, mask, float(st), int(seed))
    # a cut-out keeps its reference's colours in full; a view of a solid, whose colours are a
    # soft guess where nothing was painted, keeps them in part
    whole = Image.open(src).mode != 'RGBA'
    r = sdxl.tones(r, img, mask, 0.5 if whole else 1.0)
    if not whole:
        mask.save(f'{out}/{name}.mask.png')
    r.save(f'{out}/{name}.png')
    print(name, round(time.time() - t), 's', flush=True)
